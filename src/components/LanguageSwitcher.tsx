"use client";

import { useI18n } from "@/i18n/client";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <div className="flex items-center gap-1 text-sm">
      <button
        onClick={() => setLocale("en")}
        className={`px-2 py-1 rounded ${
          locale === "en"
            ? "bg-blue-500 text-white"
            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }`}
      >
        EN
      </button>
      <button
        onClick={() => setLocale("ko")}
        className={`px-2 py-1 rounded ${
          locale === "ko"
            ? "bg-blue-500 text-white"
            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }`}
      >
        한국어
      </button>
    </div>
  );
}
