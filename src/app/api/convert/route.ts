/**
 * POST /api/convert
 *
 * Main conversion API endpoint.
 * Accepts a PDF file, extracts content via Nanonets SYNC API,
 * then parses the markdown tables into structured transaction data.
 *
 * Strategy: markdown + financial-docs + PDF splitting.
 * - Uses sync endpoint for speed and consistency.
 * - Splits large PDFs (>5 pages) into chunks processed in parallel.
 * - markdown_options=financial-docs is optimized for bank statements.
 *
 * Why markdown instead of csv+table?
 * - 30-50x faster (seconds vs minutes).
 * - Consistent output format (csv+table returned random formats).
 * - financial-docs mode enhances table and number formatting.
 */

import { NextResponse } from "next/server";
import { writeFile } from "fs/promises";
import { join } from "path";
import { extractBankStatement } from "@/lib/nanonets/client";
import { parseMarkdownResponse } from "@/lib/parsers/markdown-parser";
import { deduplicateTransactions } from "@/lib/parsers/dedup";
import { validateBalances } from "@/lib/parsers/validator";
import { FILE_LIMITS, type ConvertResponse } from "@/types";

/**
 * Handles PDF upload and conversion.
 * Expects multipart/form-data with a "file" field.
 */
export async function POST(request: Request) {
  try {
    // Parse the multipart form data
    const formData = await request.formData();
    const file = formData.get("file");

    // Validate file exists and is a File/Blob
    if (!file || !(file instanceof Blob)) {
      return NextResponse.json<ConvertResponse>(
        { success: false, error: "No PDF file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    if (
      file.type !== "application/pdf" &&
      !file.type.includes("pdf")
    ) {
      return NextResponse.json<ConvertResponse>(
        { success: false, error: "Only PDF files are supported" },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > FILE_LIMITS.MAX_SIZE_BYTES) {
      return NextResponse.json<ConvertResponse>(
        {
          success: false,
          error: `File too large. Maximum size is ${FILE_LIMITS.MAX_SIZE_LABEL}`,
        },
        { status: 400 }
      );
    }

    // Check API key is configured
    if (
      !process.env.NANONETS_API_KEY ||
      process.env.NANONETS_API_KEY === "your_api_key_here"
    ) {
      return NextResponse.json<ConvertResponse>(
        {
          success: false,
          error: "API key not configured. Please set NANONETS_API_KEY in .env.local",
        },
        { status: 500 }
      );
    }

    // -------------------------------------------------------
    // EXTRACTION: Sync markdown with financial-docs mode.
    // Handles large PDFs by splitting into chunks internally.
    // -------------------------------------------------------
    console.log("[CONVERT] Starting extraction...");

    const extraction = await extractBankStatement(file);

    // Debug: log what we received
    console.log(
      `[CONVERT] Received ${extraction.markdown.length} chars of markdown ` +
        `(${extraction.pagesProcessed} pages, ${extraction.processingTime.toFixed(1)}s)`
    );

    // Write the full raw Nanonets response to a debug file.
    // This lets us inspect exactly what the AI returned without
    // scrolling through terminal logs. File is overwritten each time.
    try {
      const debugPath = join(process.cwd(), "debug-nanonets-response.md");
      await writeFile(debugPath, extraction.markdown, "utf-8");
      console.log(`[CONVERT] Full response saved to: debug-nanonets-response.md`);
    } catch {
      // Don't fail the request if debug file write fails
      console.warn("[CONVERT] Could not write debug file");
    }

    // Log a preview of the markdown content (first 500 chars)
    console.log(
      `[CONVERT] Markdown preview:\n${extraction.markdown.substring(0, 500)}`
    );

    // Check if we got any content
    if (!extraction.markdown || extraction.markdown.trim().length === 0) {
      return NextResponse.json<ConvertResponse>(
        {
          success: false,
          error: "Extraction completed but returned no data. Please try again.",
        },
        { status: 422 }
      );
    }

    // -------------------------------------------------------
    // PARSING: Parse markdown tables into transactions.
    // -------------------------------------------------------
    const statementData = parseMarkdownResponse(extraction.markdown);

    console.log(
      `[CONVERT] Parsed ${statementData.transactions.length} transactions`
    );

    // Validate we got at least some transactions
    if (statementData.transactions.length === 0) {
      return NextResponse.json<ConvertResponse>(
        {
          success: false,
          error:
            "No transactions found in the PDF. Please make sure this is a valid bank statement with transaction data.",
        },
        { status: 422 }
      );
    }

    // -------------------------------------------------------
    // DEDUP: Remove adjacent duplicate transactions.
    // PDF chunk boundaries can cause the same transaction to
    // appear in two consecutive chunks.
    // -------------------------------------------------------
    const dedup = deduplicateTransactions(statementData.transactions);
    statementData.transactions = dedup.transactions;

    if (dedup.duplicatesRemoved > 0) {
      console.log(`[CONVERT] Removed ${dedup.duplicatesRemoved} duplicate(s)`);
      statementData.warnings.push(
        `Removed ${dedup.duplicatesRemoved} duplicate transaction(s)`
      );
    }

    // -------------------------------------------------------
    // VALIDATE: Check that running balances are consistent.
    // Mismatches suggest missed or incorrectly parsed transactions.
    // -------------------------------------------------------
    const balanceWarnings = validateBalances(statementData.transactions);

    if (balanceWarnings.length > 0) {
      console.log(`[CONVERT] Balance warnings: ${balanceWarnings.length}`);
      statementData.warnings.push(...balanceWarnings);
    }

    // Return the parsed statement data
    return NextResponse.json<ConvertResponse>({
      success: true,
      data: statementData,
    });
  } catch (error) {
    // Catch-all error handler
    console.error("[CONVERT] Error:", error);

    const message =
      error instanceof Error ? error.message : "An unexpected error occurred";

    return NextResponse.json<ConvertResponse>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
