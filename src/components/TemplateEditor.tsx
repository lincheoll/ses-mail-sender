"use client";

import { useState, useEffect, useCallback } from "react";
import { useI18n } from "@/i18n/client";
import { Template } from "@/types";

interface TemplateEditorProps {
  templateName: string | null;
  onContentChange: (content: string) => void;
  onVariablesChange: (variables: string[]) => void;
}

export default function TemplateEditor({
  templateName,
  onContentChange,
  onVariablesChange,
}: TemplateEditorProps) {
  const { t } = useI18n();
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  const extractVariables = useCallback((text: string): string[] => {
    const regex = /<%=\s*(\w+)\s*%>/g;
    const variables = new Set<string>();
    let match;
    while ((match = regex.exec(text)) !== null) {
      variables.add(match[1]);
    }
    return Array.from(variables);
  }, []);

  useEffect(() => {
    if (!templateName) {
      setContent("");
      onContentChange("");
      onVariablesChange([]);
      return;
    }

    const fetchTemplate = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/templates/${encodeURIComponent(templateName)}`);
        if (res.ok) {
          const data: Template = await res.json();
          setContent(data.content);
          onContentChange(data.content);
          onVariablesChange(data.variables);
        }
      } catch (error) {
        console.error("Failed to load template:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTemplate();
  }, [templateName, onContentChange, onVariablesChange]);

  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    onContentChange(newContent);
    onVariablesChange(extractVariables(newContent));
  };

  const handleSave = async () => {
    if (!templateName) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/templates/${encodeURIComponent(templateName)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setLastSaved(new Date());
      }
    } catch (error) {
      console.error("Failed to save template:", error);
    } finally {
      setSaving(false);
    }
  };

  if (!templateName) {
    return (
      <div className="border rounded-lg bg-white p-8 text-center text-gray-500">
        {t("template.selectOrCreate")}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="border rounded-lg bg-white p-8 text-center text-gray-500">
        {t("common.loading")}
      </div>
    );
  }

  return (
    <div className="border rounded-lg bg-white flex flex-col h-full">
      <div className="p-3 border-b flex justify-between items-center">
        <div>
          <h3 className="font-semibold">{templateName}</h3>
          {lastSaved && (
            <span className="text-xs text-gray-500">
              {t("template.lastSaved")}: {lastSaved.toLocaleTimeString()}
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-1 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
        >
          {saving ? t("template.saving") : t("template.save")}
        </button>
      </div>
      <div className="flex-1 p-3">
        <textarea
          value={content}
          onChange={(e) => handleContentChange(e.target.value)}
          className="w-full h-full min-h-[400px] font-mono text-sm p-3 border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder={t("template.placeholder")}
          spellCheck={false}
        />
      </div>
      <div className="p-3 border-t bg-gray-50 text-xs text-gray-600">
        {t("template.variableHint")}
      </div>
    </div>
  );
}
