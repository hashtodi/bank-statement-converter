/**
 * Duplicate transaction detection.
 *
 * When large PDFs are split into 5-page chunks for the sync API,
 * transactions at page boundaries can appear in both chunks.
 * This module detects and removes those duplicates.
 *
 * Strategy: only remove ADJACENT duplicates.
 * - Chunk-boundary duplicates are always next to each other after merging.
 * - Non-adjacent duplicates are left alone (could be legitimate repeat transactions).
 */

import type { Transaction } from "@/types";

/**
 * Creates a unique key for a transaction by combining all its fields.
 * Two transactions with the same key are considered duplicates.
 */
function transactionKey(t: Transaction): string {
  return [
    t.date,
    t.description.trim(),
    t.debit ?? "",
    t.credit ?? "",
    t.balance ?? "",
  ].join("|");
}

/**
 * Removes adjacent duplicate transactions from the list.
 *
 * Only removes duplicates that are next to each other, because:
 * - PDF chunk boundaries produce adjacent duplicates.
 * - Legitimate repeat transactions (e.g., same daily charge) are usually
 *   separated by other transactions and should NOT be removed.
 *
 * @param transactions - Array of parsed transactions (in order)
 * @returns Object with deduplicated list and count of removed duplicates
 */
export function deduplicateTransactions(transactions: Transaction[]): {
  transactions: Transaction[];
  duplicatesRemoved: number;
} {
  if (transactions.length <= 1) {
    return { transactions, duplicatesRemoved: 0 };
  }

  const result: Transaction[] = [transactions[0]];
  let duplicatesRemoved = 0;

  for (let i = 1; i < transactions.length; i++) {
    const currentKey = transactionKey(transactions[i]);
    const previousKey = transactionKey(transactions[i - 1]);

    if (currentKey === previousKey) {
      // Adjacent duplicate found — skip this one
      duplicatesRemoved++;
    } else {
      result.push(transactions[i]);
    }
  }

  return { transactions: result, duplicatesRemoved };
}
