"use client";

import { useSyncExternalStore } from "react";

/**
 * The wishlist lives in this browser (localStorage), so it works without an
 * account. Components subscribe to it, so every heart on the page stays in step.
 */
const KEY = "duv-wishlist";
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}
const EMPTY: string[] = [];

function write(next: string[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

export function toggleWish(sku: string) {
  const cur = read();
  write(cur.includes(sku) ? cur.filter((s) => s !== sku) : [sku, ...cur].slice(0, 200));
}

export function useWishlist(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = null;
          cb();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => EMPTY,
  );
}
