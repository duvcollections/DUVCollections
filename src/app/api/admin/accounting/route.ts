import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { monthLines, toCsv } from "@/lib/accounting";

/** GET ?month=2026-12 → CSV download for that month. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const m = /^(\d{4})-(\d{2})$/.exec(req.nextUrl.searchParams.get("month") ?? "");
  if (!m) return NextResponse.json({ error: "Use ?month=YYYY-MM" }, { status: 400 });
  const lines = await monthLines(Number(m[1]), Number(m[2]));
  return new NextResponse(toCsv(lines), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="duv-sales-${m[1]}-${m[2]}.csv"`,
      "cache-control": "no-store",
    },
  });
}
