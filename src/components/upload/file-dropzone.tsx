/**
 * Drag-and-drop file upload zone.
 * Accepts PDF files only. Validates size and type.
 * Shows visual feedback for drag states.
 */

"use client";

import { useState, useCallback, useRef } from "react";
import { Upload, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/lib/utils";
import { FILE_LIMITS } from "@/types";
import { Button } from "@/components/ui/button";

interface FileDropzoneProps {
  /** Called when a valid file is selected */
  onFileSelect: (file: File) => void;
  /** Whether the component is disabled (e.g. during upload) */
  disabled?: boolean;
}

export function FileDropzone({ onFileSelect, disabled = false }: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Validates a file against our constraints.
   * Returns an error message or null if valid.
   */
  const validateFile = useCallback((file: File): string | null => {
    // Check file type
    if (!(FILE_LIMITS.ALLOWED_TYPES as readonly string[]).includes(file.type) && !file.name.endsWith(".pdf")) {
      return "Please upload a PDF file";
    }

    // Check file size
    if (file.size > FILE_LIMITS.MAX_SIZE_BYTES) {
      return `File too large. Maximum size is ${FILE_LIMITS.MAX_SIZE_LABEL}`;
    }

    return null;
  }, []);

  /**
   * Handles a file being dropped or selected.
   */
  const handleFile = useCallback(
    (file: File) => {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        setSelectedFile(null);
        return;
      }

      setError(null);
      setSelectedFile(file);
    },
    [validateFile]
  );

  /** Handle drag events for visual feedback */
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) setIsDragging(true);
    },
    [disabled]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;

      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [disabled, handleFile]
  );

  /** Handle click-to-browse file selection */
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  /** Open the native file picker */
  const openFilePicker = useCallback(() => {
    if (!disabled) fileInputRef.current?.click();
  }, [disabled]);

  /** Remove the selected file */
  const clearFile = useCallback(() => {
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  /** Submit the selected file for conversion */
  const handleConvert = useCallback(() => {
    if (selectedFile) {
      onFileSelect(selectedFile);
    }
  }, [selectedFile, onFileSelect]);

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleInputChange}
        className="hidden"
        disabled={disabled}
      />

      {/* Dropzone area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={!selectedFile ? openFilePicker : undefined}
        className={cn(
          "relative rounded-xl border-2 border-dashed p-6 sm:p-8 transition-all duration-200",
          "flex flex-col items-center justify-center gap-3 sm:gap-4 text-center",
          // Normal state
          !isDragging && !selectedFile && !error && "border-muted-foreground/25 hover:border-primary/50 cursor-pointer hover:bg-muted/50",
          // Dragging state
          isDragging && "border-primary bg-primary/5 scale-[1.02]",
          // File selected state
          selectedFile && "border-primary/50 bg-primary/5",
          // Error state
          error && "border-destructive/50 bg-destructive/5",
          // Disabled state
          disabled && "opacity-50 pointer-events-none"
        )}
      >
        {/* No file selected - show upload prompt */}
        {!selectedFile && (
          <>
            <div
              className={cn(
                "rounded-full p-4 transition-colors",
                isDragging ? "bg-primary/10" : "bg-muted"
              )}
            >
              <Upload
                className={cn(
                  "h-8 w-8 transition-colors",
                  isDragging ? "text-primary" : "text-muted-foreground"
                )}
              />
            </div>
            <div>
              <p className="text-base sm:text-lg font-medium">
                {isDragging ? "Drop your PDF here" : "Drop your bank statement here"}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                or click to browse &middot; PDF up to {FILE_LIMITS.MAX_SIZE_LABEL}
              </p>
            </div>
          </>
        )}

        {/* File selected - show file info */}
        {selectedFile && (
          <>
            <div className="rounded-full bg-primary/10 p-4">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <div className="min-w-0 max-w-full px-4">
              <p className="text-base sm:text-lg font-medium truncate">
                {selectedFile.name}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                {formatFileSize(selectedFile.size)}
              </p>
            </div>
            {/* Remove file button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                clearFile();
              }}
              className="absolute top-3 right-3 rounded-full p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Error message */}
      {error && (
        <p className="mt-3 text-sm text-destructive text-center">{error}</p>
      )}

      {/* Convert button - shown when file is selected */}
      {selectedFile && (
        <div className="mt-4 flex justify-center">
          <Button
            size="lg"
            onClick={handleConvert}
            disabled={disabled}
            className="px-8"
          >
            Convert to CSV / Excel
          </Button>
        </div>
      )}
    </div>
  );
}
