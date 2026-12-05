"use client";

export function PrintNow() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-ink">
      Print / Save as PDF
    </button>
  );
}
