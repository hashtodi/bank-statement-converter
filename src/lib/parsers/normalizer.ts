/**
 * Normalization utilities for transaction data.
 * Handles cleaning amounts, dates, and other extracted values.
 */

import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

// Enable custom date format parsing in dayjs
dayjs.extend(customParseFormat);

/**
 * Common date formats found in bank statements worldwide.
 * Used to parse various date strings into a standard format.
 *
 * IMPORTANT: DD-MM formats come BEFORE MM-DD formats because
 * most bank statements (especially Indian) use DD-MM ordering.
 * For ambiguous dates like 02-01-26, DD-MM wins (= Jan 2, not Feb 1).
 *
 * 2-digit year formats (YY) are included because Indian banks
 * commonly use DD-MM-YY (e.g., 02-01-26 for January 2, 2026).
 */
const DATE_FORMATS = [
  // 4-digit year formats first (more specific)
  "DD/MM/YYYY",
  "DD-MM-YYYY",
  "DD.MM.YYYY",
  "D/M/YYYY",
  "D-M-YYYY",
  "YYYY-MM-DD",
  "YYYY/MM/DD",
  "DD MMM YYYY",
  "MMM DD, YYYY",
  "MM/DD/YYYY",
  "MM-DD-YYYY",
  // 2-digit year formats (DD-MM before MM-DD for Indian bank statements)
  "DD/MM/YY",
  "DD-MM-YY",
  "DD MMM YY",
  "MM/DD/YY",
  "MM-DD-YY",
];

/** Standard output date format: YYYY-MM-DD */
const OUTPUT_FORMAT = "YYYY-MM-DD";

/**
 * Normalizes a date string from any common format to YYYY-MM-DD.
 * Returns the original string if parsing fails.
 *
 * @param dateStr - The date string to normalize
 * @returns Normalized date string in YYYY-MM-DD format
 */
export function normalizeDate(dateStr: string): string {
  if (!dateStr || dateStr.trim().length === 0) return dateStr;

  const cleaned = dateStr.trim();

  // Try each known format
  for (const format of DATE_FORMATS) {
    const parsed = dayjs(cleaned, format, true);
    if (parsed.isValid()) {
      return parsed.format(OUTPUT_FORMAT);
    }
  }

  // Try dayjs default parsing as a last resort
  const fallback = dayjs(cleaned);
  if (fallback.isValid()) {
    return fallback.format(OUTPUT_FORMAT);
  }

  // Return original string if all parsing fails
  return cleaned;
}

/**
 * Normalizes an amount value to a number.
 * Handles strings with currency symbols, commas, spaces, etc.
 * Returns null for empty, zero, or unparseable values.
 *
 * @param value - The raw amount (string, number, or null)
 * @returns Cleaned number or null
 */
export function normalizeAmount(value: unknown): number | null {
  // Already a number
  if (typeof value === "number") {
    return value === 0 ? null : Math.abs(value);
  }

  // Null or undefined
  if (value === null || value === undefined) return null;

  // String: clean and parse
  if (typeof value === "string") {
    const cleaned = value.trim();

    // Empty or dash means no value
    if (cleaned === "" || cleaned === "-" || cleaned === "--") return null;

    // Remove currency symbols, commas, spaces, and other non-numeric chars
    // Keep digits, dots, and minus signs
    const numericStr = cleaned
      .replace(/[^0-9.\-]/g, "")
      .trim();

    if (numericStr.length === 0) return null;

    const parsed = parseFloat(numericStr);

    // Return null for NaN or zero
    if (isNaN(parsed) || parsed === 0) return null;

    // Always return positive (debit/credit context determines sign)
    return Math.abs(parsed);
  }

  return null;
}
