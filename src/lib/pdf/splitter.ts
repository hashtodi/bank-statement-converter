/**
 * PDF page counting and splitting utility.
 * Uses pdf-lib to read page count and split large PDFs
 * into chunks small enough for the Nanonets sync endpoint (max 5 pages).
 *
 * This lets us avoid the async endpoint entirely:
 * - Sync is fast (seconds), consistent, and reliable.
 * - Async is slow (minutes), inconsistent, and causes memory issues.
 */

import { PDFDocument } from "pdf-lib";

/** Nanonets sync endpoint page limit */
const MAX_PAGES_PER_CHUNK = 5;

/**
 * Gets the number of pages in a PDF.
 *
 * @param pdfBytes - Raw PDF file bytes
 * @returns Number of pages in the PDF
 */
export async function getPageCount(pdfBytes: Uint8Array): Promise<number> {
  const pdfDoc = await PDFDocument.load(pdfBytes, {
    // Don't throw on encrypted PDFs — just read the page count
    ignoreEncryption: true,
  });
  return pdfDoc.getPageCount();
}

/**
 * Splits a PDF into chunks of at most `maxPages` pages each.
 * If the PDF has 5 or fewer pages, returns a single chunk (the original).
 *
 * Example: A 12-page PDF with maxPages=5 becomes [5, 5, 2] page chunks.
 *
 * @param pdfBytes - Raw PDF file bytes
 * @param maxPages - Maximum pages per chunk (default: 5)
 * @returns Array of PDF byte arrays, one per chunk
 */
export async function splitPdf(
  pdfBytes: Uint8Array,
  maxPages: number = MAX_PAGES_PER_CHUNK
): Promise<Uint8Array[]> {
  const sourcePdf = await PDFDocument.load(pdfBytes, {
    ignoreEncryption: true,
  });
  const totalPages = sourcePdf.getPageCount();

  // No split needed — return the original as a single chunk
  if (totalPages <= maxPages) {
    return [pdfBytes];
  }

  const chunks: Uint8Array[] = [];

  // Create a new PDF for each chunk of pages
  for (let start = 0; start < totalPages; start += maxPages) {
    const end = Math.min(start + maxPages, totalPages);

    // Build an array of page indices for this chunk [start, start+1, ..., end-1]
    const pageIndices = Array.from(
      { length: end - start },
      (_, i) => start + i
    );

    // Create a new PDF document and copy the pages into it
    const chunkPdf = await PDFDocument.create();
    const copiedPages = await chunkPdf.copyPages(sourcePdf, pageIndices);
    copiedPages.forEach((page) => chunkPdf.addPage(page));

    // Save the chunk as bytes
    const chunkBytes = await chunkPdf.save();
    chunks.push(chunkBytes);
  }

  console.log(
    `[PDF] Split ${totalPages} pages into ${chunks.length} chunks ` +
      `(${chunks.map((_, i) => {
        const start = i * maxPages;
        const end = Math.min(start + maxPages, totalPages);
        return `${end - start}p`;
      }).join(", ")})`
  );

  return chunks;
}
