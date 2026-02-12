/**
 * Core types for the Bank Statement Converter.
 * These types are shared across the entire application.
 */

/**
 * A single bank transaction extracted from a statement.
 * debit/credit/balance can be null if not found in the PDF.
 */
export interface Transaction {
  date: string;
  description: string;
  debit: number | null;
  credit: number | null;
  balance: number | null;
}

/**
 * Complete extracted statement data returned by the API.
 * Contains metadata about the bank + list of transactions.
 */
export interface StatementData {
  bankName: string | null;
  accountNumber: string | null;
  currency: string | null;
  statementPeriod: string | null;
  transactions: Transaction[];
  warnings: string[];
  extractionMethod: "markdown";
}

/**
 * API response shape from POST /api/convert.
 * Either returns data or an error message.
 */
export interface ConvertResponse {
  success: boolean;
  data?: StatementData;
  error?: string;
}

/**
 * File validation constraints.
 * Used on both frontend and backend.
 */
export const FILE_LIMITS = {
  /** Maximum file size in bytes (50MB) */
  MAX_SIZE_BYTES: 50 * 1024 * 1024,
  /** Maximum file size as human-readable string */
  MAX_SIZE_LABEL: "50MB",
  /** Allowed MIME types */
  ALLOWED_TYPES: ["application/pdf"],
  /** Maximum number of pages */
  MAX_PAGES: 200,
} as const;
