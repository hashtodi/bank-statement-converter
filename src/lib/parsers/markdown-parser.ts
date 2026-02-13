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

/** Keywords that indicate a single "amount" column (used with a type column) */
const AMOUNT_KEYWORDS = [
  "amount", "transaction amount",
];

/** Keywords that indicate a "type" column (DR/CR indicator) */
const TYPE_KEYWORDS = [
  "type", "transaction type", "dr/cr", "cr/dr",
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

  console.log(`[MD-PARSER] Raw rows from all tables: ${allTransactions.length}`);

  // ---- Post-processing step 1: Merge description fragments ----
  // Run AFTER all tables are combined so that fragments at page/table
  // boundaries (last row of table N, first row of table N+1) get merged.
  // A fragment row has description text but ALL amounts are null.
  allTransactions = mergeDescriptionFragments(allTransactions);

  // ---- Post-processing step 2: Fix missing spaces ----
  // Nanonets sometimes concatenates multi-line text without spaces
  // (e.g. "YES BANKLIMITE" instead of "YES BANK LIMITE").
  // Insert spaces before known words that are stuck to preceding text.
  allTransactions = allTransactions.map((txn) => ({
    ...txn,
    description: fixMissingSpaces(txn.description),
  }));

  console.log(`[MD-PARSER] After post-processing: ${allTransactions.length} transactions`);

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
 * NOTE: Returns RAW transactions without merging description fragments.
 * Fragment merging is done AFTER all tables are combined in parseMarkdownResponse,
 * so that fragments at page/table boundaries get merged correctly.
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

  // Detect single Amount + Type column pattern.
  // Some banks (e.g. older ICICI statements) use one "Amount" column
  // with a separate "Type" column containing "DR" or "CR".
  const amountIdx = findColumnIndex(headerLower, AMOUNT_KEYWORDS);
  const typeIdx = findColumnIndex(headerLower, TYPE_KEYWORDS);
  const useSingleAmountMode = amountIdx !== -1 && debitIdx === -1 && creditIdx === -1;

  if (useSingleAmountMode) {
    console.log(`[MD-PARSER]   Using single Amount+Type mode (amountIdx=${amountIdx}, typeIdx=${typeIdx})`);
  }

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

    let debit: number | null = null;
    let credit: number | null = null;

    if (useSingleAmountMode) {
      // Single Amount + Type pattern: read the amount, then check the
      // Type column to determine if it's a debit or credit.
      const amount = normalizeAmount(safeGet(cells, amountIdx));
      const typeStr = safeGet(cells, typeIdx).trim().toUpperCase();

      // "DR" = debit (withdrawal), "CR" = credit (deposit)
      if (typeStr.includes("CR")) {
        credit = amount;
      } else {
        // Default to debit if type is "DR" or unclear
        debit = amount;
      }
    } else {
      // Standard Debit/Credit columns
      debit = normalizeAmount(safeGet(cells, debitIdx));
      credit = normalizeAmount(safeGet(cells, creditIdx));
    }

    const balanceStr = safeGet(cells, balanceIdx);

    rawTransactions.push({
      date: normalizeDate(dateStr.trim()),
      description: (descStr || "").trim(),
      debit,
      credit,
      balance: normalizeAmount(balanceStr),
    });
  }

  // Return raw transactions — fragment merging happens later in
  // parseMarkdownResponse after all tables are combined.
  return rawTransactions;
}

/**
 * Known prefixes that indicate the START of a new transaction.
 * If a fragment's description begins with one of these, it is the
 * first line of a new transaction (buffer for next amounts row).
 * Otherwise it's a trailing continuation (append to previous row).
 */
const TRANSACTION_PREFIXES = [
  "UPI/", "NEFT", "RTGS", "IMPS", "VSI/", "VIN/",
  "VISA", "NET BANKING", "ATM", "POS", "ECS",
];

/**
 * Checks if a description looks like the START of a new transaction.
 * e.g. "UPI/paytmqr28100505/UPI/YES BANK" starts with "UPI/" → true.
 *      "LIMITE/543439846029/..." does not match any prefix → false.
 */
function isTransactionStart(description: string): boolean {
  const upper = description.toUpperCase();
  return TRANSACTION_PREFIXES.some((prefix) => upper.startsWith(prefix));
}

/**
 * Smart hybrid merge for description fragments (rows with no amounts).
 *
 * Nanonets splits multi-line descriptions into separate table rows.
 * On page 1, a single ICICI transaction looks like this:
 *
 *   Row A: desc="UPI/paytm/YES BANK"          (no amounts — START fragment)
 *   Row B: desc="LIMITE/543439.."  debit=70    (HAS amounts — middle)
 *   Row C: desc="5ee8223ab/"                   (no amounts — TRAILING fragment)
 *
 * The correct merge combines all three into one transaction.
 *
 * Strategy for each fragment (no amounts):
 *   1. If description starts with a known transaction prefix (UPI/, NEFT, etc.)
 *      → It's the START of a new transaction → buffer for the next amounts row.
 *   2. If description does NOT start with a known prefix
 *      → It's a trailing continuation → extend buffer (if one exists)
 *        or append to the previous completed row.
 *
 * When a row WITH amounts arrives:
 *   → Prepend the buffer to its description, then push to the result.
 */
function mergeDescriptionFragments(transactions: Transaction[]): Transaction[] {
  if (transactions.length === 0) return transactions;

  const merged: Transaction[] = [];
  // Buffer accumulates fragments for the NEXT row with amounts.
  // Fragments that start with a transaction prefix begin the buffer;
  // continuation fragments extend it.
  let buffer = "";

  for (const txn of transactions) {
    const hasAmounts = txn.debit !== null || txn.credit !== null || txn.balance !== null;

    if (!hasAmounts && txn.description) {
      // ---- Fragment row (no amounts) ----
      if (isTransactionStart(txn.description)) {
        // This fragment starts a NEW transaction (e.g. "UPI/paytm/YES BANK").
        // If there's already a buffer, it was trailing text from the previous
        // transaction — flush it to the last merged row before starting fresh.
        if (buffer && merged.length > 0) {
          merged[merged.length - 1].description += " " + buffer;
        }
        buffer = txn.description;
      } else {
        // This fragment is a continuation (e.g. "5ee8223ab/" or "/543403735963/...").
        if (buffer) {
          // Extend the current buffer (same transaction, next line).
          buffer += " " + txn.description;
        } else if (merged.length > 0) {
          // No buffer — append to the last completed transaction
          // (trailing continuation of a row that already has amounts).
          merged[merged.length - 1].description += " " + txn.description;
        } else {
          // No buffer and no previous row — start a new buffer.
          buffer = txn.description;
        }
      }
    } else {
      // ---- Row with amounts ----
      // Prepend any buffered description to this row.
      if (buffer) {
        txn.description = buffer + " " + txn.description;
        buffer = "";
      }
      merged.push(txn);
    }
  }

  // Flush any remaining buffer to the last merged row.
  if (buffer && merged.length > 0) {
    merged[merged.length - 1].description += " " + buffer;
  } else if (buffer) {
    console.warn(`[MD-PARSER] Dropped orphan fragment: "${buffer.slice(0, 80)}..."`);
  }

  return merged;
}

// ============================================================
// Description post-processing: fix missing spaces
// ============================================================

/**
 * Words that commonly start a new line in bank transaction descriptions.
 * When Nanonets merges multi-line text, it sometimes glues these directly
 * to the preceding text without a space.
 *
 * Examples of bad concatenation this fixes:
 *   "YES BANKLIMITE"   → "YES BANK LIMITE"
 *   "AXISBANK/5072"    → "AXIS BANK/5072"
 *   "HDFC BANKLTD"     → "HDFC BANK LTD"
 *   "INDUSINDBANKL"    → "INDUSIND BANKL"
 *   "...TCS Rs0.00NEFT" → "...TCS Rs0.00 NEFT"
 */
const SPACE_BEFORE_WORDS = [
  "BANK",     // Very common: "AXISBANK", "INDUSINDBANK"
  "LIMITE",   // ICICI: "BANKLIMITE" (= "BANK LIMITE")
  "LIMITED",  // "BANKLIMITED"
  "LTD",      // "BANKLTD"
  "PRIVATE",  // "BANKPRIVATE"
  "NEFT",     // "...0.00NEFT-SCBL"
  "RTGS",     // "...0.00RTGS-..."
  "IMPS",     // "...0.00IMPS-..."
  "UPI",      // "...0.00UPI/..."
  "BRANCH",   // "...BANKBRANCH"
];

/**
 * Inserts missing spaces in descriptions that were concatenated
 * without spaces by Nanonets during multi-line text merging.
 *
 * Strategy: For each known word, if it appears directly after a
 * letter (no space between), insert a space.
 * e.g. "AXISBANK" → regex finds "S" immediately before "BANK" → "AXIS BANK"
 *
 * NOTE: No word boundary (\b) after the word because continuation text
 * often starts immediately (e.g. "INDUSINDBANKL" where L is from the
 * next line, not part of the word BANK). The leading letter check
 * ([A-Za-z]) already prevents false matches at word boundaries.
 */
function fixMissingSpaces(description: string): string {
  let fixed = description;

  for (const word of SPACE_BEFORE_WORDS) {
    // Match a letter directly before the known word (no space between).
    // No trailing \b — allows matching "BANKL" (L is from next line).
    const regex = new RegExp(`([A-Za-z])(${word})`, "g");
    fixed = fixed.replace(regex, "$1 $2");
  }

  return fixed;
}

/**
 * Finds the index of a column matching any keyword.
 *
 * Three-pass matching strategy:
 *   1. Exact match (header === keyword)
 *   2. Word-boundary match (keyword appears as a whole word in the header)
 *   3. Includes match (keyword appears anywhere) — ONLY for keywords >= 4 chars.
 *      Short keywords like "cr" and "dr" are excluded from includes-matching
 *      because they cause false positives (e.g. "description" contains "cr").
 */
function findColumnIndex(headers: string[], keywords: string[]): number {
  // Pass 1: exact match (most reliable)
  for (const keyword of keywords) {
    const idx = headers.findIndex((h) => h === keyword);
    if (idx !== -1) return idx;
  }
  // Pass 2: word-boundary match (keyword as a whole word)
  // e.g. "debit amount" matches "debit" but "description" does NOT match "cr"
  for (const keyword of keywords) {
    const wordRegex = new RegExp(`\\b${keyword}\\b`, "i");
    const idx = headers.findIndex((h) => wordRegex.test(h));
    if (idx !== -1) return idx;
  }
  // Pass 3: includes match — only for keywords 4+ chars long.
  // Short keywords (cr, dr) are too ambiguous for substring matching.
  for (const keyword of keywords) {
    if (keyword.length < 4) continue;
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
