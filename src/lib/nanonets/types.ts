/**
 * Types for the Nanonets DocStrange API (v1).
 * Based on official docs: https://docstrange.nanonets.com/docs
 * OpenAPI spec: https://docstrange.nanonets.com/openapi.json
 */

/** Supported output formats from Nanonets API */
export type OutputFormat = "json" | "markdown" | "html" | "csv";

/**
 * Request parameters for the extraction endpoint.
 * One of file, fileUrl, or fileBase64 is required.
 * Works with both sync and async endpoints.
 */
export interface ExtractRequest {
  /** Binary file to extract */
  file?: File | Blob;
  /** URL of the file to extract */
  fileUrl?: string;
  /** Base64 encoded file content */
  fileBase64?: string;
  /**
   * Output format(s). Comma-separate for multiple.
   * e.g. "json" or "markdown,json" for dual format in one call.
   */
  outputFormat: string;
  /** Markdown-specific options. Use "financial-docs" for bank statements */
  markdownOptions?: string;
  /** JSON-specific options (schema, specified fields, etc.) */
  jsonOptions?: string;
  /** CSV-specific options. Use "table" for table extraction */
  csvOptions?: string;
  /** Extra custom instructions for extraction (max 8000 chars) */
  customInstructions?: string;
  /** How to apply custom instructions: "append" (default) or "replace" */
  promptMode?: "append" | "replace";
  /** Metadata to include: "confidence_score", "bounding_boxes", etc. */
  includeMetadata?: string;
}

/**
 * Each format result has content + optional metadata.
 * Content can be a string (markdown, html, csv) or object (json).
 * Based on the ExtractionFormatResult schema in the OpenAPI spec.
 */
export interface FormatResult {
  content: string | Record<string, unknown>;
  metadata?: {
    confidence_score?: Record<string, number>;
    bounding_boxes?: Record<string, unknown>;
  };
}

/**
 * The result object returned by Nanonets.
 * Only requested formats are populated.
 * e.g. if output_format="json,csv", both result.json and result.csv exist.
 */
export interface ExtractionResult {
  json?: FormatResult;
  csv?: FormatResult;
  markdown?: FormatResult;
  html?: FormatResult;
}

/** Possible statuses for an extraction job */
export type ExtractionStatus = "completed" | "processing" | "failed";

/**
 * Response from Nanonets extraction API.
 * This shape is shared across sync, async, and results endpoints.
 *
 * - Sync (200): status="completed", result has data
 * - Async submit (202): status="processing", result=null
 * - Async poll: status="processing"|"completed"|"failed"
 */
export interface ExtractResponse {
  success: boolean;
  message: string;
  record_id: string;
  status: ExtractionStatus;
  /** Extraction results by format. Null while still processing. */
  result: ExtractionResult | null;
  processing_time?: number;
  filename?: string;
  output_format?: string;
  file_size?: number;
  pages_processed?: number;
  created_at?: string;
}

/**
 * Error response from Nanonets API.
 */
export interface ExtractError {
  detail: string;
}
