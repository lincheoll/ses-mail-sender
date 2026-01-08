export interface Template {
  name: string;
  content: string;
  variables: string[];
}

export interface CsvRow {
  email: string;
  [key: string]: string;
}

export interface ParseCsvResult {
  headers: string[];
  rows: CsvRow[];
  error?: string;
}

export interface SendProgress {
  type: "progress" | "success" | "error" | "complete";
  current: number;
  total: number;
  email?: string;
  message?: string;
  messageId?: string;
  successCount?: number;
  errorCount?: number;
}

export interface SendRequest {
  template: string;
  subject: string;
  recipients: CsvRow[];
  fromEmail?: string;
  rateLimit?: number;
}
