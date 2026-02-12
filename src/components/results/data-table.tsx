/**
 * Transaction data table with sorting, searching, and filtering.
 *
 * Features:
 * - Clickable column headers for sorting (asc → desc → none).
 * - Search bar to filter transactions by description.
 * - Filter buttons: All / Debits Only / Credits Only.
 * - Currency-formatted amounts using Intl.NumberFormat.
 * - Uses shadcn/ui Table component.
 */

"use client";

import { useState, useMemo } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils";
import { TableToolbar, type TransactionFilter } from "./table-toolbar";
import type { Transaction } from "@/types";

/** Which column can be sorted */
type SortColumn = "date" | "description" | "debit" | "credit" | "balance";

/** Sort direction: ascending, descending, or none */
type SortDirection = "asc" | "desc" | null;

interface DataTableProps {
  transactions: Transaction[];
  /** Currency code for formatting (e.g. "INR", "USD"). Defaults to "USD". */
  currency?: string | null;
}

export function DataTable({ transactions, currency }: DataTableProps) {
  // -- State for sorting --
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);

  // -- State for search and filter --
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<TransactionFilter>("all");

  /** Currency code to use for formatting amounts */
  const currencyCode = currency || "USD";

  // -------------------------------------------------------
  // Step 1: Filter transactions by search query and type
  // -------------------------------------------------------
  const filteredTransactions = useMemo(() => {
    let result = transactions;

    // Apply type filter (debits only / credits only)
    if (activeFilter === "debits") {
      result = result.filter((t) => t.debit !== null);
    } else if (activeFilter === "credits") {
      result = result.filter((t) => t.credit !== null);
    }

    // Apply search filter (matches description, case-insensitive)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter((t) =>
        t.description.toLowerCase().includes(query)
      );
    }

    return result;
  }, [transactions, activeFilter, searchQuery]);

  // -------------------------------------------------------
  // Step 2: Sort the filtered transactions
  // -------------------------------------------------------
  const sortedTransactions = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredTransactions;

    const sorted = [...filteredTransactions];

    sorted.sort((a, b) => {
      let comparison = 0;

      switch (sortColumn) {
        case "date":
          // String compare works because dates are YYYY-MM-DD
          comparison = (a.date || "").localeCompare(b.date || "");
          break;
        case "description":
          comparison = a.description.localeCompare(b.description);
          break;
        case "debit":
        case "credit":
        case "balance":
          // Numeric sort with nulls last
          const aVal = a[sortColumn];
          const bVal = b[sortColumn];
          if (aVal === null && bVal === null) comparison = 0;
          else if (aVal === null) comparison = 1; // nulls last
          else if (bVal === null) comparison = -1;
          else comparison = aVal - bVal;
          break;
      }

      return sortDirection === "desc" ? -comparison : comparison;
    });

    return sorted;
  }, [filteredTransactions, sortColumn, sortDirection]);

  /**
   * Handles clicking a column header.
   * Cycles through: none → asc → desc → none.
   */
  function handleSort(column: SortColumn) {
    if (sortColumn !== column) {
      // Clicked a new column — start ascending
      setSortColumn(column);
      setSortDirection("asc");
    } else if (sortDirection === "asc") {
      setSortDirection("desc");
    } else {
      // Was descending — clear sort
      setSortColumn(null);
      setSortDirection(null);
    }
  }

  /**
   * Renders the sort icon for a column header.
   * - Unsorted: shows a faint up-down arrow (hint that it's sortable).
   * - Ascending: solid up arrow.
   * - Descending: solid down arrow.
   */
  function sortIcon(column: SortColumn) {
    if (sortColumn !== column) {
      // Show a faint hint icon so users know they can sort
      return <ArrowUpDown className="inline h-3 w-3 ml-1 opacity-30" />;
    }
    if (sortDirection === "asc") return <ArrowUp className="inline h-3 w-3 ml-1" />;
    if (sortDirection === "desc") return <ArrowDown className="inline h-3 w-3 ml-1" />;
    return null;
  }

  // Empty state
  if (transactions.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center text-muted-foreground">
        No transactions found.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar: search + filter + count */}
      <TableToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        visibleCount={sortedTransactions.length}
        totalCount={transactions.length}
      />

      {/* Table — scrolls horizontally on small screens.
          min-w-[640px] ensures the table doesn't compress too much. */}
      <div className="rounded-lg border overflow-hidden">
        <div className="overflow-x-auto -mx-px">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-10 text-center">#</TableHead>
                <TableHead
                  className="w-24 cursor-pointer select-none hover:text-foreground"
                  onClick={() => handleSort("date")}
                >
                  Date{sortIcon("date")}
                </TableHead>
                <TableHead
                  className="cursor-pointer select-none hover:text-foreground"
                  onClick={() => handleSort("description")}
                >
                  Description{sortIcon("description")}
                </TableHead>
                <TableHead
                  className="w-28 text-right cursor-pointer select-none hover:text-foreground"
                  onClick={() => handleSort("debit")}
                >
                  Debit{sortIcon("debit")}
                </TableHead>
                <TableHead
                  className="w-28 text-right cursor-pointer select-none hover:text-foreground"
                  onClick={() => handleSort("credit")}
                >
                  Credit{sortIcon("credit")}
                </TableHead>
                <TableHead
                  className="w-32 text-right cursor-pointer select-none hover:text-foreground"
                  onClick={() => handleSort("balance")}
                >
                  Balance{sortIcon("balance")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedTransactions.map((transaction, index) => (
                <TableRow key={index} className="hover:bg-muted/30">
                  {/* Row number */}
                  <TableCell className="text-center text-muted-foreground text-xs">
                    {index + 1}
                  </TableCell>

                  {/* Date */}
                  <TableCell className="font-mono text-xs sm:text-sm whitespace-nowrap">
                    {transaction.date}
                  </TableCell>

                  {/* Description — truncate with max width */}
                  <TableCell className="max-w-[200px] sm:max-w-[300px] truncate text-xs sm:text-sm">
                    {transaction.description}
                  </TableCell>

                  {/* Debit (red) — formatted with currency */}
                  <TableCell
                    className={cn(
                      "text-right font-mono text-xs sm:text-sm whitespace-nowrap",
                      transaction.debit && "text-red-600"
                    )}
                  >
                    {formatCurrency(transaction.debit, currencyCode)}
                  </TableCell>

                  {/* Credit (green) — formatted with currency */}
                  <TableCell
                    className={cn(
                      "text-right font-mono text-xs sm:text-sm whitespace-nowrap",
                      transaction.credit && "text-green-600"
                    )}
                  >
                    {formatCurrency(transaction.credit, currencyCode)}
                  </TableCell>

                  {/* Balance — formatted with currency */}
                  <TableCell className="text-right font-mono text-xs sm:text-sm whitespace-nowrap">
                    {formatCurrency(transaction.balance, currencyCode)}
                  </TableCell>
                </TableRow>
              ))}

              {/* No results from search/filter */}
              {sortedTransactions.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No transactions match your search.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
