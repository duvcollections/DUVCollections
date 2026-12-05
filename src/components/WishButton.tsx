"use client";

import { toggleWish, useWishlist } from "@/lib/wishlist";

/** Heart toggle. `floating` sits over a product photo; otherwise it's a pill button. */
export function WishButton({ sku, title, floating = false }: { sku: string; title: string; floating?: boolean }) {
  const list = useWishlist();
  const on = list.includes(sku);
  const heart = (
    <svg viewBox="0 0 24 24" className={floating ? "h-[18px] w-[18px]" : "h-4 w-4"} aria-hidden>
      <path
        d="M12 20.5s-7.5-4.4-9.3-9.2C1.4 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.3 4.3 6.8-1.8 4.8-9.3 9.2-9.3 9.2Z"
        fill={on ? "#ff4f6e" : "none"}
        stroke={on ? "#ff4f6e" : "currentColor"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
  const label = on ? `Remove ${title} from your wishlist` : `Save ${title} to your wishlist`;
  if (floating) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          toggleWish(sku);
        }}
        aria-label={label}
        aria-pressed={on}
        className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink shadow-sm backdrop-blur transition-transform hover:scale-110"
      >
        {heart}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => toggleWish(sku)}
      aria-pressed={on}
      aria-label={label}
      className="btn border border-ink/15 bg-white text-ink hover:border-flame hover:text-flame-ink"
    >
      {heart}
      {on ? "Saved" : "Save"}
    </button>
  );
}
