"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function Pagination({
  page,
  totalPages,
  limit,
  total,
  onPageChange,
  onLimitChange,
  limits = [10, 20, 25, 50],
}: {
  page: number;
  totalPages: number;
  limit?: number;
  total?: number;
  onPageChange: (p: number) => void;
  onLimitChange?: (l: number) => void;
  limits?: number[];
}) {
  const pages = Math.max(totalPages, 1);
  return (
    <div className="flex flex-col-reverse items-center justify-between gap-3 pt-1 sm:flex-row">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {onLimitChange && limit !== undefined && (
          <>
            <span>Rows</span>
            <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
              <SelectTrigger size="sm" className="h-8 w-[72px] rounded-lg bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {limits.map((l) => (
                  <SelectItem key={l} value={String(l)}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {total !== undefined && <span className="ml-1">{total} total</span>}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-lg"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span className="min-w-20 text-center text-sm font-medium">
          {page} / {pages}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-lg"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
