/**
 * Landing page — the main marketing/entry page.
 *
 * Sections:
 * 1. Hero — headline, subtext, CTA
 * 2. Supported banks — trust signals
 * 3. How it works — 3-step process
 * 4. Features — 4 benefit cards
 * 5. Final CTA
 *
 * Copy is written for SEO: targets keywords like
 * "bank statement converter", "PDF to CSV", "PDF to Excel",
 * "convert bank statement online".
 */

import Link from "next/link";
import {
  FileText,
  Zap,
  Shield,
  Globe,
  ArrowRight,
  Upload,
  Brain,
  Download,
  CheckCircle2,
  Clock,
  Lock,
  BarChart3,
  Search,
  ArrowUpDown,
  Filter,
  FileSpreadsheet,
  Eye,
  BadgeCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* ===== HERO ===== */}
        <section className="relative overflow-hidden border-b bg-gradient-to-b from-background to-muted/30">
          <div className="container mx-auto px-4 py-16 sm:py-20 md:py-28 lg:py-32">
            <div className="mx-auto max-w-3xl text-center">
              {/* Badge */}
              <div className="mb-5 sm:mb-6 inline-flex items-center rounded-full border bg-background px-3 py-1 sm:px-4 sm:py-1.5 text-xs sm:text-sm text-muted-foreground">
                <Zap className="mr-1.5 h-3 w-3 sm:mr-2 sm:h-3.5 sm:w-3.5 text-primary" />
                AI-powered &middot; No signup required
              </div>

              {/* Headline — targets "bank statement to CSV/Excel" */}
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
                Convert PDF Bank Statements{" "}
                <span className="text-primary">to CSV & Excel</span>{" "}
                in Seconds
              </h1>

              {/* Subtext — SEO long-tail: "convert bank statement online free" */}
              <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:mt-6 sm:text-lg md:text-xl">
                Upload any bank statement PDF and get clean, structured
                transaction data instantly. Works with thousands of banks
                worldwide — any format, any country.
              </p>

              {/* CTA */}
              <div className="mt-6 flex flex-col items-center gap-3 sm:mt-8 sm:flex-row sm:justify-center sm:gap-4">
                <Link href="/upload" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full gap-2 px-8 text-base sm:w-auto">
                    Convert Your Statement
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Free &middot; No signup &middot; Instant results
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ===== TRUST BAR — supported formats ===== */}
        <section className="border-b bg-muted/20 py-6 sm:py-8">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:gap-x-10 text-xs sm:text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                PDF to CSV
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                PDF to Excel
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                Any bank format
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                Multi-page support
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                Up to 200 pages
              </span>
            </div>
          </div>
        </section>

        {/* ===== HOW IT WORKS ===== */}
        <section className="border-b py-14 sm:py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                How It Works
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:mt-3 sm:text-base">
                Three steps to convert your bank statement to a spreadsheet
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-4xl gap-8 sm:mt-12 md:grid-cols-3 md:gap-6">
              {/* Step 1 */}
              <StepCard
                number={1}
                icon={Upload}
                title="Upload Your PDF"
                description="Drag & drop or browse to upload your bank statement. Supports any PDF up to 200 pages."
              />
              {/* Step 2 */}
              <StepCard
                number={2}
                icon={Brain}
                title="AI Extracts Data"
                description="Our AI reads every transaction — dates, descriptions, debits, credits, and balances."
              />
              {/* Step 3 */}
              <StepCard
                number={3}
                icon={Download}
                title="Download & Use"
                description="Get your clean data as CSV or Excel. Search, filter, and sort right in the browser."
              />
            </div>
          </div>
        </section>

        {/* ===== FEATURES ===== */}
        <section className="border-b py-14 sm:py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Why StatementFlow?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:mt-3 sm:text-base">
                The fastest way to convert bank statements online
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:mt-12 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
              <FeatureCard
                icon={FileText}
                title="99% Accurate"
                description="AI-powered extraction handles complex layouts, multi-line descriptions, and merged columns."
              />
              <FeatureCard
                icon={Clock}
                title="Under 15 Seconds"
                description="Most statements convert in 5-10 seconds. No queues, no waiting — instant results."
              />
              <FeatureCard
                icon={Lock}
                title="Private & Secure"
                description="Your files are processed in memory and never stored. Zero data retention."
              />
              <FeatureCard
                icon={Globe}
                title="Works Worldwide"
                description="Supports banks across the globe — any bank, any country, any statement format."
              />
            </div>

            {/* Extra trust points */}
            <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-muted-foreground sm:mt-10">
              <span className="flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5" />
                Balance validation
              </span>
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" />
                Duplicate detection
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" />
                Parallel processing
              </span>
            </div>
          </div>
        </section>

        {/* ===== INTERACTIVE FEATURES ===== */}
        <section className="border-b py-14 sm:py-16 md:py-24 bg-muted/20">
          <div className="container mx-auto px-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                More Than Just a Converter
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground sm:mt-3 sm:text-base">
                Explore your transactions right in the browser before downloading
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              <InteractiveFeature
                icon={Search}
                title="Search Transactions"
                description="Instantly find any transaction by description or keyword."
              />
              <InteractiveFeature
                icon={ArrowUpDown}
                title="Sort by Any Column"
                description="Click any column header to sort by date, amount, or description."
              />
              <InteractiveFeature
                icon={Filter}
                title="Filter Debits & Credits"
                description="Quickly toggle between all transactions, debits only, or credits only."
              />
              <InteractiveFeature
                icon={Eye}
                title="Statement Summary"
                description="See totals, net flow, bank info, and account details at a glance."
              />
              <InteractiveFeature
                icon={BadgeCheck}
                title="Balance Validation"
                description="Automatic checks to verify your running balance is consistent."
              />
              <InteractiveFeature
                icon={FileSpreadsheet}
                title="CSV & Excel Export"
                description="Download your clean data in the format you need — one click."
              />
            </div>
          </div>
        </section>

        {/* ===== FINAL CTA ===== */}
        <section className="py-14 sm:py-16 md:py-24">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Stop Typing Transactions Manually
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground sm:mt-3 sm:text-base">
              Let AI do the heavy lifting. Convert your bank statement PDF
              to a clean spreadsheet in seconds — completely free.
            </p>
            <Link href="/upload" className="mt-6 inline-block sm:mt-8">
              <Button size="lg" className="gap-2 px-8 text-base">
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

// ============================================================
// Sub-components (kept in same file since they're page-specific)
// ============================================================

/** A single step in the "How It Works" section */
function StepCard({
  number,
  icon: Icon,
  title,
  description,
}: {
  number: number;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      {/* Step number */}
      <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg sm:text-xl font-bold">
        {number}
      </div>
      {/* Icon box */}
      <div className="mt-3 sm:mt-4 rounded-xl bg-muted/50 p-3 sm:p-4">
        <Icon className="mx-auto h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
      </div>
      {/* Text */}
      <h3 className="mt-3 sm:mt-4 text-base sm:text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  );
}

/** A single card in the "Features" section */
function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Card className="border-0 shadow-sm">
      <CardContent className="p-5 sm:p-6">
        <Icon className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
        <h3 className="mt-3 sm:mt-4 text-sm sm:text-base font-semibold">{title}</h3>
        <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

/** A compact feature item for the "More than just a converter" section */
function InteractiveFeature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-background p-4 sm:p-5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>
    </div>
  );
}
