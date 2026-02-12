/**
 * Nanonets DocStrange API client (v1).
 *
 * Strategy: SYNC endpoint only + PDF splitting.
 * - Sync is fast (seconds), consistent, and reliable.
 * - For PDFs >5 pages, we split into chunks and process in parallel.
 * - Uses markdown + financial-docs for optimized financial document extraction.
 *
 * Why NOT async?
 * - Async with csv_options=table took 43-271s (vs ~3s for sync markdown).
 * - Async returned inconsistent formats (markdown, JSON, truncated).
 * - Long-running async requests caused dev server memory crashes.
 *
 * API docs: https://docstrange.nanonets.com/docs
 */

import { type ExtractRequest, type ExtractResponse } from "./types";
import { getPageCount, splitPdf } from "@/lib/pdf/splitter";

/** Base URL for all Nanonets API endpoints */
const API_BASE = "https://extraction-api.nanonets.com/api/v1/extract";

/**
 * Custom instructions sent to the Nanonets AI along with every extraction.
 * These guide the AI to normalize dates, headers, and amounts so our
 * parser receives clean, standardized data regardless of bank format.
 *
 * - Dates: YYYY-MM-DD prevents DD-MM vs MM-DD ambiguity.
 * - Headers: Standard names ensure our keyword matching works on first try.
 * - Single Amount column: Some banks use one column instead of Debit/Credit.
 * - Currency symbols: Removed so normalizeAmount gets clean numbers.
 */
const BANK_STATEMENT_INSTRUCTIONS = [
  // Core task
  "This is a bank statement. Extract ALL transactions accurately.",
  // Date normalization — prevents DD-MM vs MM-DD ambiguity
  "Format ALL dates in YYYY-MM-DD format (e.g., 2026-01-15).",
  // Standard column headers — our parser matches these keywords
  "Use these exact column headers: Date, Description, Debit, Credit, Balance.",
  // Single Amount column handling — some banks use one column
  "If the statement has a single Amount column instead of separate Debit/Credit, split it into Debit and Credit columns based on transaction type.",
  // Clean numeric values
  "Remove currency symbols from all amounts. Use plain numbers with two decimal places.",
  // KEY RULE 1: One transaction = one row.
  // Many banks (e.g. ICICI) wrap descriptions across 2-3 physical lines.
  // Without this, each line becomes a separate row causing orphan rows.
  "Each transaction MUST be exactly one table row with a Date, Description, and a Balance value.",
  "If a description spans multiple lines in the PDF, combine all lines into a single Description separated by SPACES.",
  "Never output a row without a Balance — merge it into the adjacent transaction.",
  // KEY RULE 2: Never merge SEPARATE transactions into one row.
  // The AI sometimes concatenates two adjacent transactions into one cell,
  // losing one transaction's amounts entirely.
  "CRITICAL: Never combine two DIFFERENT transactions into a single row. Each transaction in the bank statement has its own unique Balance value and must be a separate row.",
  "If two consecutive transactions appear on the same line in the PDF, they are STILL separate transactions and must be output as separate rows.",
].join(" ");

/**
 * Gets the API key from environment variables.
 * Throws a clear error if not configured.
 */
function getApiKey(): string {
  const key = process.env.NANONETS_API_KEY;
  if (!key || key === "your_api_key_here") {
    throw new Error(
      "NANONETS_API_KEY is not configured. Set it in .env.local"
    );
  }
  return key;
}

/**
 * Builds the multipart FormData from an ExtractRequest.
 * Maps our request interface to the Nanonets API form fields.
 */
function buildFormData(request: ExtractRequest): FormData {
  const formData = new FormData();

  // Add the file (one of three methods is required)
  if (request.file) {
    formData.append("file", request.file);
  } else if (request.fileUrl) {
    formData.append("file_url", request.fileUrl);
  } else if (request.fileBase64) {
    formData.append("file_base64", request.fileBase64);
  } else {
    throw new Error("No file provided. Provide file, fileUrl, or fileBase64.");
  }

  // Required: output format
  formData.append("output_format", request.outputFormat);

  // Optional: markdown options (e.g. "financial-docs")
  if (request.markdownOptions) {
    formData.append("markdown_options", request.markdownOptions);
  }

  // Optional: JSON schema or field list
  if (request.jsonOptions) {
    formData.append("json_options", request.jsonOptions);
  }

  // Optional: CSV table extraction
  if (request.csvOptions) {
    formData.append("csv_options", request.csvOptions);
  }

  // Optional: custom extraction instructions (max 8000 chars)
  if (request.customInstructions) {
    formData.append("custom_instructions", request.customInstructions);
  }

  // Optional: prompt mode (default is "append")
  if (request.promptMode) {
    formData.append("prompt_mode", request.promptMode);
  }

  // Optional: metadata like confidence_score, bounding_boxes
  if (request.includeMetadata) {
    formData.append("include_metadata", request.includeMetadata);
  }

  return formData;
}

/**
 * Sends a document to the SYNC extraction endpoint.
 * Returns immediately with extracted content.
 *
 * Endpoint: POST /api/v1/extract/sync
 * Limit: 5 pages max per request.
 *
 * @param request - The extraction parameters
 * @returns Completed extraction response with results
 */
export async function extractSync(
  request: ExtractRequest
): Promise<ExtractResponse> {
  const apiKey = getApiKey();
  const formData = buildFormData(request);

  const response = await fetch(`${API_BASE}/sync`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  // Handle API errors (400, 401, 422, 429)
  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage: string;
    try {
      const errorJson = JSON.parse(errorText);
      errorMessage = errorJson.detail || errorJson.message || errorText;
    } catch {
      errorMessage = errorText;
    }
    throw new Error(
      `Nanonets API error (${response.status}): ${errorMessage}`
    );
  }

  const data = (await response.json()) as ExtractResponse;
  return data;
}

/**
 * Extracts a bank statement PDF using markdown + financial-docs mode.
 * Handles PDFs of any size by splitting into chunks for the sync endpoint.
 *
 * Flow:
 * 1. Read page count with pdf-lib.
 * 2. If <=5 pages: one sync call.
 * 3. If >5 pages: split into 5-page chunks, process in parallel, merge.
 *
 * @param file - The PDF file as a Blob
 * @returns Combined markdown content from all chunks
 */
export async function extractBankStatement(
  file: Blob
): Promise<{ markdown: string; pagesProcessed: number; processingTime: number }> {
  // Convert Blob to Uint8Array for pdf-lib
  const arrayBuffer = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(arrayBuffer);

  // Check page count
  const pageCount = await getPageCount(pdfBytes);
  console.log(`[EXTRACT] PDF has ${pageCount} pages`);

  // Split if needed (returns [original] if <=5 pages)
  const chunks = await splitPdf(pdfBytes);
  console.log(`[EXTRACT] Processing ${chunks.length} chunk(s) via sync...`);

  // Process all chunks in parallel via sync endpoint
  const startTime = Date.now();
  const results = await Promise.all(
    chunks.map((chunk, index) => extractChunkSync(chunk, index, chunks.length))
  );

  const totalTime = (Date.now() - startTime) / 1000;

  // Merge all markdown content from all chunks
  const markdownParts: string[] = [];
  let totalPages = 0;
  let totalApiTime = 0;

  for (const result of results) {
    if (result.result?.markdown?.content) {
      const content = result.result.markdown.content;
      // Content can be string or object — ensure it's a string
      const markdownStr =
        typeof content === "string" ? content : JSON.stringify(content);
      markdownParts.push(markdownStr);
    }
    totalPages += result.pages_processed ?? 0;
    totalApiTime += result.processing_time ?? 0;
  }

  const combinedMarkdown = markdownParts.join("\n\n---\n\n");

  console.log(
    `[EXTRACT] Done. ${totalPages} pages in ${totalTime.toFixed(1)}s ` +
      `(API time: ${totalApiTime.toFixed(1)}s)`
  );

  return {
    markdown: combinedMarkdown,
    pagesProcessed: totalPages,
    processingTime: totalTime,
  };
}

/**
 * Extracts a single PDF chunk via the sync endpoint.
 * Uses markdown format with financial-docs optimization.
 *
 * @param chunkBytes - PDF bytes for this chunk
 * @param chunkIndex - Index of this chunk (for logging)
 * @param totalChunks - Total number of chunks (for logging)
 * @returns Extraction response with markdown content
 */
async function extractChunkSync(
  chunkBytes: Uint8Array,
  chunkIndex: number,
  totalChunks: number
): Promise<ExtractResponse> {
  const chunkLabel =
    totalChunks > 1 ? ` (chunk ${chunkIndex + 1}/${totalChunks})` : "";

  console.log(`[EXTRACT] Sending sync request${chunkLabel}...`);

  // Create a Blob from the chunk bytes.
  // Copy into a plain ArrayBuffer to satisfy the BlobPart type constraint.
  const buffer = new ArrayBuffer(chunkBytes.byteLength);
  new Uint8Array(buffer).set(chunkBytes);
  const blob = new Blob([buffer], { type: "application/pdf" });

  const response = await extractSync({
    file: blob,
    outputFormat: "markdown",
    // financial-docs: optimized for financial documents with
    // enhanced table and number formatting
    markdownOptions: "financial-docs",
    // Custom instructions tell the AI to normalize dates, headers,
    // and amounts so our parser gets clean, standardized data
    customInstructions: BANK_STATEMENT_INSTRUCTIONS,
  });

  console.log(
    `[EXTRACT] Sync response${chunkLabel}: ` +
      `${response.pages_processed} pages, ${response.processing_time}s`
  );

  return response;
}
