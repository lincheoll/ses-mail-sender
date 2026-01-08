"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/i18n/client";

interface TemplateListProps {
  onSelect: (name: string) => void;
  selectedTemplate: string | null;
  onRefresh?: () => void;
}

export default function TemplateList({
  onSelect,
  selectedTemplate,
  onRefresh,
}: TemplateListProps) {
  const { t } = useI18n();
  const [templates, setTemplates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch (error) {
      console.error("Failed to load template list:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleCreate = async () => {
    if (!newName.trim()) return;

    try {
      await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          content: `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Email Template</title>
</head>
<body>
  <h1>Hello, <%= name %>!</h1>
  <p>Please write your email content here.</p>
</body>
</html>`,
        }),
      });
      setNewName("");
      setShowCreate(false);
      fetchTemplates();
      onRefresh?.();
    } catch (error) {
      console.error("Failed to create template:", error);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(t("template.confirmDelete", { name }))) return;

    try {
      await fetch(`/api/templates/${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      fetchTemplates();
      if (selectedTemplate === name) {
        onSelect("");
      }
      onRefresh?.();
    } catch (error) {
      console.error("Failed to delete template:", error);
    }
  };

  if (loading) {
    return <div className="p-4 text-gray-500">{t("common.loading")}</div>;
  }

  return (
    <div className="border rounded-lg bg-white">
      <div className="p-3 border-b flex justify-between items-center">
        <h3 className="font-semibold">{t("template.list")}</h3>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="text-sm px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          + {t("template.new")}
        </button>
      </div>

      {showCreate && (
        <div className="p-3 border-b bg-gray-50 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("template.namePlaceholder")}
            className="flex-1 px-3 py-1 border rounded text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
          />
          <button
            onClick={handleCreate}
            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
          >
            {t("template.create")}
          </button>
        </div>
      )}

      <ul className="max-h-64 overflow-y-auto">
        {templates.length === 0 ? (
          <li className="p-4 text-gray-500 text-center">
            {t("template.empty")}
          </li>
        ) : (
          templates.map((name) => (
            <li
              key={name}
              className={`flex items-center justify-between p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0 ${
                selectedTemplate === name ? "bg-blue-50" : ""
              }`}
            >
              <span
                onClick={() => onSelect(name)}
                className="flex-1 truncate"
              >
                {name}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(name);
                }}
                className="text-red-500 hover:text-red-700 text-sm px-2"
              >
                {t("template.delete")}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
