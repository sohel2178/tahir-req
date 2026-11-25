"use client";

import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "./EmptyState";
import { cn } from "@/lib/utils";

export type Column<T> = {
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  className?: string;
  headClassName?: string;
};

/**
 * Sultan-style responsive data view:
 * - md+  : bordered card containing a table
 * - <md  : stacked cards rendered by `mobileCard`
 */
export function DataView<T>({
  rows,
  columns,
  rowKey,
  mobileCard,
  loading,
  emptyIcon = Inbox,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  skeletonRows = 6,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string | number;
  mobileCard: (row: T, index: number) => ReactNode;
  loading?: boolean;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyDescription?: string;
  skeletonRows?: number;
}) {
  if (!loading && rows.length === 0) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))
          : rows.map((row, i) => (
              <div key={rowKey(row, i)} className="rounded-xl border bg-card p-4 shadow-sm">
                {mobileCard(row, i)}
              </div>
            ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              {columns.map((c, i) => (
                <TableHead
                  key={i}
                  className={cn(
                    "h-11 text-xs font-semibold tracking-wide text-muted-foreground uppercase first:pl-5 last:pr-5",
                    c.headClassName,
                  )}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: skeletonRows }).map((_, i) => (
                  <TableRow key={i}>
                    {columns.map((_, j) => (
                      <TableCell key={j} className="first:pl-5 last:pr-5">
                        <Skeleton className="h-4 w-full max-w-40" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row, i) => (
                  <TableRow key={rowKey(row, i)}>
                    {columns.map((c, j) => (
                      <TableCell key={j} className={cn("py-3 first:pl-5 last:pr-5", c.className)}>
                        {c.cell(row, i)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

/** label/value line used inside mobile cards */
export function CardField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right font-medium break-words">{children}</span>
    </div>
  );
}
