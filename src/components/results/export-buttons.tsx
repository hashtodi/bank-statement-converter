/**
 * Export buttons component.
 * Allows users to download transactions as CSV or Excel.
 */

"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateCsv, downloadCsv } from "@/lib/export/csv";
import { downloadXlsx } from "@/lib/export/xlsx";
import type { Transaction } from "@/types";

interface ExportButtonsProps {
  transactions: Transaction[];
  /** Optional filename prefix (without extension) */
  filenamePrefix?: string;
}

export function ExportButtons({
  transactions,
  filenamePrefix = "bank-statement",
}: ExportButtonsProps) {
  /** Handle CSV download */
  const handleCsvExport = () => {
    const csv = generateCsv(transactions);
    downloadCsv(csv, `${filenamePrefix}.csv`);
  };

  /** Handle Excel download */
  const handleXlsxExport = () => {
    downloadXlsx(transactions, `${filenamePrefix}.xlsx`);
  };

  return (
    <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
      {/* Download as CSV */}
      <Button
        variant="outline"
        onClick={handleCsvExport}
        className="gap-2 flex-1 sm:flex-none"
      >
        <FileText className="h-4 w-4" />
        <span className="hidden xs:inline">Download</span> CSV
      </Button>

      {/* Download as Excel */}
      <Button
        onClick={handleXlsxExport}
        className="gap-2 flex-1 sm:flex-none"
      >
        <FileSpreadsheet className="h-4 w-4" />
        <span className="hidden xs:inline">Download</span> Excel
      </Button>
    </div>
  );
}
