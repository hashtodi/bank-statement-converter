/**
 * App header component.
 * Shows logo/brand name and navigation.
 * Displayed on all pages.
 */

import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";

export function Header() {
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo and brand name */}
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <FileSpreadsheet className="h-6 w-6 text-primary" />
          <span className="text-lg">StatementFlow</span>
        </Link>

        {/* Navigation links - can be expanded later */}
        <nav className="flex items-center gap-4">
          <Link
            href="/upload"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Convert
          </Link>
        </nav>
      </div>
    </header>
  );
}
