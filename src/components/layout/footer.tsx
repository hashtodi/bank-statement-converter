/**
 * App footer component.
 * Shows brand, author credit, and links.
 * Displayed on all pages.
 */

import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t bg-muted/40">
      <div className="container mx-auto flex flex-col items-center gap-3 px-4 py-6 sm:py-8 md:flex-row md:justify-between">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>StatementFlow</span>
        </Link>

        {/* Made with love */}
        <p className="text-sm text-muted-foreground">
          Made with ❤️ by{" "}
          <a
            href="https://x.com/hashtodi"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-2 hover:text-foreground transition-colors"
          >
            Harsh Todi
          </a>
        </p>
      </div>
    </footer>
  );
}
