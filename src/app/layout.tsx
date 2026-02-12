import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

/* Load Geist Sans font for body text */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

/* Load Geist Mono font for code/monospace text */
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/* SEO metadata for the app.
 * Keywords targeted: "bank statement converter", "PDF to CSV",
 * "PDF to Excel", "convert bank statement online" */
export const metadata: Metadata = {
  title: "StatementFlow — Convert Bank Statement PDF to CSV & Excel Online",
  description:
    "Free online bank statement converter. Upload any PDF bank statement and get clean CSV or Excel data in seconds. AI-powered extraction that works with thousands of banks worldwide. No signup required.",
  authors: [{ name: "Harsh Todi", url: "https://x.com/hashtodi" }],
  keywords: [
    "bank statement converter",
    "PDF to CSV",
    "PDF to Excel",
    "convert bank statement",
    "bank statement to spreadsheet",
    "PDF bank statement extractor",
  ],
};

/**
 * Root layout wraps all pages.
 * Applies Geist fonts and base styling.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
