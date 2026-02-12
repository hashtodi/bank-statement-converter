/**
 * Upload page - handles file upload and shows conversion results.
 * This is the main functional page of the app.
 *
 * Flow:
 * 1. User sees the dropzone and uploads a PDF
 * 2. Progress stepper shows upload → extract → parse stages
 * 3. Results are displayed with summary, export, and table
 * 4. User can download CSV/Excel or convert another file
 */

"use client";

import { useConversion } from "@/hooks/use-conversion";
import { FileDropzone } from "@/components/upload/file-dropzone";
import { UploadProgress } from "@/components/upload/upload-progress";
import { DataTable } from "@/components/results/data-table";
import { ExportButtons } from "@/components/results/export-buttons";
import { StatementSummary } from "@/components/results/statement-summary";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RotateCcw, AlertCircle } from "lucide-react";

export default function UploadPage() {
  const { status, data, error, progress, convert, reset } = useConversion();

  /** Whether the conversion is in progress (any active stage) */
  const isProcessing =
    status === "uploading" ||
    status === "extracting" ||
    status === "parsing";

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 py-8 md:py-12">
          {/* Page header */}
          <div className="mx-auto max-w-3xl text-center px-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
              Convert Your Statement
            </h1>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              Upload a PDF bank statement to extract transactions as CSV or
              Excel
            </p>
          </div>

          {/* Upload section - shown when idle or error */}
          {(status === "idle" || status === "error") && (
            <div className="mt-10">
              <FileDropzone
                onFileSelect={convert}
                disabled={isProcessing}
              />

              {/* Show error alert if conversion failed */}
              {status === "error" && error && (
                <div className="mx-auto mt-6 max-w-xl">
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                </div>
              )}
            </div>
          )}

          {/* Progress section - shown during upload/processing */}
          {isProcessing && (
            <div className="mt-10">
              <UploadProgress
                status={status}
                progress={progress}
                error={error}
              />
            </div>
          )}

          {/* Results section - shown on success */}
          {status === "success" && data && (
            <div className="mt-10 space-y-6">
              {/* Summary cards */}
              <StatementSummary data={data} />

              <Separator />

              {/* Action bar: export buttons + convert another.
                  Stacks vertically on mobile, horizontal on sm+ */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <ExportButtons transactions={data.transactions} />

                <Button
                  variant="outline"
                  onClick={reset}
                  className="gap-2 w-full sm:w-auto"
                >
                  <RotateCcw className="h-4 w-4" />
                  Convert Another
                </Button>
              </div>

              <Separator />

              {/* Section header for the table */}
              <div>
                <h2 className="text-lg font-semibold">Transactions</h2>
                <p className="text-sm text-muted-foreground">
                  All extracted transactions from your bank statement.
                  Click column headers to sort.
                </p>
              </div>

              {/* Transaction table with search, filter, and sorting */}
              <DataTable
                transactions={data.transactions}
                currency={data.currency}
              />
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
