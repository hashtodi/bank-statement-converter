/**
 * React hook for managing the PDF conversion flow.
 * Handles file upload, API call, and state management.
 *
 * Provides granular status updates so the UI can show
 * meaningful progress to the user at each stage.
 */

"use client";

import { useState, useCallback, useRef } from "react";
import type { StatementData } from "@/types";

/**
 * Possible states of the conversion process.
 * More granular than just "uploading" / "processing" so the
 * progress UI can show specific stage messages.
 */
export type ConversionStatus =
  | "idle"
  | "uploading"
  | "extracting"
  | "parsing"
  | "success"
  | "error";

/** State returned by the useConversion hook */
export interface ConversionState {
  status: ConversionStatus;
  data: StatementData | null;
  error: string | null;
  /** Progress percentage (0-100) */
  progress: number;
}

/**
 * Hook that manages the full conversion flow:
 * 1. Upload file to /api/convert
 * 2. Show "uploading" → "extracting" → "parsing" stages
 * 3. Return parsed data or error
 */
export function useConversion() {
  const [state, setState] = useState<ConversionState>({
    status: "idle",
    data: null,
    error: null,
    progress: 0,
  });

  // Timer ref for simulated progress increments during extraction
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  /** Clears the progress simulation timer */
  function clearProgressTimer() {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
  }

  /**
   * Starts the conversion process for a given PDF file.
   * Sends the file to the API and updates state throughout.
   */
  const convert = useCallback(async (file: File) => {
    // Reset state and start uploading
    setState({
      status: "uploading",
      data: null,
      error: null,
      progress: 5,
    });

    try {
      // Build form data with the PDF file
      const formData = new FormData();
      formData.append("file", file);

      // Simulate upload progress ramp
      setState((prev) => ({ ...prev, progress: 15 }));

      // Transition to extracting state before sending
      // (the fetch call includes both upload and server processing)
      setState((prev) => ({
        ...prev,
        status: "extracting",
        progress: 25,
      }));

      // Start a slow progress simulation during extraction.
      // The actual extraction takes 3-60s depending on PDF size.
      // We increment slowly from 25 → 80 so the user sees movement.
      progressTimer.current = setInterval(() => {
        setState((prev) => {
          // Cap at 80% — the last 20% is for parsing
          if (prev.progress >= 80) return prev;
          return { ...prev, progress: prev.progress + 2 };
        });
      }, 1500);

      // Send to our API route (this blocks until response)
      const response = await fetch("/api/convert", {
        method: "POST",
        body: formData,
      });

      // Stop the progress simulation
      clearProgressTimer();

      // Move to parsing state
      setState((prev) => ({
        ...prev,
        status: "parsing",
        progress: 85,
      }));

      // Parse the response JSON
      const result = await response.json();

      if (!response.ok || !result.success) {
        setState({
          status: "error",
          data: null,
          error: result.error || "Conversion failed. Please try again.",
          progress: 0,
        });
        return;
      }

      // Quick bump to 95 then success
      setState((prev) => ({ ...prev, progress: 95 }));

      // Small delay so user sees the "parsing" stage briefly
      await new Promise((r) => setTimeout(r, 300));

      // Success!
      setState({
        status: "success",
        data: result.data,
        error: null,
        progress: 100,
      });
    } catch (err) {
      // Clean up timer on error
      clearProgressTimer();

      // Network or unexpected error
      setState({
        status: "error",
        data: null,
        error:
          err instanceof Error
            ? err.message
            : "Network error. Please check your connection and try again.",
        progress: 0,
      });
    }
  }, []);

  /**
   * Resets the conversion state back to idle.
   * Used when user wants to convert another file.
   */
  const reset = useCallback(() => {
    clearProgressTimer();
    setState({
      status: "idle",
      data: null,
      error: null,
      progress: 0,
    });
  }, []);

  return { ...state, convert, reset };
}
