"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { FileSpreadsheet, Loader2, UploadCloud, X } from "lucide-react";
import { parseFile, type ParseResult } from "@/lib/parseFile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface FileUploaderProps {
  onParsed: (result: ParseResult, fileName: string) => void;
  onClear?: () => void;
}

export function FileUploader({ onParsed, onClear }: FileUploaderProps) {
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setIsParsing(true);
      setError(null);
      setFileName(null);

      try {
        const result = await parseFile(file);
        setFileName(file.name);
        onParsed(result, file.name);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to parse file.");
        onClear?.();
      } finally {
        setIsParsing(false);
      }
    },
    [onParsed, onClear]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
    disabled: isParsing,
  });

  function handleClear() {
    setFileName(null);
    setError(null);
    onClear?.();
  }

  return (
    <div className="space-y-3">
      <Card
        {...getRootProps()}
        className={cn(
          "cursor-pointer border-2 border-dashed transition-colors",
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-primary/50",
          isParsing && "pointer-events-none opacity-60"
        )}
      >
        <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <input {...getInputProps()} />
          {isParsing ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Parsing {fileName ?? "file"}…</p>
            </>
          ) : fileName ? (
            <>
              <FileSpreadsheet className="h-10 w-10 text-primary" />
              <div>
                <p className="font-medium">{fileName}</p>
                <p className="text-sm text-muted-foreground">Click or drop to replace</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClear();
                }}
              >
                <X className="h-4 w-4" />
                Remove
              </Button>
            </>
          ) : (
            <>
              <UploadCloud className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {isDragActive ? "Drop the file here" : "Drag & drop your file here"}
                </p>
                <p className="text-sm text-muted-foreground">
                  or click to browse — CSV or Excel (.xlsx)
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
