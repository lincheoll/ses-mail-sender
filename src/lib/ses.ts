import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";

let sesClient: SESClient | null = null;

/**
 * Gets or creates the SES client (lazy initialization)
 */
function getClient(): SESClient {
  if (!sesClient) {
    sesClient = new SESClient({
      region: process.env.AWS_REGION || "ap-northeast-2",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
    });
  }
  return sesClient;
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

  const command = new SendEmailCommand({
    Source: from,
    Destination: {
      ToAddresses: [to],
    },
    Message: {
      Subject: {
        Charset: "UTF-8",
        Data: subject,
      },
      Body: {
        Html: {
          Charset: "UTF-8",
          Data: htmlBody,
        },
      },
    },
  });

  try {
    const response = await getClient().send(command);
    return { success: true, messageId: response.MessageId };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}

// SES default rate limit (emails per second)
export const DEFAULT_RATE_LIMIT = 14;
export const DEFAULT_BATCH_DELAY_MS = 1000;
