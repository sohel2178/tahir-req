import { useEffect, useMemo, useState } from "react";

export function useClientPagination<T>(rows: T[], initialLimit = 20) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const pageRows = useMemo(
    () => rows.slice((page - 1) * limit, page * limit),
    [rows, page, limit],
  );

  return {
    pageRows,
    page,
    setPage,
    limit,
    setLimit: (l: number) => {
      setLimit(l);
      setPage(1);
    },
    totalPages,
    total: rows.length,
  };
}
