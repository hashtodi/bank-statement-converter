/**
 * CSV export utility.
 * Converts Transaction[] into a downloadable CSV string.
 */

import type { Transaction } from "@/types";

/**
 * Generates a CSV string from an array of transactions.
 * Includes a header row and properly escapes values.
 *
 * @param transactions - Array of transactions to export
 * @returns CSV string ready for download
 */
export function generateCsv(transactions: Transaction[]): string {
  // CSV header row
  const headers = ["Date", "Description", "Debit", "Credit", "Balance"];

  // Build rows
  const rows = transactions.map((t) => [
    escapeCsvField(t.date),
    escapeCsvField(t.description),
    t.debit !== null ? t.debit.toFixed(2) : "",
    t.credit !== null ? t.credit.toFixed(2) : "",
    t.balance !== null ? t.balance.toFixed(2) : "",
  ]);

  // Combine header and rows
  const csvLines = [headers.join(","), ...rows.map((row) => row.join(","))];

  return csvLines.join("\n");
}

/**
 * Escapes a CSV field value.
 * Wraps in quotes if it contains commas, quotes, or newlines.
 */
function escapeCsvField(value: string): string {
  if (
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n")
  ) {
    // Escape double quotes by doubling them
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Triggers a CSV file download in the browser.
 *
 * @param csvContent - The CSV string content
 * @param filename - The download filename (default: "bank-statement.csv")
 */
export function downloadCsv(
  csvContent: string,
  filename: string = "bank-statement.csv"
): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  // Clean up the object URL
  URL.revokeObjectURL(url);
}
