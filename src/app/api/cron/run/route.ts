import { NextRequest, NextResponse } from "next/server";
import { secret } from "@/lib/stripe";
import { sendDueCartFollowups } from "@/lib/cart-followups";
import { reconcilePayments, checkUnshipped, checkEmailDns, maybeDailySummary, setState } from "@/lib/monitor";

/**
 * Scheduled jobs. Called hourly by the small "duv-cron" Worker with the
 * shared CRON_SECRET; anyone else gets a 404. Each job is independent: one
 * failing never stops the others.
 */
export async function POST(req: NextRequest) {
  const key = await secret("CRON_SECRET").catch(() => "");
  if (!key || req.headers.get("x-cron-key") !== key) return new NextResponse("Not found", { status: 404 });

  const report: Record<string, unknown> = {};
  const run = async (name: string, job: () => Promise<unknown>) => {
    try {
      report[name] = await job();
    } catch (err) {
      console.error(`[cron] ${name} failed:`, err);
      report[name] = { error: String(err) };
    }
  };

  await run("cartFollowups", sendDueCartFollowups);
  await run("reconcilePayments", reconcilePayments);
  await run("unshipped", checkUnshipped);
  // DNS changes rarely; once every 6 hours is plenty.
  if (new Date().getUTCHours() % 6 === 0) await run("emailDns", checkEmailDns);
  await run("dailySummary", maybeDailySummary);
  await setState("cron-last-run", new Date().toISOString());

  console.log("[cron] run", JSON.stringify(report));
  return NextResponse.json({ ok: true, report });
}
