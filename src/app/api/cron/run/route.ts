import { NextRequest, NextResponse } from "next/server";
import { secret } from "@/lib/stripe";
import { sendDueCartFollowups } from "@/lib/cart-followups";
import { ebayStatus, importEbayFeedback, pullEbayOrders, pushAll } from "@/lib/ebay-sync";
import { pullZohoInbox } from "@/lib/zoho-inbox";
import { reconcilePayments, checkUnshipped, checkEmailDns, maybeDailySummary, setState } from "@/lib/monitor";

/**
 * Scheduled jobs. Called every 10 minutes by the small "duv-cron" Worker with the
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

  const minute = new Date().getUTCMinutes();
  // Every run (10 min): new info@ emails into Support, abandoned-cart reminders.
  await run("zohoInbox", pullZohoInbox);
  await run("cartFollowups", sendDueCartFollowups);
  // The rest once an hour is plenty.
  if (minute >= 10) {
    await setState("cron-last-run", new Date().toISOString());
    return NextResponse.json({ ok: true, report });
  }
  await run("reconcilePayments", reconcilePayments);
  await run("unshipped", checkUnshipped);
  // DNS changes rarely; once every 6 hours is plenty.
  if (new Date().getUTCHours() % 6 === 0) await run("emailDns", checkEmailDns);
  if ((await ebayStatus()).connected) {
    await run("ebayPull", pullEbayOrders);
    // Full listing-by-listing check once a day, at 3am Texas time.
    if (new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Chicago" }) === "3") {
      await run("ebayPushAll", pushAll);
      await run("ebayFeedback", () => importEbayFeedback(false));
    }
  }
  await run("dailySummary", maybeDailySummary);
  await setState("cron-last-run", new Date().toISOString());

  console.log("[cron] run", JSON.stringify(report));
  return NextResponse.json({ ok: true, report });
}
