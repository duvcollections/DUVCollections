import { secret } from "@/lib/stripe";

/**
 * Reads Cloudflare Web Analytics (visits, pages, sources) and D1's
 * point-in-time restore window, using a read-only API token
 * (CF_READ_TOKEN: Account Analytics Read + D1 Read, nothing else).
 */
const ACCOUNT = "4b6b5de2a7a87776d9602c646cdf8f27";
const SITE_TAG = "47fae7fd170e4a7c861ba3bcac44db9a";
const DB_ID = "3707b26b-20c6-42d2-a45a-2314b081a875";

async function token(): Promise<string | null> {
  return secret("CF_READ_TOKEN").catch(() => null);
}

// GraphQL rows: shape depends on the query, checked where read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { count: number; sum: { visits: number }; dimensions: Record<string, any> };

export type Traffic = {
  visits: number;
  pageviews: number;
  byDay: { date: string; visits: number; pageviews: number }[];
  topPages: { path: string; views: number }[];
  sources: { host: string; visits: number }[];
  devices: { type: string; visits: number }[];
  countries: { name: string; visits: number }[];
};

export async function traffic(days: number): Promise<Traffic | { error: string }> {
  const t = await token();
  if (!t) return { error: "Analytics isn't connected yet (CF_READ_TOKEN missing)." };
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const until = new Date().toISOString();
  const filter = `{ siteTag: "${SITE_TAG}", datetime_geq: "${since}", datetime_leq: "${until}", bot: 0 }`;
  const q = `query {
    viewer { accounts(filter: { accountTag: "${ACCOUNT}" }) {
      total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: ${filter}) { count sum { visits } }
      byDay: rumPageloadEventsAdaptiveGroups(limit: 100, filter: ${filter}, orderBy: [date_ASC]) { count sum { visits } dimensions { date } }
      pages: rumPageloadEventsAdaptiveGroups(limit: 10, filter: ${filter}, orderBy: [count_DESC]) { count dimensions { requestPath } }
      sources: rumPageloadEventsAdaptiveGroups(limit: 8, filter: ${filter}, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { refererHost } }
      devices: rumPageloadEventsAdaptiveGroups(limit: 5, filter: ${filter}, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { deviceType } }
      countries: rumPageloadEventsAdaptiveGroups(limit: 6, filter: ${filter}, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { countryName } }
    } }
  }`;
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${t}`, "content-type": "application/json" },
      body: JSON.stringify({ query: q }),
    });
    const j = (await res.json()) as { data?: { viewer: { accounts: Record<string, Array<Row>>[] } }; errors?: { message: string }[] };
    if (j.errors?.length) return { error: j.errors[0].message };
    const a = j.data?.viewer.accounts[0];
    if (!a) return { error: "No analytics data." };
    return {
      visits: a.total[0]?.sum?.visits ?? 0,
      pageviews: a.total[0]?.count ?? 0,
      byDay: a.byDay.map((r) => ({ date: r.dimensions.date, visits: r.sum.visits, pageviews: r.count })),
      topPages: a.pages.map((r) => ({ path: r.dimensions.requestPath, views: r.count })),
      sources: a.sources.map((r) => ({ host: r.dimensions.refererHost || "Direct / unknown", visits: r.sum.visits })),
      devices: a.devices.map((r) => ({ type: r.dimensions.deviceType || "unknown", visits: r.sum.visits })),
      countries: a.countries.map((r) => ({ name: r.dimensions.countryName || "Unknown", visits: r.sum.visits })),
    };
  } catch (err) {
    return { error: (err as Error).message };
  }
}

/** The database's current restore bookmark: D1 can roll back to any minute in the last 30 days. */
export async function backupStatus(): Promise<{ bookmark: string; checkedAt: string } | { error: string }> {
  const t = await token();
  if (!t) return { error: "Not connected (CF_READ_TOKEN missing)." };
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DB_ID}/time_travel/bookmark`,
      { headers: { authorization: `Bearer ${t}` } },
    );
    const j = (await res.json()) as { success: boolean; result?: { bookmark: string }; errors?: { message: string }[] };
    if (!j.success || !j.result) return { error: j.errors?.[0]?.message ?? "Unavailable." };
    return { bookmark: j.result.bookmark, checkedAt: new Date().toISOString() };
  } catch (err) {
    return { error: (err as Error).message };
  }
}
