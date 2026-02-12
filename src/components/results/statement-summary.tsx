/**
 * Statement summary card.
 * Shows metadata (bank, account, period) and totals.
 * Displayed at the top of the results page.
 */

"use client";

import {
  Building2,
  CreditCard,
  Calendar,
  TrendingDown,
  TrendingUp,
  Hash,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import type { StatementData } from "@/types";

interface StatementSummaryProps {
  data: StatementData;
}

export function StatementSummary({ data }: StatementSummaryProps) {
  // Calculate totals from transactions
  const totalDebit = data.transactions.reduce(
    (sum, t) => sum + (t.debit || 0),
    0
  );
  const totalCredit = data.transactions.reduce(
    (sum, t) => sum + (t.credit || 0),
    0
  );
  const transactionCount = data.transactions.length;

  // Currency code for formatting (defaults to USD if not detected)
  const currencyCode = data.currency || "USD";

  // Net flow = credits - debits
  const netFlow = totalCredit - totalDebit;

  return (
    <div className="space-y-4">
      {/* Metadata row: 2 cols on mobile, 4 on tablet+ */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {/* Bank name */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Bank
              </p>
              <p className="text-xs sm:text-sm font-medium truncate">
                {data.bankName || "Unknown"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Account number */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Account
              </p>
              <p className="text-xs sm:text-sm font-medium truncate font-mono">
                {data.accountNumber || "N/A"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Statement period */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Period
              </p>
              <p className="text-xs sm:text-sm font-medium truncate">
                {data.statementPeriod || "N/A"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Transaction count */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <Hash className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Transactions
              </p>
              <p className="text-xs sm:text-sm font-medium">{transactionCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Totals row: 2 cols, always side-by-side */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {/* Total debits */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <TrendingDown className="h-4 w-4 sm:h-5 sm:w-5 text-red-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Total Debits
              </p>
              <p className="text-xs sm:text-sm font-semibold text-red-600 truncate">
                {formatCurrency(totalDebit, currencyCode)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Total credits */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
            <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-green-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Total Credits
              </p>
              <p className="text-xs sm:text-sm font-semibold text-green-600 truncate">
                {formatCurrency(totalCredit, currencyCode)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Badges row: extraction info + warnings */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="text-xs">
          {data.extractionMethod.toUpperCase()}
        </Badge>
        {data.currency && (
          <Badge variant="outline" className="text-xs">{data.currency}</Badge>
        )}
        {/* Net flow badge */}
        <Badge
          variant="outline"
          className={`text-xs ${netFlow >= 0 ? "text-green-600 border-green-200" : "text-red-600 border-red-200"}`}
        >
          Net: {netFlow >= 0 ? "+" : ""}{formatCurrency(netFlow, currencyCode)}
        </Badge>

        {/* Warnings (if any) */}
        {data.warnings.map((warning, i) => (
          <Badge key={i} variant="destructive" className="text-xs gap-1">
            <AlertTriangle className="h-3 w-3" />
            {warning}
          </Badge>
        ))}
      </div>
    </div>
  );
}
