import { NextRequest } from "next/server";
import { sendEmail, DEFAULT_RATE_LIMIT, DEFAULT_BATCH_DELAY_MS } from "@/lib/ses";
import { renderTemplate } from "@/lib/template";
import { initLogSession, logEmailSent, logSessionComplete } from "@/lib/logger";
import { SendRequest } from "@/types";

/**
 * POST /api/send - Send bulk emails via AWS SES with real-time progress
 */
export async function POST(request: NextRequest) {
  const { template, subject, recipients, fromEmail, rateLimit } =
    (await request.json()) as SendRequest;

  if (!template || !subject || !recipients?.length) {
    return new Response(
      JSON.stringify({ error: "template, subject, and recipients are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const effectiveRateLimit =
    rateLimit && rateLimit > 0 ? rateLimit : DEFAULT_RATE_LIMIT;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Initialize log session
      await initLogSession();
      const startTime = Date.now();

      let successCount = 0;
      let errorCount = 0;
      const total = recipients.length;

      for (let i = 0; i < total; i++) {
        const recipient = recipients[i];
        const current = i + 1;

        send({
          type: "progress",
          current,
          total,
          email: recipient.email,
        });

        const htmlBody = renderTemplate(template, recipient);
        const result = await sendEmail({
          to: recipient.email,
          subject: renderTemplate(subject, recipient),
          htmlBody,
          fromEmail,
        });

        if (result.success) {
          successCount++;
          await logEmailSent(recipient.email, "success", {
            messageId: result.messageId,
            current,
            total,
          });
          send({
            type: "success",
            current,
            total,
            email: recipient.email,
            messageId: result.messageId,
          });
        } else {
          errorCount++;
          await logEmailSent(recipient.email, "error", {
            error: result.error,
            current,
            total,
          });
          send({
            type: "error",
            current,
            total,
            email: recipient.email,
            message: result.error,
          });
        }

        // Rate limiting: respect the configured limit
        if (current % effectiveRateLimit === 0 && current < total) {
          await new Promise((resolve) => setTimeout(resolve, DEFAULT_BATCH_DELAY_MS));
        }
      }

      // Log session complete
      const duration = Date.now() - startTime;
      await logSessionComplete({
        total,
        success: successCount,
        failed: errorCount,
        duration,
      });

      send({
        type: "complete",
        current: total,
        total,
        successCount,
        errorCount,
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
