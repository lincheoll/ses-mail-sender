"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/i18n/client";
import { CsvRow } from "@/types";

interface TemplatePreviewProps {
  content: string;
  sampleData?: CsvRow;
}

export default function TemplatePreview({
  content,
  sampleData,
}: TemplatePreviewProps) {
  const { t } = useI18n();
  const [renderedHtml, setRenderedHtml] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!content) {
      setRenderedHtml("");
      return;
    }

    const renderPreview = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            template: content,
            data: sampleData || {},
          }),
        });
        const data = await res.json();
        setRenderedHtml(data.html || "");
      } catch (error) {
        console.error("Failed to render preview:", error);
      } finally {
        setLoading(false);
      }
    };

    const debounce = setTimeout(renderPreview, 300);
    return () => clearTimeout(debounce);
  }, [content, sampleData]);

  if (!content) {
    return (
      <div className="border rounded-lg bg-white p-8 text-center text-gray-500 h-full flex items-center justify-center">
        {t("preview.selectTemplate")}
      </div>
    );
  }

  return (
    <div className="border rounded-lg bg-white flex flex-col h-full">
      <div className="p-3 border-b">
        <h3 className="font-semibold">{t("preview.title")}</h3>
        {sampleData && (
          <span className="text-xs text-gray-500">
            {t("preview.sampleData")}: {sampleData.email}
          </span>
        )}
      </div>
      <div className="flex-1 relative">
        {loading && (
          <div className="absolute inset-0 bg-white/50 flex items-center justify-center">
            {t("common.loading")}
          </div>
        )}
        <iframe
          srcDoc={renderedHtml}
          className="w-full h-full min-h-[400px] border-0"
          sandbox="allow-same-origin"
          title={t("preview.title")}
        />
      </div>
    </div>
  );
}
