"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type CategoryItem = {
  id: string;
  name: string;
  short: string;
  blurb: string;
  long: string;
  theme: string;
  hidden: boolean;
  count: number;
  subs: { label: string; n: number }[];
};
type Theme = { id: string; label: string; accent: string };

const input = "w-full rounded-xl border border-duv-line bg-white px-3 py-2 text-[14px] focus:border-iris focus:outline-none";

/** Module scope so typing doesn't remount the field (and lose focus). */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-duv-faint-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-duv-faint-ink">{hint}</span>}
    </label>
  );
}

async function call(body: unknown): Promise<{ error?: string; id?: string; moved?: number }> {
  const res = await fetch("/api/admin/categories", { method: "POST", body: JSON.stringify(body) });
  return res.json();
}

function Editor({
  item,
  themes,
  others,
  onDone,
}: {
  item: Partial<CategoryItem>;
  themes: Theme[];
  others: CategoryItem[];
  onDone: (msg: string) => void;
}) {
  const [f, setF] = useState({
    name: item.name ?? "",
    short: item.short ?? "",
    blurb: item.blurb ?? "",
    long: item.long ?? "",
    theme: item.theme ?? "cyan",
    hidden: item.hidden ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? "");
  const isNew = !item.id;

  async function save() {
    setBusy(true);
    setErr(null);
    const r = await call({ action: "save", category: { id: item.id, ...f } });
    setBusy(false);
    if (r.error) setErr(r.error);
    else onDone(isNew ? `Added "${f.name}" at /shop/${r.id}.` : `Saved "${f.name}".`);
  }

  async function remove() {
    const n = item.count ?? 0;
    const target = others.find((o) => o.id === moveTo);
    const q = n
      ? `Delete "${item.name}" and move its ${n} products to "${target?.name}"?`
      : `Delete "${item.name}"? It has no products.`;
    if (!confirm(q)) return;
    setBusy(true);
    const r = await call({ action: "delete", id: item.id, moveTo: n ? moveTo : undefined });
    setBusy(false);
    if (r.error) setErr(r.error);
    else onDone(`Deleted "${item.name}"${r.moved ? ` and moved ${r.moved} products to "${target?.name}"` : ""}.`);
  }

  return (
    <div className="grid gap-4 border-t border-duv-line bg-duv-shell/50 p-5 sm:grid-cols-2">
      <Field label="Name" hint={isNew ? "The web address is made from this and can't change later." : `Web address: /shop/${item.id}`}>
        <input className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Home & Kitchen" />
      </Field>
      <Field label="Short name" hint="Used where space is tight, like the mobile menu.">
        <input className={input} value={f.short} onChange={(e) => setF({ ...f, short: e.target.value })} placeholder="e.g. Home" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="One-line summary" hint="Shown under the name on category cards and in the menu.">
          <input className={input} value={f.blurb} onChange={(e) => setF({ ...f, blurb: e.target.value })} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Intro paragraph" hint="Shown at the top of the category page.">
          <textarea className={`${input} min-h-[90px]`} value={f.long} onChange={(e) => setF({ ...f, long: e.target.value })} />
        </Field>
      </div>
      <Field label="Colour">
        <div className="flex flex-wrap gap-2">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setF({ ...f, theme: t.id })}
              aria-pressed={f.theme === t.id}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-semibold ${f.theme === t.id ? "border-ink bg-white" : "border-duv-line"}`}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent }} />
              {t.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Visibility">
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={f.hidden} onChange={(e) => setF({ ...f, hidden: e.target.checked })} />
          Hide from the shop menu and homepage
        </label>
      </Field>

      {err && <p role="alert" className="text-[13px] font-semibold text-flame-ink sm:col-span-2">{err}</p>}

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="button" onClick={save} disabled={busy} className="rounded-full bg-ink px-5 py-2 text-[13px] font-bold text-white disabled:opacity-60">
          {busy ? "Saving…" : isNew ? "Add category" : "Save"}
        </button>
        {!isNew && (
          <span className="ml-auto flex flex-wrap items-center gap-2 text-[13px]">
            {(item.count ?? 0) > 0 && others.length > 0 && (
              <>
                Move its products to
                <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="rounded-full border border-duv-line bg-white px-3 py-1.5">
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
                and
              </>
            )}
            <button
              type="button"
              onClick={remove}
              disabled={busy || ((item.count ?? 0) > 0 && others.length === 0)}
              className="rounded-full border border-flame/40 px-4 py-1.5 font-bold text-flame-ink hover:bg-flame/10 disabled:opacity-50"
            >
              Delete
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

export function CategoryManager({ items, themes }: { items: CategoryItem[]; themes: Theme[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const done = (m: string) => {
    setMsg(m);
    setOpen(null);
    router.refresh();
  };

  async function move(id: string, dir: "up" | "down") {
    await call({ action: "move", id, dir });
    router.refresh();
  }

  return (
    <div className="mt-6">
      {msg && (
        <p role="status" className="mb-4 rounded-xl bg-iris/10 px-4 py-2.5 text-[13.5px] font-semibold text-iris">
          {msg}
        </p>
      )}

      <ul className="overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
        {items.map((c, i) => (
          <li key={c.id} className="border-b border-duv-line last:border-b-0">
            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <div className="flex flex-col">
                <button type="button" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(c.id, "up")} className="px-1 text-duv-muted hover:text-ink disabled:opacity-25">▲</button>
                <button type="button" aria-label={`Move ${c.name} down`} disabled={i === items.length - 1} onClick={() => move(c.id, "down")} className="px-1 text-duv-muted hover:text-ink disabled:opacity-25">▼</button>
              </div>
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: themes.find((t) => t.id === c.theme)?.accent }} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                  {c.name}
                  <span className="font-mono text-[12px] font-normal text-duv-faint-ink">/shop/{c.id}</span>
                  {c.hidden && <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-bold text-duv-muted">Hidden</span>}
                  {c.count === 0 && !c.hidden && (
                    <span className="rounded-full bg-amber/20 px-2 py-0.5 text-[11px] font-bold text-duv-plum">Not in shop yet: no products</span>
                  )}
                </p>
                <p className="truncate text-[13px] text-duv-muted">
                  {c.count} product{c.count === 1 ? "" : "s"}
                  {c.subs.length > 0 && ` · ${c.subs.map((s) => `${s.label} (${s.n})`).join(", ")}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(open === c.id ? null : c.id)}
                aria-expanded={open === c.id}
                className="rounded-full border border-duv-line px-4 py-1.5 text-[13px] font-bold hover:bg-duv-shell"
              >
                {open === c.id ? "Close" : "Edit"}
              </button>
            </div>
            {open === c.id && <Editor item={c} themes={themes} others={items.filter((o) => o.id !== c.id)} onDone={done} />}
          </li>
        ))}
      </ul>

      <div className="mt-6 overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
        <button
          type="button"
          onClick={() => setOpen(open === "__new" ? null : "__new")}
          aria-expanded={open === "__new"}
          className="w-full px-5 py-4 text-left text-[14px] font-bold text-iris"
        >
          {open === "__new" ? "Cancel" : "+ Add a category"}
        </button>
        {open === "__new" && <Editor item={{}} themes={themes} others={items} onDone={done} />}
      </div>
    </div>
  );
}
