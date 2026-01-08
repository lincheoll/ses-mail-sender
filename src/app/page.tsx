"use client";

import { useState, useCallback } from "react";
import { useI18n } from "@/i18n/client";
import TemplateList from "@/components/TemplateList";
import TemplateEditor from "@/components/TemplateEditor";
import TemplatePreview from "@/components/TemplatePreview";
import CsvUploader from "@/components/CsvUploader";
import SendProgress from "@/components/SendProgress";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { CsvRow } from "@/types";

type Step = "edit" | "send";

const DEFAULT_FROM_EMAIL = process.env.NEXT_PUBLIC_SES_FROM_EMAIL || "";
const DEFAULT_RATE_LIMIT = 14;

export default function Home() {
  const { t } = useI18n();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [templateContent, setTemplateContent] = useState("");
  const [templateVariables, setTemplateVariables] = useState<string[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [subject, setSubject] = useState("");
  const [fromEmail, setFromEmail] = useState(DEFAULT_FROM_EMAIL);
  const [rateLimit, setRateLimit] = useState(DEFAULT_RATE_LIMIT);
  const [rateLimitInput, setRateLimitInput] = useState(String(DEFAULT_RATE_LIMIT));
  const [step, setStep] = useState<Step>("edit");
  const [refreshKey, setRefreshKey] = useState(0);

  const handleCsvLoaded = useCallback((headers: string[], rows: CsvRow[]) => {
    setCsvHeaders(headers);
    setCsvRows(rows);
  }, []);

  const sampleData = csvRows.length > 0 ? csvRows[0] : undefined;

  const canSend =
    templateContent.trim() !== "" &&
    subject.trim() !== "" &&
    fromEmail.trim() !== "" &&
    csvRows.length > 0;

  const handleComplete = () => {
    setStep("edit");
    setCsvRows([]);
    setCsvHeaders([]);
    setSubject("");
  };

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-6 flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              {t("header.title")}
            </h1>
            <p className="text-gray-600">
              {t("header.description")}
            </p>
          </div>
          <LanguageSwitcher />
        </header>

        {step === "edit" && (
          <div className="grid grid-cols-12 gap-6">
            {/* Left: Template list + CSV upload */}
            <div className="col-span-3 space-y-4">
              <TemplateList
                key={refreshKey}
                onSelect={setSelectedTemplate}
                selectedTemplate={selectedTemplate}
                onRefresh={() => setRefreshKey((k) => k + 1)}
              />
              <CsvUploader
                onDataLoaded={handleCsvLoaded}
                templateVariables={templateVariables}
              />
            </div>

            {/* Center: Template editor */}
            <div className="col-span-5">
              <TemplateEditor
                templateName={selectedTemplate}
                onContentChange={setTemplateContent}
                onVariablesChange={setTemplateVariables}
              />
            </div>

            {/* Right: Preview + Send settings */}
            <div className="col-span-4 space-y-4">
              <TemplatePreview
                content={templateContent}
                sampleData={sampleData}
              />

              {/* Send settings */}
              <div className="border rounded-lg bg-white p-4">
                <h3 className="font-semibold mb-3">{t("settings.title")}</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t("settings.fromEmail")}
                    </label>
                    <input
                      type="email"
                      value={fromEmail}
                      onChange={(e) => setFromEmail(e.target.value)}
                      placeholder="noreply@example.com"
                      className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t("settings.subject")}
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t("settings.subjectPlaceholder")}
                      className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {t("settings.subjectHint")}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t("settings.rateLimit")}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={rateLimitInput}
                      onChange={(e) => setRateLimitInput(e.target.value)}
                      onBlur={() => {
                        const val = Math.min(14, Math.max(1, parseInt(rateLimitInput) || 14));
                        setRateLimit(val);
                        setRateLimitInput(String(val));
                      }}
                      className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {t("settings.rateLimitHint")}
                    </p>
                  </div>

                  <div className="pt-2">
                    <div className="text-sm text-gray-600 mb-2">
                      {t("settings.recipients")}: <strong>{csvRows.length}</strong>
                      {templateVariables.length > 0 && (
                        <span className="ml-2">
                          {t("settings.variables")}: {templateVariables.join(", ")}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setStep("send")}
                      disabled={!canSend}
                      className="w-full py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t("settings.prepare")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === "send" && (
          <div className="max-w-md mx-auto">
            <button
              onClick={() => setStep("edit")}
              className="mb-4 text-blue-500 hover:underline"
            >
              {t("send.backToEdit")}
            </button>
            <SendProgress
              template={templateContent}
              subject={subject}
              recipients={csvRows}
              fromEmail={fromEmail}
              rateLimit={rateLimit}
              onComplete={handleComplete}
            />
          </div>
        )}
      </div>
    </main>
  );
}
