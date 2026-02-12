/**
 * Toolbar for the transaction data table.
 * Provides search input, filter buttons, and a transaction count label.
 *
 * - Search: filters by description text (case-insensitive).
 * - Filter: All / Debits Only / Credits Only.
 * - Count: "Showing X of Y transactions".
 */

"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Which transaction type to show */
export type TransactionFilter = "all" | "debits" | "credits";

interface TableToolbarProps {
  /** Current search query */
  searchQuery: string;
  /** Called when user types in the search box */
  onSearchChange: (query: string) => void;
  /** Current active filter */
  activeFilter: TransactionFilter;
  /** Called when user clicks a filter button */
  onFilterChange: (filter: TransactionFilter) => void;
  /** Number of transactions currently displayed */
  visibleCount: number;
  /** Total number of transactions (before filtering) */
  totalCount: number;
}

export function TableToolbar({
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  visibleCount,
  totalCount,
}: TableToolbarProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      {/* Search input — full width on mobile, constrained on desktop */}
      <div className="relative sm:max-w-sm sm:flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search transactions..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className={cn(
            "h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm",
            "placeholder:text-muted-foreground",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
          )}
        />
      </div>

      {/* Filter buttons + count — row on all screens */}
      <div className="flex items-center justify-between sm:justify-end gap-2">
        {/* Filter buttons */}
        <div className="flex items-center gap-1">
          <FilterButton
            label="All"
            active={activeFilter === "all"}
            onClick={() => onFilterChange("all")}
          />
          <FilterButton
            label="Debits"
            active={activeFilter === "debits"}
            onClick={() => onFilterChange("debits")}
          />
          <FilterButton
            label="Credits"
            active={activeFilter === "credits"}
            onClick={() => onFilterChange("credits")}
          />
        </div>

        {/* Transaction count */}
        <span className="text-[10px] sm:text-xs text-muted-foreground whitespace-nowrap ml-1 sm:ml-2">
          {visibleCount === totalCount
            ? `${totalCount} txns`
            : `${visibleCount} of ${totalCount}`}
        </span>
      </div>
    </div>
  );
}

/** Small filter toggle button */
function FilterButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={active ? "default" : "outline"}
      size="xs"
      onClick={onClick}
      className="text-xs"
    >
      {label}
    </Button>
  );
}
