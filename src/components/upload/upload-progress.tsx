/**
 * Multi-step upload and processing progress indicator.
 *
 * Shows a visual stepper with three stages:
 * 1. Upload   - sending PDF to server
 * 2. Extract  - AI extracting transactions from the document
 * 3. Parse    - structuring the extracted data
 *
 * Each step shows its status (waiting, active, done) with
 * appropriate icons and colors so the user always knows what's happening.
 */

"use client";

import { Upload, Brain, TableProperties, Check, Loader2, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { ConversionStatus } from "@/hooks/use-conversion";
import { cn } from "@/lib/utils";

interface UploadProgressProps {
  /** Current conversion status */
  status: ConversionStatus;
  /** Progress percentage (0-100) */
  progress: number;
  /** Error message if status is "error" */
  error?: string | null;
}

/** The three visible processing steps */
const STEPS = [
  {
    id: "uploading",
    label: "Upload",
    description: "Sending your PDF",
    icon: Upload,
  },
  {
    id: "extracting",
    label: "Extract",
    description: "AI reading transactions",
    icon: Brain,
  },
  {
    id: "parsing",
    label: "Structure",
    description: "Organizing your data",
    icon: TableProperties,
  },
] as const;

/** Maps each status to which step index is active */
const STATUS_TO_STEP: Record<ConversionStatus, number> = {
  idle: -1,
  uploading: 0,
  extracting: 1,
  parsing: 2,
  success: 3, // all done
  error: -1,
};

export function UploadProgress({
  status,
  progress,
  error,
}: UploadProgressProps) {
  // Don't render anything in idle state
  if (status === "idle") return null;

  const activeStep = STATUS_TO_STEP[status];

  return (
    <div className="w-full max-w-xl mx-auto mt-6 space-y-4 sm:space-y-6 px-2">
      {/* Progress bar */}
      <Progress value={progress} className="h-1.5 sm:h-2" />

      {/* Step indicators — compact on mobile, spacious on desktop */}
      <div className="flex items-start justify-between gap-1">
        {STEPS.map((step, index) => {
          // Determine step state
          const isDone = activeStep > index || status === "success";
          const isActive = activeStep === index && status !== "error";
          const isWaiting = !isDone && !isActive;

          const StepIcon = step.icon;

          return (
            <div
              key={step.id}
              className="flex flex-col items-center gap-1 sm:gap-1.5 flex-1"
            >
              {/* Icon circle — smaller on mobile */}
              <div
                className={cn(
                  "flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border-2 transition-all duration-300",
                  isDone && "border-green-500 bg-green-50 text-green-600",
                  isActive && "border-primary bg-primary/10 text-primary",
                  isWaiting && "border-muted-foreground/30 bg-muted/50 text-muted-foreground/50"
                )}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : isActive ? (
                  <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                ) : (
                  <StepIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </div>

              {/* Step label */}
              <span
                className={cn(
                  "text-[10px] sm:text-xs font-medium transition-colors text-center",
                  isDone && "text-green-600",
                  isActive && "text-foreground",
                  isWaiting && "text-muted-foreground/50"
                )}
              >
                {step.label}
              </span>

              {/* Step description (only for active step) */}
              {isActive && (
                <span className="text-[9px] sm:text-[10px] text-muted-foreground animate-pulse text-center leading-tight">
                  {step.description}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Hint text for extraction (the longest stage) */}
      {status === "extracting" && (
        <p className="text-xs text-muted-foreground text-center">
          This usually takes 5-15 seconds. Larger documents may take longer.
        </p>
      )}

      {/* Success message */}
      {status === "success" && (
        <div className="flex items-center justify-center gap-2">
          <Check className="h-4 w-4 text-green-600" />
          <p className="text-sm font-medium text-green-600">
            Conversion complete!
          </p>
        </div>
      )}

      {/* Error state */}
      {status === "error" && (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <p className="text-sm font-medium text-destructive">
              Something went wrong
            </p>
          </div>
          {error && (
            <p className="text-xs text-destructive text-center max-w-md">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
