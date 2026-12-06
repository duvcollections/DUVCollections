"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  SECTION_LABELS,
  isLive,
  nowMs,
  type HomeConfig,
  type Section,
  type SectionType,
} from "@/lib/home-config";

type Sku = { sku: string; title: string };

const input =
  "w-full rounded-xl border border-duv-line bg-white px-3.5 py-2.5 text-[14px] focus:border-iris focus:outline-none";
const label = "block text-[12px] font-bold text-duv-muted";

/** datetime-local wants "YYYY-MM-DDTHH:mm" in local time; we store ISO (UTC). */
const toLocal = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

function newSection(type: SectionType): Section {
  const id = `${type}-${Math.random().toString(36).slice(2, 8)}`;
  switch (type) {
    case "banner":
      return { id, type, visible: true, eyebrow: "Limited time", title: "Your headline here", body: "", image: "", ctaLabel: "Shop now", ctaHref: "/shop", theme: "flame" };
    case "products":
      return { id, type, visible: true, eyebrow: "Featured", title: "Hand-picked for you", source: "featured", skus: [] };
    case "statement":
      return { id, type, visible: true, text: "Write something worth saying." };
    case "categories":
      return { id, type, visible: true, eyebrow: "Shop by department", title: "Everything we stock." };
    case "showcase":
      return { id, type, visible: true, eyebrow: "Turn it over", title: "See both sides before you buy.", body: "", skus: [] };
    case "why":
      return { id, type, visible: true, items: [{ t: "", b: "" }, { t: "", b: "" }, { t: "", b: "" }] };
    case "custom":
      return { id, type, visible: true, eyebrow: "Custom printing", title: "Your artwork, pressed properly.", body: "" };
    case "stats":
      return { id, type, visible: true };
    case "reviews":
      return { id, type, visible: true, eyebrow: "Customer reviews", title: "Straight from our eBay buyers." };
  }
}

/** Resize in the browser so uploads stay small: longest side 1600px, WebP. */
async function shrink(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't process that image."))), "image/webp", 0.84),
  );
  return { blob, w, h };
}

function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function upload(f: File) {
    setBusy(true);
    setErr(null);
    try {
      const { blob, w, h } = await shrink(f);
      const fd = new FormData();
      fd.append("file", new File([blob], f.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }));
      fd.append("width", String(w));
      fd.append("height", String(h));
      fd.append("label", f.name);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Upload failed.");
      onChange(d.url);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <span className={label}>Image</span>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-16 w-24 rounded-lg bg-mist object-cover" />
        ) : (
          <span className="grid h-16 w-24 place-items-center rounded-lg bg-mist text-[11px] text-duv-faint-ink">No image</span>
        )}
        <label className="cursor-pointer rounded-full border border-duv-line px-4 py-2 text-[13px] font-bold hover:border-ink">
          {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="text-[12.5px] font-bold text-flame-ink underline underline-offset-4">
            Remove
          </button>
        )}
      </div>
      {err && <p className="mt-1 text-[12.5px] font-semibold text-flame-ink">{err}</p>}
    </div>
  );
}

function SkuField({ value, onChange, skus, hint }: { value: string[]; onChange: (v: string[]) => void; skus: Sku[]; hint: string }) {
  const unknown = value.filter((v) => !skus.some((s) => s.sku === v));
  return (
    <label className="block">
      <span className={label}>Products (SKUs, comma separated)</span>
      <input
        list="all-skus"
        value={value.join(", ")}
        onChange={(e) => onChange(e.target.value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean))}
        className={`${input} mt-1 font-mono text-[13px]`}
      />
      <span className="mt-1 block text-[11.5px] text-duv-faint-ink">{hint}</span>
      {unknown.length > 0 && <span className="mt-1 block text-[12px] font-semibold text-flame-ink">Not found: {unknown.join(", ")}</span>}
    </label>
  );
}

function Text({ k, v, set, area = false }: { k: string; v: string; set: (v: string) => void; area?: boolean }) {
  return (
    <label className="block">
      <span className={label}>{k}</span>
      {area ? (
        <textarea value={v} onChange={(e) => set(e.target.value)} rows={3} className={`${input} mt-1`} />
      ) : (
        <input value={v} onChange={(e) => set(e.target.value)} className={`${input} mt-1`} />
      )}
    </label>
  );
}

export function HomeEditor({
  initial,
  hasDraft,
  skus,
  publishedAt,
}: {
  initial: HomeConfig;
  hasDraft: boolean;
  skus: Sku[];
  publishedAt: string | null;
}) {
  const router = useRouter();
  const [cfg, setCfg] = useState<HomeConfig>(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState<SectionType>("banner");

  const update = (next: HomeConfig) => {
    setCfg(next);
    setDirty(true);
  };
  const setSection = (i: number, patch: Partial<Section>) =>
    update({ ...cfg, sections: cfg.sections.map((s, j) => (j === i ? ({ ...s, ...patch } as Section) : s)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= cfg.sections.length) return;
    const next = [...cfg.sections];
    [next[i], next[j]] = [next[j], next[i]];
    update({ ...cfg, sections: next });
  };

  async function post(action: "save" | "publish" | "discard") {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/homepage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, config: cfg }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't save.");
      setDirty(false);
      setMsg({
        ok: true,
        text: action === "publish" ? "Published — the homepage is updated." : action === "save" ? "Draft saved." : "Draft discarded.",
      });
      if (action === "discard") window.location.reload();
      else router.refresh();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    if (dirty && !(await post("save"))) return;
    window.open("/preview", "_blank", "noopener");
  }

  const [now] = useState(nowMs);

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_19rem]">
      <datalist id="all-skus">
        {skus.map((s) => (
          <option key={s.sku} value={s.sku}>{s.title}</option>
        ))}
      </datalist>

      <div className="min-w-0 space-y-4">
        {/* ---- promo bar + hero ---- */}
        <div className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-extrabold">Top bar</h2>
          <div className="mt-3">
            <Text k="Promo message (purple bar above the menu)" v={cfg.promoBar.text} set={(v) => update({ ...cfg, promoBar: { text: v } })} />
          </div>
        </div>

        <div className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-extrabold">Hero</h2>
          <p className="mt-0.5 text-[12.5px] text-duv-muted">The first thing shoppers see. Use {"{count}"} for the live number of products.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Text k="Small badge" v={cfg.hero.badge} set={(v) => update({ ...cfg, hero: { ...cfg.hero, badge: v } })} />
            </div>
            <div className="sm:col-span-2">
              <Text k="Headline — one line per row; the last row is colourful" v={cfg.hero.headline} area set={(v) => update({ ...cfg, hero: { ...cfg.hero, headline: v } })} />
            </div>
            <div className="sm:col-span-2">
              <Text k="Paragraph" v={cfg.hero.sub} area set={(v) => update({ ...cfg, hero: { ...cfg.hero, sub: v } })} />
            </div>
            <Text k="Main button text" v={cfg.hero.ctaLabel} set={(v) => update({ ...cfg, hero: { ...cfg.hero, ctaLabel: v } })} />
            <Text k="Main button link" v={cfg.hero.ctaHref} set={(v) => update({ ...cfg, hero: { ...cfg.hero, ctaHref: v } })} />
            <Text k="Second button text (blank hides it)" v={cfg.hero.cta2Label} set={(v) => update({ ...cfg, hero: { ...cfg.hero, cta2Label: v } })} />
            <Text k="Second button link" v={cfg.hero.cta2Href} set={(v) => update({ ...cfg, hero: { ...cfg.hero, cta2Href: v } })} />
            <div className="sm:col-span-2">
              <SkuField value={cfg.hero.skus} onChange={(v) => update({ ...cfg, hero: { ...cfg.hero, skus: v } })} skus={skus} hint="The first 3 with photos stand on the 3D display." />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-extrabold">Scrolling ticker</h2>
          <div className="mt-3">
            <Text
              k="One message per line"
              area
              v={cfg.ticker.join("\n")}
              set={(v) => update({ ...cfg, ticker: v.split("\n").map((x) => x.trim()).filter(Boolean) })}
            />
          </div>
        </div>

        {/* ---- sections ---- */}
        <div className="flex flex-wrap items-end justify-between gap-3 pt-2">
          <div>
            <h2 className="font-display text-xl font-extrabold">Sections</h2>
            <p className="text-[12.5px] text-duv-muted">In page order. Use the arrows to reorder, the switch to show or hide.</p>
          </div>
          <div className="flex gap-2">
            <select value={adding} onChange={(e) => setAdding(e.target.value as SectionType)} className="rounded-full border border-duv-line bg-white px-3 py-2 text-[13px] font-semibold">
              {(Object.keys(SECTION_LABELS) as SectionType[]).map((t) => (
                <option key={t} value={t}>{SECTION_LABELS[t]}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const s = newSection(adding);
                update({ ...cfg, sections: [s, ...cfg.sections] });
                setOpen(s.id);
              }}
              className="btn btn-ink"
            >
              Add
            </button>
          </div>
        </div>

        <ol className="space-y-3">
          {cfg.sections.map((s, i) => {
            const liveNow = isLive(s, now);
            const status = !s.visible
              ? "Hidden"
              : s.start && Date.parse(s.start) > now
                ? "Scheduled"
                : s.end && Date.parse(s.end) <= now
                  ? "Ended"
                  : "Live";
            const summary =
              "title" in s ? s.title : s.type === "statement" ? s.text : s.type === "why" ? s.items.map((x) => x.t).join(" · ") : "";
            return (
              <li key={s.id} className={`rounded-2xl border bg-white shadow-card ${liveNow ? "border-duv-line" : "border-dashed border-duv-line opacity-80"}`}>
                <div className="flex items-center gap-2 px-4 py-3">
                  <div className="flex flex-col">
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 text-duv-muted hover:text-ink disabled:opacity-25">▲</button>
                    <button type="button" aria-label="Move down" disabled={i === cfg.sections.length - 1} onClick={() => move(i, 1)} className="px-1 text-duv-muted hover:text-ink disabled:opacity-25">▼</button>
                  </div>
                  <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="min-w-0 flex-1 text-left">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-bold">{SECTION_LABELS[s.type]}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          status === "Live" ? "bg-duv-mint/35 text-duv-green-ink" : status === "Scheduled" ? "bg-gold/30 text-duv-plum" : "bg-mist text-duv-muted"
                        }`}
                      >
                        {status}
                      </span>
                    </span>
                    {summary && <span className="mt-0.5 block truncate text-[12.5px] text-duv-muted">{summary}</span>}
                  </button>
                  <label className="flex items-center gap-2 text-[12.5px] font-bold text-duv-muted">
                    <input type="checkbox" checked={s.visible} onChange={(e) => setSection(i, { visible: e.target.checked })} className="h-4 w-4 accent-[#6246ff]" />
                    Show
                  </label>
                </div>

                {open === s.id && (
                  <div className="space-y-4 border-t border-duv-line px-4 py-4 sm:px-5">
                    {"eyebrow" in s && <Text k="Small heading" v={s.eyebrow} set={(v) => setSection(i, { eyebrow: v })} />}
                    {"title" in s && <Text k="Title" v={s.title} set={(v) => setSection(i, { title: v })} />}
                    {s.type === "statement" && <Text k="Statement" area v={s.text} set={(v) => setSection(i, { text: v })} />}
                    {"body" in s && <Text k="Text" area v={s.body} set={(v) => setSection(i, { body: v })} />}

                    {s.type === "products" && (
                      <>
                        <label className="block">
                          <span className={label}>Which products</span>
                          <select value={s.source} onChange={(e) => setSection(i, { source: e.target.value as typeof s.source })} className={`${input} mt-1`}>
                            <option value="featured">Products ticked “Featured”</option>
                            <option value="sale">Products on sale</option>
                            <option value="skus">Exactly the products I list</option>
                            <option value="trending">Our trending picks</option>
                          </select>
                        </label>
                        {s.source === "skus" && <SkuField value={s.skus} onChange={(v) => setSection(i, { skus: v })} skus={skus} hint="Shown in this order." />}
                        <p className="text-[12px] text-duv-faint-ink">If there are no matching products, the row hides itself.</p>
                      </>
                    )}
                    {s.type === "showcase" && <SkuField value={s.skus} onChange={(v) => setSection(i, { skus: v })} skus={skus} hint="Up to 4 products with at least two photos." />}
                    {s.type === "why" &&
                      s.items.map((it, k) => (
                        <div key={k} className="grid gap-2 rounded-xl bg-duv-shell p-3 sm:grid-cols-[1fr_2fr]">
                          <Text k={`Point ${k + 1}`} v={it.t} set={(v) => setSection(i, { items: s.items.map((x, j) => (j === k ? { ...x, t: v } : x)) })} />
                          <Text k="Explanation" v={it.b} set={(v) => setSection(i, { items: s.items.map((x, j) => (j === k ? { ...x, b: v } : x)) })} />
                        </div>
                      ))}
                    {s.type === "banner" && (
                      <>
                        <ImageField value={s.image} onChange={(v) => setSection(i, { image: v })} />
                        <div className="grid gap-4 sm:grid-cols-3">
                          <Text k="Button text" v={s.ctaLabel} set={(v) => setSection(i, { ctaLabel: v })} />
                          <Text k="Button link" v={s.ctaHref} set={(v) => setSection(i, { ctaHref: v })} />
                          <label className="block">
                            <span className={label}>Colour</span>
                            <select value={s.theme} onChange={(e) => setSection(i, { theme: e.target.value as typeof s.theme })} className={`${input} mt-1`}>
                              <option value="flame">Coral</option>
                              <option value="iris">Purple</option>
                              <option value="ink">Dark</option>
                              <option value="lime">Lime</option>
                            </select>
                          </label>
                        </div>
                      </>
                    )}

                    <div className="grid gap-4 rounded-xl bg-duv-shell p-3 sm:grid-cols-2">
                      <label className="block">
                        <span className={label}>Show from (optional)</span>
                        <input type="datetime-local" value={toLocal(s.start)} onChange={(e) => setSection(i, { start: fromLocal(e.target.value) })} className={`${input} mt-1`} />
                      </label>
                      <label className="block">
                        <span className={label}>Hide after (optional)</span>
                        <input type="datetime-local" value={toLocal(s.end)} onChange={(e) => setSection(i, { end: fromLocal(e.target.value) })} className={`${input} mt-1`} />
                      </label>
                      <p className="text-[11.5px] text-duv-faint-ink sm:col-span-2">Times are in your computer&rsquo;s time zone. Leave both blank to always show.</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Remove this ${SECTION_LABELS[s.type].toLowerCase()} from the homepage?`)) {
                          update({ ...cfg, sections: cfg.sections.filter((_, j) => j !== i) });
                        }
                      }}
                      className="text-[12.5px] font-bold text-flame-ink underline underline-offset-4"
                    >
                      Remove section
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <aside className="order-first space-y-3 xl:order-none xl:sticky xl:top-6 xl:self-start">
        <div className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <p className="text-[13px] text-duv-muted">
            {dirty ? "You have unsaved changes." : hasDraft ? "A saved draft is waiting to be published." : "Everything here is live."}
          </p>
          {publishedAt && <p className="mt-1 text-[12px] text-duv-faint-ink">Last published {new Date(publishedAt.replace(" ", "T") + "Z").toLocaleString("en-US", { timeZone: "America/Chicago" })}</p>}
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" disabled={busy} onClick={() => post("publish")} className="btn btn-ink justify-center disabled:opacity-50">
              Publish
            </button>
            <button type="button" disabled={busy} onClick={preview} className="rounded-full border border-ink px-4 py-2.5 text-[14px] font-bold hover:bg-ink hover:text-white disabled:opacity-50">
              Save &amp; preview
            </button>
            <button type="button" disabled={busy || !dirty} onClick={() => post("save")} className="rounded-full border border-duv-line px-4 py-2.5 text-[14px] font-bold hover:border-ink disabled:opacity-40">
              Save draft
            </button>
            {hasDraft && (
              <button type="button" disabled={busy} onClick={() => confirm("Throw away the draft and go back to what's live?") && post("discard")} className="mt-1 text-[12.5px] font-bold text-flame-ink underline underline-offset-4">
                Discard draft
              </button>
            )}
          </div>
          {msg && <p role="status" className={`mt-3 text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>}
        </div>
        <p className="px-1 text-[12px] leading-relaxed text-duv-faint-ink">
          Featured products and sale prices are set on each product. Product rows here choose which of them to show.
        </p>
      </aside>
    </div>
  );
}
