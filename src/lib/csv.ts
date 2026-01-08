import Papa from "papaparse";
import { CsvRow, ParseCsvResult } from "@/types";

export function parseCsv(csvText: string): ParseCsvResult {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    delimiter: ",",
    delimitersToGuess: [","],
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  if (result.errors.length > 0) {
    return {
      headers: [],
      rows: [],
      error: result.errors[0].message,
    };
  }

  const headers = result.meta.fields || [];

  if (!headers.includes("email")) {
    return {
      headers: [],
      rows: [],
      error: "EMAIL_REQUIRED",
    };
  }

  const rows = result.data.filter((row) => row.email && row.email.trim()) as CsvRow[];

  return { headers, rows };
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}
