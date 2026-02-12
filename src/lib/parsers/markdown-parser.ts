/**
 * Parses markdown extraction output from Nanonets into StatementData.
 *
 * Nanonets with output_format=markdown + markdown_options=financial-docs
 * returns content with tables in TWO possible formats:
 *
 * 1. HTML tables (financial-docs mode typically uses this):
 *    <table><thead><tr><th>Date</th>...</tr></thead>
 *    <tbody><tr><td>01/01/2026</td>...</tr></tbody></table>
 *
 * 2. Markdown tables (standard markdown):
 *    | Date | Description | Debit | Credit | Balance |
 *    |------|-------------|-------|--------|---------|
 *    | 01/01/2026 | UPI/DR/123 | 500.00 | | 1000.00 |
 *
 * This parser:
 * 1. Tries HTML tables first (financial-docs format).
 * 2. Falls back to markdown tables (pipe-separated).
 * 3. Identifies the transaction table by header keywords.
 * 4. Parses each row into a Transaction object.
 * 5. Extracts metadata (bank name, account, period) from non-table text.
 */

import type { Transaction, StatementData } from "@/types";
import { normalizeAmount, normalizeDate } from "@/lib/parsers/normalizer";

// ============================================================
// Header keywords for identifying transaction table columns
// ============================================================

/** Keywords that indicate a "date" column */
const DATE_KEYWORDS = [
  "date", "txn date", "transaction date", "value date",
  "posting date", "trans date",
];

/** Keywords that indicate a "description" column */
const DESC_KEYWORDS = [
  "description", "narration", "particulars", "details",
  "transaction remarks", "remarks", "reference",
  "transaction reference", "transaction details",
];

/** Keywords that indicate a "debit/withdrawal" column */
const DEBIT_KEYWORDS = [
  "debit", "withdrawal", "dr", "withdrawals",
  "debit amount", "withdrawal amount",
];

/** Keywords that indicate a "credit/deposit" column */
const CREDIT_KEYWORDS = [
  "credit", "deposit", "cr", "deposits",
  "credit amount", "deposit amount",
];

/** Keywords that indicate a "balance" column */
const BALANCE_KEYWORDS = [
  "balance", "running balance", "closing balance",
  "available balance",
];

// ============================================================
// Main parsing function
// ============================================================

/**
 * Parses markdown content into structured StatementData.
 *
 * @param markdown - Raw markdown string from Nanonets extraction
 * @returns Parsed StatementData with transactions and metadata
 */
export function parseMarkdownResponse(markdown: string): StatementData {
  const warnings: string[] = [];

  if (!markdown || markdown.trim().length === 0) {
    warnings.push("Empty markdown content received");
    return emptyResult(warnings);
  }

  // Step 1: Try HTML tables first (financial-docs mode returns these).
  // IMPORTANT: We ACCUMULATE transactions from ALL transaction tables,
  // not just the biggest one. Multi-page PDFs are split into chunks,
  // and each chunk produces its own table with a subset of transactions.
  let allTransactions: Transaction[] = [];

  if (markdown.includes("<table")) {
    const htmlTables = findAllHtmlTables(markdown);
    console.log(`[MD-PARSER] Found ${htmlTables.length} HTML table(s)`);

    for (const table of htmlTables) {
      const transactions = parseGenericTable(table);
      if (transactions.length > 0) {
        console.log(`[MD-PARSER]   Table with ${table.headers.length} cols → ${transactions.length} transactions`);
        allTransactions.push(...transactions);
      }
    }
  }

  // Step 2: If no HTML tables found, try markdown tables (pipe-separated)
  if (allTransactions.length === 0) {
    const mdTables = findAllMarkdownTables(markdown);
    console.log(`[MD-PARSER] Found ${mdTables.length} markdown table(s)`);

    for (const table of mdTables) {
      const transactions = parseGenericTable(table);
      if (transactions.length > 0) {
        console.log(`[MD-PARSER]   Table with ${table.headers.length} cols → ${transactions.length} transactions`);
        allTransactions.push(...transactions);
      }
    }
  }

  if (allTransactions.length === 0) {
    warnings.push("No transaction tables found in extraction output");
  }

  console.log(`[MD-PARSER] Parsed ${allTransactions.length} total transactions`);

  // Step 3: Extract metadata from non-table text
  const metadata = extractMetadata(markdown);

  // Step 4: If no explicit period found, derive from transaction dates.
  // Use the first and last transaction dates as the period range.
  if (!metadata.statementPeriod && allTransactions.length > 0) {
    const firstDate = allTransactions[0].date;
    const lastDate = allTransactions[allTransactions.length - 1].date;
    if (firstDate && lastDate) {
      metadata.statementPeriod = `${firstDate} to ${lastDate}`;
    }
  }

  return {
    bankName: metadata.bankName,
    accountNumber: metadata.accountNumber,
    currency: metadata.currency,
    statementPeriod: metadata.statementPeriod,
    transactions: allTransactions,
    warnings,
    extractionMethod: "markdown",
  };
}

// ============================================================
// Unified table interface (used by both HTML and markdown parsers)
// ============================================================

/**
 * A parsed table with headers and rows of cells.
 * Both HTML and markdown tables get converted to this format.
 */
interface ParsedTable {
  /** Column headers */
  headers: string[];
  /** Data rows — each row is an array of cell strings */
  rows: string[][];
}

// ============================================================
// HTML table finding (financial-docs mode)
// ============================================================

/**
 * Finds all HTML tables in the markdown content.
 * Extracts <th> cells for headers and <td> cells for data rows.
 *
 * Expected format from financial-docs:
 * <table>
 *   <thead><tr><th>Date</th><th>Description</th>...</tr></thead>
 *   <tbody><tr><td>01/01</td><td>UPI...</td>...</tr></tbody>
 * </table>
 */
function findAllHtmlTables(markdown: string): ParsedTable[] {
  const tables: ParsedTable[] = [];

  // Find all <table>...</table> blocks (non-greedy)
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch;

  while ((tableMatch = tableRegex.exec(markdown)) !== null) {
    const tableHtml = tableMatch[1];

    // Extract headers from <th> tags
    const headers: string[] = [];
    const thRegex = /<th[^>]*>([\s\S]*?)<\/th>/gi;
    let thMatch;
    while ((thMatch = thRegex.exec(tableHtml)) !== null) {
      headers.push(stripHtmlTags(thMatch[1]).trim());
    }

    if (headers.length < 2) continue;

    // Extract data rows from <tr> tags in <tbody> (or all <tr> after headers)
    const rows: string[][] = [];

    // Find tbody content if it exists, otherwise use the whole table
    const tbodyMatch = tableHtml.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
    const bodyHtml = tbodyMatch ? tbodyMatch[1] : tableHtml;

    // Find all <tr> rows in the body
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trMatch;
    while ((trMatch = trRegex.exec(bodyHtml)) !== null) {
      const rowHtml = trMatch[1];

      // Only process rows with <td> (skip header rows with <th>)
      if (!rowHtml.includes("<td")) continue;

      const cells: string[] = [];
      const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      let tdMatch;
      while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
        cells.push(stripHtmlTags(tdMatch[1]).trim());
      }

      if (cells.length > 0) {
        rows.push(cells);
      }
    }

    if (rows.length > 0) {
      tables.push({ headers, rows });
    }
  }

  return tables;
}

/**
 * Strips HTML tags from a string, returning plain text.
 * e.g. "<b>Hello</b> <i>world</i>" → "Hello world"
 */
function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

// ============================================================
// Markdown table finding (pipe-separated)
// ============================================================

/**
 * Finds all markdown tables in the content.
 * A table starts with a header row, has a separator row (---|---),
 * and then data rows.
 */
function findAllMarkdownTables(markdown: string): ParsedTable[] {
  const lines = markdown.split("\n");
  const tables: ParsedTable[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    // Look for a line that has pipes (potential table header)
    if (line.includes("|") && !isSeparatorLine(line)) {
      // Check if the next line is a separator (---|---|---)
      const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : "";

      if (isSeparatorLine(nextLine)) {
        // Found a table! Parse header cells
        const headers = parsePipeCells(line);
        const rows: string[][] = [];

        // Skip header and separator lines, collect data rows
        let j = i + 2;
        while (j < lines.length) {
          const dataLine = lines[j].trim();
          // Stop at empty lines or non-table lines
          if (!dataLine.includes("|") || isSeparatorLine(dataLine)) {
            break;
          }
          rows.push(parsePipeCells(dataLine));
          j++;
        }

        if (headers.length >= 2 && rows.length > 0) {
          tables.push({ headers, rows });
        }

        // Move past this table
        i = j;
        continue;
      }
    }

    i++;
  }

  return tables;
}

/**
 * Checks if a line is a markdown table separator (| --- | --- |).
 * These lines contain mostly dashes, colons, pipes, and spaces.
 */
function isSeparatorLine(line: string): boolean {
  if (!line.includes("|")) return false;
  // Remove pipes and spaces, check if remaining chars are dashes/colons
  const stripped = line.replace(/[\|\s]/g, "");
  return stripped.length > 0 && /^[:\-]+$/.test(stripped);
}

/**
 * Parses cells from a markdown pipe-separated table line.
 * "| val1 | val2 | val3 |" → ["val1", "val2", "val3"]
 */
function parsePipeCells(line: string): string[] {
  return line
    .split("|")
    .map((cell) => cell.trim())
    .filter((_, index, arr) => {
      // Remove the empty strings at start and end from "| a | b |"
      if (index === 0 && arr[0] === "") return false;
      if (index === arr.length - 1 && arr[arr.length - 1] === "") return false;
      return true;
    });
}

// ============================================================
// Table → Transaction parsing (shared by both HTML and markdown)
// ============================================================

/**
 * Parses a table (from either HTML or markdown) into Transaction objects.
 * Returns empty array if the table doesn't look like a transaction table.
 *
 * After initial parsing, runs a safety-net merge step:
 * If a row has description text but NO amounts (debit, credit, balance all null),
 * it's a multi-line description fragment. We merge its description into the
 * next transaction that has amounts, then remove the fragment.
 */
function parseGenericTable(table: ParsedTable): Transaction[] {
  if (table.headers.length < 2) return [];

  // Map headers to field indices
  const headerLower = table.headers.map((h) => h.toLowerCase().trim());

  const dateIdx = findColumnIndex(headerLower, DATE_KEYWORDS);
  const descIdx = findColumnIndex(headerLower, DESC_KEYWORDS);
  const debitIdx = findColumnIndex(headerLower, DEBIT_KEYWORDS);
  const creditIdx = findColumnIndex(headerLower, CREDIT_KEYWORDS);
  const balanceIdx = findColumnIndex(headerLower, BALANCE_KEYWORDS);

  // Must have at least a date column to be a transaction table
  if (dateIdx === -1) return [];

  // Parse each data row into raw transactions
  const rawTransactions: Transaction[] = [];

  for (const cells of table.rows) {
    if (cells.length < 2) continue;

    // Extract values by column index
    const dateStr = safeGet(cells, dateIdx);
    const descStr = safeGet(cells, descIdx);

    // Skip rows without a date (summary rows, headers, etc.)
    if (!dateStr || dateStr.trim().length === 0) continue;

    // Skip known non-transaction rows
    const descLower = (descStr || "").toLowerCase();
    if (
      descLower.includes("opening balance") ||
      descLower.includes("closing balance") ||
      descLower.includes("total") ||
      descLower.includes("brought forward")
    ) {
      continue;
    }

    const debitStr = safeGet(cells, debitIdx);
    const creditStr = safeGet(cells, creditIdx);
    const balanceStr = safeGet(cells, balanceIdx);

    rawTransactions.push({
      date: normalizeDate(dateStr.trim()),
      description: (descStr || "").trim(),
      debit: normalizeAmount(debitStr),
      credit: normalizeAmount(creditStr),
      balance: normalizeAmount(balanceStr),
    });
  }

  // ---- Safety-net merge step ----
  // Some bank statements have multi-line descriptions that Nanonets may still
  // split into separate rows despite our custom_instructions. A fragment row
  // has description text but ALL amounts are null (no debit, credit, or balance).
  // We merge its description into the NEXT row that has amounts.
  return mergeDescriptionFragments(rawTransactions);
}

/**
 * Merges description-only rows (no amounts) into the next row that has amounts.
 *
 * Example: ICICI statements wrap descriptions across 2-3 lines:
 *   Row 1: date="2025-03-09", desc="UPI/paytm/YES BANK", debit=null, credit=null, balance=null
 *   Row 2: date="2025-03-09", desc="LIMITE/5434.../ICI.../", debit=70, credit=null, balance=13379.97
 *
 * After merge:
 *   Row 1: date="2025-03-09", desc="UPI/paytm/YES BANK LIMITE/5434.../ICI.../", debit=70, balance=13379.97
 */
function mergeDescriptionFragments(transactions: Transaction[]): Transaction[] {
  if (transactions.length === 0) return transactions;

  const merged: Transaction[] = [];
  // Buffer to accumulate description fragments until we hit a row with amounts
  let pendingDesc = "";

  for (const txn of transactions) {
    const hasAmounts = txn.debit !== null || txn.credit !== null || txn.balance !== null;

    if (!hasAmounts && txn.description) {
      // This row is a description fragment — buffer it
      // Add a space separator to avoid "YES BANKLIMITE" concatenation
      pendingDesc += (pendingDesc ? " " : "") + txn.description;
    } else {
      // This row has amounts — prepend any buffered description
      if (pendingDesc) {
        txn.description = pendingDesc + " " + txn.description;
        pendingDesc = "";
      }
      merged.push(txn);
    }
  }

  // Edge case: if the last rows were all fragments with no following transaction,
  // don't silently drop them — log a warning
  if (pendingDesc) {
    console.warn(`[MD-PARSER] Dropped trailing description fragment: "${pendingDesc.slice(0, 80)}..."`);
  }

  return merged;
}

/**
 * Finds the index of a column matching any keyword.
 * Uses both exact match and "includes" for flexibility.
 */
function findColumnIndex(headers: string[], keywords: string[]): number {
  // First pass: exact match
  for (const keyword of keywords) {
    const idx = headers.findIndex((h) => h === keyword);
    if (idx !== -1) return idx;
  }
  // Second pass: includes match
  for (const keyword of keywords) {
    const idx = headers.findIndex((h) => h.includes(keyword));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Safely gets a value from an array by index.
 * Returns empty string if index is -1 or out of bounds.
 */
function safeGet(arr: string[], idx: number): string {
  if (idx < 0 || idx >= arr.length) return "";
  return arr[idx];
}

// ============================================================
// Metadata extraction from non-table text
// ============================================================

interface StatementMetadata {
  bankName: string | null;
  accountNumber: string | null;
  currency: string | null;
  statementPeriod: string | null;
}

/**
 * Extracts metadata (bank name, account number, currency, period)
 * from the non-table text in the markdown.
 *
 * Looks for common patterns like:
 * - "State Bank of India" or "SBI" or "HDFC Bank"
 * - "Account Number: XXXXX"
 * - "Statement Period: 01 Jan 2026 to 31 Jan 2026"
 */
function extractMetadata(markdown: string): StatementMetadata {
  const metadata: StatementMetadata = {
    bankName: null,
    accountNumber: null,
    currency: null,
    statementPeriod: null,
  };

  // Look for account number patterns (common in Indian bank statements).
  // SBI uses "Customer XXXXXXXX1435", other banks use "Account No: XXXX".
  const accountPatterns = [
    /account\s*(?:no|number|#|:)\.?\s*[:\s]*([0-9X*]{4,})/i,
    /a\/c\s*(?:no|number|#|:)?\s*[:\s]*([0-9X*]{4,})/i,
    /acct?\s*(?:no|number|#|:)?\s*[:\s]*([0-9X*]{4,})/i,
    // SBI-style: "Customer XXXXXXXX1435"
    /customer\s+(?:id\s*:?\s*)?([0-9X*]{4,})/i,
    // Generic: any long masked number like XXXXXXXX1435
    /\b(X{4,}\d{2,})\b/,
  ];
  for (const pattern of accountPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      metadata.accountNumber = match[1].trim();
      break;
    }
  }

  // Look for bank name patterns
  const bankPatterns = [
    /(?:state bank of india|sbi)/i,
    /(?:hdfc bank)/i,
    /(?:icici bank)/i,
    /(?:axis bank)/i,
    /(?:kotak mahindra bank)/i,
    /(?:punjab national bank|pnb)/i,
    /(?:bank of baroda)/i,
    /(?:canara bank)/i,
    /(?:union bank of india)/i,
    /(?:yes bank)/i,
    /(?:idbi bank)/i,
    /(?:indusind bank)/i,
    /(?:federal bank)/i,
    /(?:bank of india)/i,
    /(?:indian overseas bank)/i,
    /(?:central bank of india)/i,
    /(?:chase|jp\s*morgan)/i,
    /(?:bank of america)/i,
    /(?:wells fargo)/i,
    /(?:citibank)/i,
    /(?:hsbc)/i,
    /(?:barclays)/i,
    /(?:standard chartered)/i,
  ];
  for (const pattern of bankPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      metadata.bankName = match[0].trim();
      break;
    }
  }

  // Look for currency — common patterns
  if (/\bINR\b|₹|Rs\.?/i.test(markdown)) {
    metadata.currency = "INR";
  } else if (/\bUSD\b|\$/i.test(markdown)) {
    metadata.currency = "USD";
  } else if (/\bGBP\b|£/i.test(markdown)) {
    metadata.currency = "GBP";
  } else if (/\bEUR\b|€/i.test(markdown)) {
    metadata.currency = "EUR";
  }

  // Look for statement period patterns
  const periodPatterns = [
    // "for the period January 16, 2026 - February 9, 2026"
    /(?:for the )?period\s+(.+?\d{4})\s*[-–]\s*(.+?\d{4})/i,
    /statement\s*(?:period|from|for)\s*[:\s]*(.+?)(?:\n|$)/i,
    /period\s*[:\s]*(.+?)(?:\n|$)/i,
    /from\s+(\d{1,2}[\s/.\-]\w+[\s/.\-]\d{2,4})\s+to\s+(\d{1,2}[\s/.\-]\w+[\s/.\-]\d{2,4})/i,
  ];
  for (const pattern of periodPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      if (match[2]) {
        // "from X to Y" pattern
        metadata.statementPeriod = `${match[1].trim()} to ${match[2].trim()}`;
      } else {
        metadata.statementPeriod = match[1].trim();
      }
      break;
    }
  }

  return metadata;
}

// ============================================================
// Helper
// ============================================================

/**
 * Creates an empty StatementData result.
 */
function emptyResult(warnings: string[]): StatementData {
  return {
    bankName: null,
    accountNumber: null,
    currency: null,
    statementPeriod: null,
    transactions: [],
    warnings,
    extractionMethod: "markdown",
  };
}
