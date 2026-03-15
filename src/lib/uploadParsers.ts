import { parse as parseCsv } from "csv-parse/sync";
import * as XLSX from "xlsx";

export type ParsedUpload = {
  fileType: "csv" | "xlsx" | "json";
  columns: string[];
  rows: Record<string, string>[];
};

export async function parseUploadedFile(file: File): Promise<ParsedUpload> {
  const fileType = detectFileType(file.name);

  if (fileType === "csv") {
    const text = await file.text();
    const records = parseCsv(text, {
      columns: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }) as Record<string, unknown>[];

    return normalizeRecords("csv", records);
  }

  if (fileType === "json") {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    const records = extractJsonRecords(parsed);
    return normalizeRecords("json", records);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("The spreadsheet does not contain any worksheets.");
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: "",
    raw: false,
  });

  return normalizeRecords("xlsx", records);
}

function detectFileType(fileName: string): ParsedUpload["fileType"] {
  const normalized = fileName.trim().toLowerCase();

  if (normalized.endsWith(".xlsx")) {
    return "xlsx";
  }

  if (normalized.endsWith(".json")) {
    return "json";
  }

  return "csv";
}

function extractJsonRecords(parsed: unknown): Record<string, unknown>[] {
  if (Array.isArray(parsed)) {
    return assertRecordArray(parsed);
  }

  if (parsed && typeof parsed === "object") {
    const candidate = parsed as Record<string, unknown>;
    for (const key of ["rows", "records", "data", "contracts"]) {
      if (Array.isArray(candidate[key])) {
        return assertRecordArray(candidate[key]);
      }
    }
  }

  throw new Error("JSON uploads must contain an array of objects or an object with rows, records, data, or contracts.");
}

function assertRecordArray(value: unknown[]): Record<string, unknown>[] {
  if (!value.every((entry) => entry && typeof entry === "object" && !Array.isArray(entry))) {
    throw new Error("Uploaded rows must be JSON objects with key-value pairs.");
  }

  return value as Record<string, unknown>[];
}

function normalizeRecords(
  fileType: ParsedUpload["fileType"],
  records: Record<string, unknown>[]
): ParsedUpload {
  const normalizedRecords = records.map((record) => normalizeContractIdentifierAliases(record));

  const columns = Array.from(
    new Set(
      normalizedRecords.flatMap((record) => Object.keys(record))
    )
  );

  const rows = normalizedRecords.map((record) =>
    Object.fromEntries(
      columns.map((column) => [column, stringifyValue(record[column])])
    )
  );

  return {
    fileType,
    columns,
    rows,
  };
}

function normalizeContractIdentifierAliases(record: Record<string, unknown>): Record<string, unknown> {
  const normalizedRecord = { ...record };
  const identifier = pickContractIdentifier(record.contractIdentifier, record.contractID);

  if (identifier) {
    normalizedRecord.contractIdentifier = identifier;
    normalizedRecord.contractID = identifier;
  }

  return normalizedRecord;
}

function pickContractIdentifier(...candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) {
      continue;
    }

    const normalized = String(candidate).trim();
    if (normalized.length > 0) {
      return normalized;
    }
  }

  return null;
}

function stringifyValue(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}
