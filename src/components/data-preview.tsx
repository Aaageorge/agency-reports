"use client";

import { useMemo } from "react";
import { FileSpreadsheet } from "lucide-react";
import type { ParseResult, ParsedRow } from "@/lib/parseFile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PREVIEW_ROWS = 5;

interface DataPreviewProps {
  result: ParseResult;
  fileName?: string;
  onConfirm?: (data: ParsedRow[]) => void;
}

export function DataPreview({ result, fileName, onConfirm }: DataPreviewProps) {
  const previewRows = useMemo(() => result.data.slice(0, PREVIEW_ROWS), [result.data]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-primary" />
          <CardTitle>Data preview</CardTitle>
        </div>
        <CardDescription>
          {fileName && <span className="font-medium text-foreground">{fileName} — </span>}
          {result.rowCount.toLocaleString()} rows · {result.columns.length} columns
          {result.rowCount > PREVIEW_ROWS && ` · showing first ${PREVIEW_ROWS}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {result.columns.map((col) => (
                  <TableHead key={col} className="whitespace-nowrap">
                    {col}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((row, i) => (
                <TableRow key={i}>
                  {result.columns.map((col) => (
                    <TableCell key={col} className="max-w-[240px] truncate whitespace-nowrap">
                      {row[col] === null || row[col] === undefined || row[col] === ""
                        ? "—"
                        : String(row[col])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex justify-end">
          <Button type="button" onClick={() => onConfirm?.(result.data)}>
            Confirm and save
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
