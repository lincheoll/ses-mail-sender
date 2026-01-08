import { promises as fs } from "fs";
import path from "path";

const LOGS_DIR = path.join(process.cwd(), "logs");

let currentLogFile: string | null = null;
let logBuffer: string[] = [];
let flushTimer: NodeJS.Timeout | null = null;

/**
 * Initializes a new log session with timestamp-based filename
 */
export async function initLogSession(): Promise<string> {
  await ensureLogsDir();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  currentLogFile = path.join(LOGS_DIR, `send-${timestamp}.log`);
  logBuffer = [];

  await writeLog("SESSION_START", { timestamp: new Date().toISOString() });
  return currentLogFile;
}

/**
 * Ensures the logs directory exists
 */
async function ensureLogsDir(): Promise<void> {
  try {
    await fs.access(LOGS_DIR);
  } catch {
    await fs.mkdir(LOGS_DIR, { recursive: true });
  }
}

/**
 * Writes a log entry
 */
export async function writeLog(
  event: string,
  data: Record<string, unknown>
): Promise<void> {
  if (!currentLogFile) return;

  const entry = JSON.stringify({
    timestamp: new Date().toISOString(),
    event,
    ...data,
  });

  logBuffer.push(entry);

  // Debounce flush to avoid excessive file writes
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => flushLogs(), 1000);
}

/**
 * Flushes buffered logs to file
 */
async function flushLogs(): Promise<void> {
  if (!currentLogFile || logBuffer.length === 0) return;

  try {
    const content = logBuffer.join("\n") + "\n";
    await fs.appendFile(currentLogFile, content, "utf-8");
    logBuffer = [];
  } catch (error) {
    console.error("Failed to write log:", error);
  }
}

/**
 * Logs email send result
 */
export async function logEmailSent(
  email: string,
  status: "success" | "error",
  details: { messageId?: string; error?: string; current: number; total: number }
): Promise<void> {
  await writeLog("EMAIL_SENT", {
    email,
    status,
    ...details,
  });
}

/**
 * Logs session completion
 */
export async function logSessionComplete(summary: {
  total: number;
  success: number;
  failed: number;
  duration: number;
}): Promise<void> {
  await writeLog("SESSION_COMPLETE", summary);

  // Force flush remaining logs
  if (flushTimer) clearTimeout(flushTimer);
  await flushLogs();
}

/**
 * Gets the current log file path
 */
export function getCurrentLogFile(): string | null {
  return currentLogFile;
}
