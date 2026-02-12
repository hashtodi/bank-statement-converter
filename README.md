# StatementFlow

Convert PDF bank statements into clean CSV or Excel files. Upload a PDF, get structured transaction data in seconds.

## Who Is This For?

- **Freelancers & small businesses** — import bank transactions into accounting software without manual data entry.
- **Accountants & bookkeepers** — bulk-convert client statements into spreadsheets for reconciliation.
- **Anyone filing taxes** — quickly get a sortable, searchable list of all transactions for the year.
- **Personal finance** — track spending, filter debits/credits, and see totals at a glance.

## Features

- AI-powered extraction — works with any bank, any country, any format
- Handles multi-page PDFs (up to 200 pages)
- Search, filter, and sort transactions in the browser
- Export as CSV or Excel
- Statement summary with totals, net flow, and balance validation
- Duplicate transaction detection
- Mobile responsive
- No signup required

## Tech Stack

- Next.js 16, TypeScript, Tailwind CSS 4, shadcn/ui
- Nanonets DocStrange API (extraction)
- pdf-lib (PDF splitting), xlsx (Excel export)

## Setup

```bash
npm install
```

Create `.env.local`:

```
NANONETS_API_KEY=your_api_key_here
```

Get your API key from [docstrange.nanonets.com](https://docstrange.nanonets.com).

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## How It Works

1. Upload a PDF bank statement
2. PDF is split into 5-page chunks and processed in parallel
3. AI extracts every transaction with normalized dates, headers, and amounts
4. Duplicates are removed and balances are validated
5. Browse, search, filter, sort — then download as CSV or Excel

## Author

Built by [Harsh Todi](https://x.com/hashtodi)
