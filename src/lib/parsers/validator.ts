/**
 * Balance validation for extracted transactions.
 *
 * Verifies that the running balance is mathematically consistent:
 *   balance[n] = balance[n-1] - debit[n] + credit[n]
 *
 * If a mismatch is found, it means either:
 * - A transaction was missed or duplicated during extraction.
 * - An amount was parsed incorrectly.
 * - Two transactions were merged into one row by the AI.
 * - The bank uses a different balance calculation (rare).
 *
 * Mismatches are returned as warning strings, NOT errors.
 * The data is still usable — the warnings just flag potential issues.
 */

import type { Transaction } from "@/types";

/**
 * Small tolerance for floating-point comparison.
 * Bank statements use 2 decimal places, so 0.02 covers rounding edge cases.
 */
const TOLERANCE = 0.02;

/**
 * Validates that consecutive transaction balances are consistent.
 *
 * For each pair of consecutive transactions where both have a balance,
 * checks: balance[n] ≈ balance[n-1] - debit[n] + credit[n]
 *
 * When a mismatch is found, provides a helpful hint about the likely cause
 * (missing transaction worth X amount between rows Y and Z).
 *
 * @param transactions - Array of transactions in chronological order
 * @returns Array of warning strings (empty if all balances are consistent)
 */
export function validateBalances(transactions: Transaction[]): string[] {
  const warnings: string[] = [];

  if (transactions.length < 2) return warnings;

  // Track total mismatches to avoid flooding warnings
  let mismatchCount = 0;
  const MAX_WARNINGS = 5;

  for (let i = 1; i < transactions.length; i++) {
    const prev = transactions[i - 1];
    const curr = transactions[i];

    // Can only validate if both rows have a balance
    if (prev.balance === null || curr.balance === null) continue;

    // Need debit/credit for this row to compute expected balance
    const debit = curr.debit ?? 0;
    const credit = curr.credit ?? 0;

    // Expected: previous balance minus debit plus credit
    const expected = prev.balance - debit + credit;
    const actual = curr.balance;
    const diff = Math.abs(expected - actual);

    if (diff > TOLERANCE) {
      mismatchCount++;

      // Only add detailed warnings for first few mismatches
      if (mismatchCount <= MAX_WARNINGS) {
        // Calculate the gap — this hints at a missing transaction amount
        const gap = actual - expected;
        const gapAbs = Math.abs(gap);

        // Build a helpful message explaining what likely happened
        let hint = "";
        if (gap < 0) {
          // Balance is lower than expected → missing debit
          hint = `Possible missing debit of ${gapAbs.toFixed(2)}`;
        } else {
          // Balance is higher than expected → missing credit
          hint = `Possible missing credit of ${gapAbs.toFixed(2)}`;
        }

        warnings.push(
          `Balance mismatch between rows ${i} and ${i + 1}: ` +
            `expected ${expected.toFixed(2)}, got ${actual.toFixed(2)}. ` +
            hint
        );
      }
    }
  }

  // If there were more mismatches than we showed, add a summary
  if (mismatchCount > MAX_WARNINGS) {
    warnings.push(
      `${mismatchCount} total balance mismatches found (showing first ${MAX_WARNINGS})`
    );
  }

  return warnings;
}
