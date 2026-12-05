"use client";

/** The browser's own "Save as PDF" is the most reliable PDF a phone can make. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-lime print:hidden"
    >
      Download PDF
    </button>
  );
}
