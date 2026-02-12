/**
 * Excel (XLSX) export utility.
 * Converts Transaction[] into a downloadable Excel file.
 * Uses the xlsx library (SheetJS).
 */

import * as XLSX from "xlsx";
import type { Transaction } from "@/types";

/**
 * Generates an Excel workbook buffer from transactions.
 * Creates a single worksheet with headers and data.
 *
 * @param transactions - Array of transactions to export
 * @returns ArrayBuffer containing the XLSX file data
 */
export function generateXlsx(transactions: Transaction[]): ArrayBuffer {
  // Create a new workbook
  const workbook = XLSX.utils.book_new();

  // Convert transactions to a 2D array with headers
  const headers = ["Date", "Description", "Debit", "Credit", "Balance"];

  const data = transactions.map((t) => [
    t.date,
    t.description,
    t.debit,
    t.credit,
    t.balance,
  ]);

  // Create worksheet from array of arrays
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data]);

  // Set column widths for better readability
  worksheet["!cols"] = [
    { wch: 12 }, // Date
    { wch: 40 }, // Description
    { wch: 14 }, // Debit
    { wch: 14 }, // Credit
    { wch: 14 }, // Balance
  ];

  // Add the worksheet to the workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, "Transactions");

  // Generate the XLSX buffer
  const buffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });

  return buffer;
}

/**
 * Triggers an Excel file download in the browser.
 *
 * @param transactions - Array of transactions to export
 * @param filename - The download filename (default: "bank-statement.xlsx")
 */
export function downloadXlsx(
  transactions: Transaction[],
  filename: string = "bank-statement.xlsx"
): void {
  const buffer = generateXlsx(transactions);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  // Clean up the object URL
  URL.revokeObjectURL(url);
}
