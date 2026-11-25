"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search as SearchIcon, X } from "lucide-react";
import { Input } from "../ui/input";

interface Props<T> {
  /** kept for backwards compatibility; a lucide icon is rendered instead */
  imgSrc?: string;
  placeholder: string;
  data: T[];
  callback: (data: T[]) => void;
  fields: string[];
  otherClasses?: string;
  iconPosition?: "left" | "right";
  onChange?: (value: string) => void;
}

const ClientSearch = <T,>({
  placeholder,
  otherClasses,
  data,
  fields,
  callback,
  iconPosition = "left",
}: Props<T>) => {
  const [search, setSearch] = useState("");

  const getNestedValue = (obj: any, path: string): any =>
    path.split(".").reduce((acc, key) => (acc ? acc[key] : undefined), obj);

  const stableCallback = useCallback(() => {
    if (search === "") {
      callback(data);
    } else {
      const filtered = data.filter((item) =>
        fields.some((field) => {
          const value = getNestedValue(item, field);
          return (
            value && String(value).toLowerCase().includes(search.toLowerCase())
          );
        }),
      );
      callback(filtered);
    }
  }, [search, data, fields, callback]);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      stableCallback();
    }, 500);

    return () => clearTimeout(delayDebounce);
  }, [stableCallback]);

  const handleClear = () => {
    setSearch("");
    callback(data);
  };

  return (
    <div
      className={`relative flex h-11 grow items-center gap-2.5 rounded-xl border bg-card px-3.5 shadow-sm transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15 ${otherClasses ?? ""}`}
    >
      {iconPosition === "left" && (
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
      )}

      <Input
        className="h-full flex-1 border-none bg-transparent px-0 shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0 dark:bg-transparent"
        placeholder={placeholder}
        type="search"
        enterKeyHint="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {search && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="rounded-md p-0.5 text-muted-foreground transition hover:text-destructive"
        >
          <X size={16} />
        </button>
      )}

      {iconPosition === "right" && (
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
      )}
    </div>
  );
};

export default ClientSearch;
