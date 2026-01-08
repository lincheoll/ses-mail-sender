"use client";

import { useState, useCallback } from "react";
import { useI18n } from "@/i18n/client";
import { CsvRow } from "@/types";
import { parseCsv, validateEmail } from "@/lib/csv";

interface CsvUploaderProps {
  onDataLoaded: (headers: string[], rows: CsvRow[]) => void;
  templateVariables: string[];
}

export default function CsvUploader({
  onDataLoaded,
  templateVariables,
}: CsvUploaderProps) {
  const { t } = useI18n();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [invalidEmails, setInvalidEmails] = useState<string[]>([]);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setFileName(file.name);
      setError(null);
      setInvalidEmails([]);

      const text = await file.text();
      const result = parseCsv(text);

      if (result.error) {
        setError(
          result.error === "EMAIL_REQUIRED"
            ? t("csv.emailRequired")
            : result.error
        );
        setHeaders([]);
        setRows([]);
        onDataLoaded([], []);
        return;
      }

      // Validate emails
      const invalid = result.rows
        .filter((row) => !validateEmail(row.email))
        .map((row) => row.email);

      if (invalid.length > 0) {
        setInvalidEmails(invalid.slice(0, 5));
      }

      const validRows = result.rows.filter((row) => validateEmail(row.email));

      setHeaders(result.headers);
      setRows(validRows);
      onDataLoaded(result.headers, validRows);
    },
    [onDataLoaded, t]
  );

  const unmappedVariables = templateVariables.filter(
    (v) => !headers.includes(v.toLowerCase())
  );

  return (
    <div className="border rounded-lg bg-white">
      <div className="p-3 border-b">
        <h3 className="font-semibold">{t("csv.title")}</h3>
      </div>
      <div className="p-4">
        <label className="block">
          <div className="flex items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-50">
            <div className="text-center">
              <svg
                className="mx-auto h-12 w-12 text-gray-400"
                stroke="currentColor"
                fill="none"
                viewBox="0 0 48 48"
              >
                <path
                  d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <p className="mt-1 text-sm text-gray-600">
                {fileName || t("csv.selectFile")}
              </p>
              <p className="text-xs text-gray-500">{t("csv.fileHint")}</p>
            </div>
          </div>
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {error && (
          <div className="mt-3 p-3 bg-red-50 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        {invalidEmails.length > 0 && (
          <div className="mt-3 p-3 bg-yellow-50 text-yellow-700 rounded text-sm">
            <p className="font-medium">
              {t("csv.invalidEmails", { count: invalidEmails.length })}
            </p>
            <ul className="mt-1 list-disc list-inside">
              {invalidEmails.map((email, i) => (
                <li key={i}>{email}</li>
              ))}
            </ul>
          </div>
        )}

        {rows.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                {t("csv.recipients", { count: rows.length })}
              </span>
              <span className="text-xs text-gray-500">
                {t("csv.fields")}: {headers.join(", ")}
              </span>
            </div>

            {unmappedVariables.length > 0 && (
              <div className="p-2 bg-orange-50 text-orange-700 rounded text-xs">
                ⚠️ {t("csv.unmappedVariables")} {unmappedVariables.join(", ")}
              </div>
            )}

            <div className="mt-2 max-h-32 overflow-y-auto border rounded">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    {headers.slice(0, 4).map((h) => (
                      <th key={h} className="px-2 py-1 text-left font-medium">
                        {h}
                      </th>
                    ))}
                    {headers.length > 4 && (
                      <th className="px-2 py-1 text-left font-medium">...</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-t">
                      {headers.slice(0, 4).map((h) => (
                        <td key={h} className="px-2 py-1 truncate max-w-[100px]">
                          {row[h]}
                        </td>
                      ))}
                      {headers.length > 4 && <td className="px-2 py-1">...</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 5 && (
                <div className="p-2 text-center text-gray-500 bg-gray-50">
                  {t("csv.moreRecipients", { count: rows.length - 5 })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
