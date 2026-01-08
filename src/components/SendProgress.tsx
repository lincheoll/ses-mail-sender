"use client";

import { useState, useCallback, useRef } from "react";
import { useI18n } from "@/i18n/client";
import { CsvRow, SendProgress as SendProgressType } from "@/types";

interface SendResult {
  email: string;
  status: "success" | "error";
  message?: string;
  messageId?: string;
  timestamp: string;
}

interface SendProgressProps {
  template: string;
  subject: string;
  recipients: CsvRow[];
  fromEmail: string;
  rateLimit: number;
  onComplete: () => void;
}

export default function SendProgress({
  template,
  subject,
  recipients,
  fromEmail,
  rateLimit,
  onComplete,
}: SendProgressProps) {
  const { t } = useI18n();
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<SendProgressType | null>(null);
  const [completed, setCompleted] = useState(false);
  const resultsRef = useRef<SendResult[]>([]);
  const [results, setResults] = useState<SendResult[]>([]);

  const startSending = useCallback(async () => {
    if (sending) return;

    setSending(true);
    setProgress(null);
    setCompleted(false);
    resultsRef.current = [];
    setResults([]);

    try {
      const response = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template, subject, recipients, fromEmail, rateLimit }),
      });

      if (!response.ok) {
        throw new Error("Send request failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Unable to read stream");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data: SendProgressType = JSON.parse(line.slice(6));
            setProgress(data);

            if (data.type === "success" && data.email) {
              resultsRef.current.push({
                email: data.email,
                status: "success",
                messageId: data.messageId,
                timestamp: new Date().toISOString(),
              });
            }

            if (data.type === "error" && data.email) {
              resultsRef.current.push({
                email: data.email,
                status: "error",
                message: data.message,
                timestamp: new Date().toISOString(),
              });
            }

            if (data.type === "complete") {
              setResults([...resultsRef.current]);
              setCompleted(true);
              setSending(false);
            }
          }
        }
      }
    } catch (error) {
      console.error("Send failed:", error);
      setResults([...resultsRef.current]);
      setSending(false);
    }
  }, [sending, template, subject, recipients, fromEmail, rateLimit]);

  const downloadReport = (type: "all" | "failed") => {
    const data = type === "all"
      ? results
      : results.filter(r => r.status === "error");

    if (data.length === 0) return;

    const headers = ["email", "status", "message", "messageId", "timestamp"];
    const csvContent = [
      headers.join(","),
      ...data.map(row =>
        headers.map(h => {
          const val = row[h as keyof SendResult] || "";
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(",")
      )
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `send-report-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadFailedForRetry = () => {
    const failed = results.filter(r => r.status === "error");
    if (failed.length === 0) return;

    const failedRecipients = recipients.filter(r =>
      failed.some(f => f.email === r.email)
    );

    if (failedRecipients.length === 0) return;

    const headers = Object.keys(failedRecipients[0]);
    const csvContent = [
      headers.join(","),
      ...failedRecipients.map(row =>
        headers.map(h => {
          const val = row[h] || "";
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(",")
      )
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `failed-recipients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const progressPercent = progress
    ? Math.round((progress.current / progress.total) * 100)
    : 0;

  const successCount = results.filter(r => r.status === "success").length;
  const errorCount = results.filter(r => r.status === "error").length;
  const errors = results.filter(r => r.status === "error");

  return (
    <div className="border rounded-lg bg-white">
      <div className="p-3 border-b">
        <h3 className="font-semibold">{t("send.title")}</h3>
      </div>
      <div className="p-4">
        {!sending && !completed && (
          <div className="text-center">
            <div className="mb-4 text-left text-sm text-gray-600 space-y-1">
              <p>{t("send.from")}: <strong>{fromEmail}</strong></p>
              <p>{t("send.recipients")}: <strong>{recipients.length}</strong></p>
              <p>{t("send.rate")}: <strong>{rateLimit}/sec</strong></p>
            </div>
            <button
              onClick={startSending}
              disabled={!template || !subject || recipients.length === 0}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t("send.start")}
            </button>
          </div>
        )}

        {(sending || completed) && progress && (
          <div>
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-1">
                <span>
                  {progress.current} / {progress.total}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className={`h-3 rounded-full transition-all ${
                    completed ? "bg-green-500" : "bg-blue-500"
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {sending && progress.email && (
              <p className="text-sm text-gray-600 mb-4">
                {t("send.sending")}: {progress.email}
              </p>
            )}

            {completed && (
              <div className="space-y-3">
                <div className="flex gap-4 justify-center">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {successCount}
                    </div>
                    <div className="text-xs text-gray-500">{t("send.success")}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">
                      {errorCount}
                    </div>
                    <div className="text-xs text-gray-500">{t("send.failed")}</div>
                  </div>
                </div>

                {/* Report download buttons */}
                <div className="flex gap-2 justify-center pt-2">
                  <button
                    onClick={() => downloadReport("all")}
                    className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                  >
                    {t("send.downloadReport")}
                  </button>
                  {errorCount > 0 && (
                    <button
                      onClick={downloadFailedForRetry}
                      className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
                    >
                      {t("send.downloadFailed")}
                    </button>
                  )}
                </div>

                {errors.length > 0 && (
                  <div className="mt-4 max-h-32 overflow-y-auto">
                    <p className="text-sm font-medium text-red-600 mb-2">
                      {t("send.failedList")}:
                    </p>
                    <ul className="text-xs space-y-1">
                      {errors.slice(0, 10).map((err, i) => (
                        <li key={i} className="text-red-600">
                          {err.email}: {err.message}
                        </li>
                      ))}
                      {errors.length > 10 && (
                        <li className="text-gray-500">
                          +{errors.length - 10} {t("send.more")}
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                <button
                  onClick={onComplete}
                  className="w-full mt-4 px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                >
                  {t("send.done")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
