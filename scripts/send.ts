#!/usr/bin/env npx tsx

/**
 * CLI tool for sending bulk emails via AWS SES
 *
 * Usage:
 *   npx tsx scripts/send.ts --csv ./recipients.csv --template welcome --subject "Hello!"
 *
 * Options:
 *   --csv        Path to CSV file (required)
 *   --template   Template name (required)
 *   --subject    Email subject (required)
 *   --from       From email address (optional, defaults to env)
 *   --rate       Emails per second (optional, default: 14)
 *   --dry-run    Test mode without actually sending
 *   --output     Output report path (optional)
 */

import { promises as fs } from "fs";
import path from "path";
import dotenv from "dotenv";
import { getTemplate, renderTemplate } from "../src/lib/template";
import { sendEmail, DEFAULT_RATE_LIMIT, DEFAULT_BATCH_DELAY_MS } from "../src/lib/ses";
import { parseCsv, validateEmail } from "../src/lib/csv";
import { initLogSession, logEmailSent, logSessionComplete, getCurrentLogFile } from "../src/lib/logger";
import { CsvRow } from "../src/types";
dotenv.config();

interface CliArgs {
  csv: string;
  template: string;
  subject: string;
  from?: string;
  rate?: number;
  dryRun?: boolean;
  output?: string;
}

interface SendResult {
  email: string;
  status: "success" | "error";
  message?: string;
  messageId?: string;
  timestamp: string;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  const result: Partial<CliArgs> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];

    switch (arg) {
      case "--csv":
        result.csv = next;
        i++;
        break;
      case "--template":
        result.template = next;
        i++;
        break;
      case "--subject":
        result.subject = next;
        i++;
        break;
      case "--from":
        result.from = next;
        i++;
        break;
      case "--rate":
        result.rate = parseInt(next, 10);
        i++;
        break;
      case "--dry-run":
        result.dryRun = true;
        break;
      case "--output":
        result.output = next;
        i++;
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
    }
  }

  if (!result.csv || !result.template || !result.subject) {
    console.error("Error: --csv, --template, and --subject are required\n");
    printHelp();
    process.exit(1);
  }

  return result as CliArgs;
}

function printHelp(): void {
  console.log(`
AWS SES Bulk Mail Sender CLI

Usage:
  npx tsx scripts/send.ts [options]

Required Options:
  --csv <path>       Path to CSV file with recipients
  --template <name>  Template name (from templates/ folder)
  --subject <text>   Email subject (supports <%= variable %> syntax)

Optional:
  --from <email>     From email address (default: NEXT_PUBLIC_SES_FROM_EMAIL)
  --rate <number>    Emails per second (default: 14, max: 14)
  --dry-run          Test mode - validate without sending
  --output <path>    Save report to CSV file
  -h, --help         Show this help message

Examples:
  npx tsx scripts/send.ts --csv ./users.csv --template welcome --subject "Welcome!"
  npx tsx scripts/send.ts --csv ./users.csv --template promo --subject "Sale!" --rate 10
  npx tsx scripts/send.ts --csv ./users.csv --template test --subject "Test" --dry-run
`);
}

async function parseCsvFile(filePath: string): Promise<{ headers: string[]; rows: CsvRow[] }> {
  const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
  const content = await fs.readFile(absolutePath, "utf-8");

  const result = parseCsv(content);

  if (result.error) {
    throw new Error(result.error === "EMAIL_REQUIRED"
      ? "CSV must have an 'email' column"
      : `CSV parse error: ${result.error}`);
  }

  const validRows = result.rows.filter((row) => validateEmail(row.email));
  const invalidCount = result.rows.length - validRows.length;

  if (invalidCount > 0) {
    console.warn(`Warning: ${invalidCount} rows with invalid emails were skipped`);
  }

  return { headers: result.headers, rows: validRows };
}

async function saveReport(results: SendResult[], outputPath: string): Promise<void> {
  const headers = ["email", "status", "message", "messageId", "timestamp"];
  const csvContent = [
    headers.join(","),
    ...results.map((row) =>
      headers
        .map((h) => {
          const val = row[h as keyof SendResult] || "";
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ].join("\n");

  const absolutePath = path.isAbsolute(outputPath) ? outputPath : path.join(process.cwd(), outputPath);
  await fs.writeFile(absolutePath, "\uFEFF" + csvContent, "utf-8");
  console.log(`\nReport saved to: ${absolutePath}`);
}

async function main(): Promise<void> {
  const args = parseArgs();

  console.log("=".repeat(50));
  console.log("AWS SES Bulk Mail Sender CLI");
  console.log("=".repeat(50));

  // Load template
  console.log(`\nLoading template: ${args.template}`);
  const template = await getTemplate(args.template);
  if (!template) {
    console.error(`Error: Template "${args.template}" not found`);
    process.exit(1);
  }
  console.log(`  Variables: ${template.variables.join(", ") || "(none)"}`);

  // Parse CSV
  console.log(`\nParsing CSV: ${args.csv}`);
  const { headers, rows } = await parseCsvFile(args.csv);
  console.log(`  Fields: ${headers.join(", ")}`);
  console.log(`  Recipients: ${rows.length}`);

  // Check for unmapped variables
  const unmapped = template.variables.filter((v) => !headers.includes(v.toLowerCase()));
  if (unmapped.length > 0) {
    console.warn(`  Warning: Unmapped variables: ${unmapped.join(", ")}`);
  }

  // Configuration
  const fromEmail = args.from || process.env.NEXT_PUBLIC_SES_FROM_EMAIL || "";
  const rateLimit = Math.min(args.rate || DEFAULT_RATE_LIMIT, 14);

  if (!fromEmail) {
    console.error("Error: From email is required (--from or NEXT_PUBLIC_SES_FROM_EMAIL)");
    process.exit(1);
  }

  console.log(`\nConfiguration:`);
  console.log(`  From: ${fromEmail}`);
  console.log(`  Subject: ${args.subject}`);
  console.log(`  Rate: ${rateLimit}/sec`);
  console.log(`  Mode: ${args.dryRun ? "DRY RUN (no emails sent)" : "LIVE"}`);

  if (args.dryRun) {
    console.log("\n[DRY RUN] Validation complete. No emails were sent.");
    console.log(`Would send ${rows.length} emails.`);

    // Show sample render
    if (rows.length > 0) {
      console.log("\nSample render (first recipient):");
      console.log("-".repeat(40));
      const sampleSubject = renderTemplate(args.subject, rows[0]);
      console.log(`Subject: ${sampleSubject}`);
      console.log("-".repeat(40));
    }
    return;
  }

  // Confirm before sending
  console.log(`\nReady to send ${rows.length} emails.`);
  console.log("Starting in 3 seconds... (Ctrl+C to cancel)");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // Initialize log session
  const logFile = await initLogSession();
  console.log(`\nLog file: ${logFile}`);
  const startTime = Date.now();

  // Send emails
  console.log("\nSending emails...\n");
  const results: SendResult[] = [];
  let successCount = 0;
  let errorCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const recipient = rows[i];
    const current = i + 1;

    const htmlBody = renderTemplate(template.content, recipient);
    const subject = renderTemplate(args.subject, recipient);

    const result = await sendEmail({
      to: recipient.email,
      subject,
      htmlBody,
      fromEmail,
    });

    const timestamp = new Date().toISOString();

    if (result.success) {
      successCount++;
      results.push({
        email: recipient.email,
        status: "success",
        messageId: result.messageId,
        timestamp,
      });
      await logEmailSent(recipient.email, "success", {
        messageId: result.messageId,
        current,
        total: rows.length,
      });
      process.stdout.write(`\r[${current}/${rows.length}] ✓ ${recipient.email}`);
    } else {
      errorCount++;
      results.push({
        email: recipient.email,
        status: "error",
        message: result.error,
        timestamp,
      });
      await logEmailSent(recipient.email, "error", {
        error: result.error,
        current,
        total: rows.length,
      });
      process.stdout.write(`\r[${current}/${rows.length}] ✗ ${recipient.email}: ${result.error}`);
    }

    // Clear line for next output
    process.stdout.write("\x1b[K");

    // Rate limiting
    if (current % rateLimit === 0 && current < rows.length) {
      await new Promise((resolve) => setTimeout(resolve, DEFAULT_BATCH_DELAY_MS));
    }
  }

  // Log session complete
  const duration = Date.now() - startTime;
  await logSessionComplete({
    total: rows.length,
    success: successCount,
    failed: errorCount,
    duration,
  });

  // Summary
  console.log("\n\n" + "=".repeat(50));
  console.log("COMPLETE");
  console.log("=".repeat(50));
  console.log(`  Total:   ${rows.length}`);
  console.log(`  Success: ${successCount}`);
  console.log(`  Failed:  ${errorCount}`);
  console.log(`  Duration: ${(duration / 1000).toFixed(1)}s`);
  console.log(`  Log: ${getCurrentLogFile()}`);

  // Save report
  if (args.output) {
    await saveReport(results, args.output);
  } else if (errorCount > 0) {
    const defaultOutput = `send-report-${new Date().toISOString().slice(0, 10)}.csv`;
    await saveReport(results, defaultOutput);
  }

  process.exit(errorCount > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Fatal error:", error.message);
  process.exit(1);
});
