import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import nodemailer from "nodemailer";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    const sesClient = new SESv2Client({
      region: process.env.AWS_REGION || "ap-northeast-2",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
    });
    transporter = nodemailer.createTransport({
      SES: { sesClient, SendEmailCommand },
    });
  }
  return transporter;
}

export interface SendEmailParams {
  to: string;
  subject: string;
  htmlBody: string;
  fromEmail?: string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Sends an email using AWS SES
 */
export async function sendEmail({
  to,
  subject,
  htmlBody,
  fromEmail,
}: SendEmailParams): Promise<SendEmailResult> {
  const from = fromEmail || "noreply@example.com";

  try {
    const response = await getTransporter().sendMail({
      from: from,
      to: to,
      subject: subject,
      html: htmlBody,
      attachments: [],
    });
    return { success: true, messageId: response.messageId };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}

// SES default rate limit (emails per second)
export const DEFAULT_RATE_LIMIT = 14;
export const DEFAULT_BATCH_DELAY_MS = 1000;
