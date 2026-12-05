"use client";

import { useState } from "react";

/**
 * Sorts a product grid in the browser by setting CSS `order` on each card.
 *
 * The server always renders the full catalogue in its default order — which is
 * what crawlers index — and this only changes what the visitor sees. No
 * re-render, no request, and the cards keep their state (a half-finished
 * "Added ✓" stays put).
 */
type Mode = "featured" | "price-asc" | "price-desc" | "name";

export function SortControl({ gridId }: { gridId: string }) {
  const [mode, setMode] = useState<Mode>("featured");

  function apply(next: Mode) {
    setMode(next);
    const items = [...document.querySelectorAll<HTMLElement>(`#${gridId} li[data-price]`)];
    const sorted = [...items].sort((a, b) => {
      const pa = Number(a.dataset.price);
      const pb = Number(b.dataset.price);
      if (next === "price-asc") return pa - pb;
      if (next === "price-desc") return pb - pa;
      if (next === "name") return (a.dataset.title ?? "").localeCompare(b.dataset.title ?? "");
      return Number(a.dataset.index) - Number(b.dataset.index);
    });
    sorted.forEach((li, i) => {
      li.style.order = String(i);
    });
  }

  return (
    <label className="flex items-center gap-2 text-[13.5px] font-semibold text-duv-muted">
      Sort
      <select
        value={mode}
        onChange={(e) => apply(e.target.value as Mode)}
        className="cursor-pointer rounded-full border-0 bg-white py-2.5 pl-4 pr-9 text-[13.5px] font-bold text-ink ring-1 ring-ink/10 focus:ring-2 focus:ring-iris focus:outline-none"
      >
        <option value="featured">Featured</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="name">Name: A–Z</option>
      </select>
    </label>
  );
}
