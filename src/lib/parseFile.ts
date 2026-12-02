import Papa from "papaparse";
import * as XLSX from "xlsx";

export type ParsedRow = Record<string, string | number | boolean | null>;

export interface ParseResult {
  data: ParsedRow[];
  columns: string[];
  rowCount: number;
}

const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];

function getExtension(file: File): string {
  const name = file.name.toLowerCase();
  const idx = name.lastIndexOf(".");
  return idx === -1 ? "" : name.slice(idx);
}

function isAccepted(file: File): boolean {
  return ACCEPTED_EXTENSIONS.includes(getExtension(file));
}

/**
 * Parses a CSV or Excel file into a normalized array of row objects.
 * The first row is treated as headers; all values are trimmed to strings.
 */
export async function parseFile(file: File): Promise<ParseResult> {
  if (!isAccepted(file)) {
    throw new Error("Unsupported file type. Please upload a .csv or .xlsx file.");
  }

  const ext = getExtension(file);

  if (ext === ".csv") {
    return parseCsv(file);
  }
  return parseExcel(file);
}

function parseCsv(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        const rows = results.data.filter((r) =>
          Object.values(r).some((v) => v !== null && String(v).trim() !== "")
        );
        if (rows.length === 0) {
          reject(new Error("The CSV file appears to be empty."));
          return;
        }
        const columns = results.meta.fields ?? Object.keys(rows[0]);
        resolve({
          data: rows.map((r) => ({ ...r })),
          columns,
          rowCount: rows.length,
        });
      },
      error: (err) => reject(new Error(`CSV parse failed: ${err.message}`)),
    });
  });
}

async function parseExcel(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: "array" });
  } catch {
    throw new Error("Failed to read the Excel file. It may be corrupted.");
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The Excel file has no sheets.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet, {
    defval: "",
    raw: false, // return formatted strings for consistent display
  });

  const filtered = rows.filter((r) =>
    Object.values(r).some((v) => String(v ?? "").trim() !== "")
  );
  if (filtered.length === 0) {
    throw new Error("The Excel file appears to be empty.");
  }

  const columns = Object.keys(filtered[0]);
  return {
    data: filtered.map((r) => ({ ...r })),
    columns,
    rowCount: filtered.length,
  };
}
