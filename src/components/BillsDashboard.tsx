"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Bill, LineItem } from "@/lib/types";

const CATEGORIES = ["", "groceries", "utilities", "travel", "food", "medical", "office", "fuel", "other"];
const STATUSES = ["", "processing", "done", "failed"];

function money(amount: number | null, currency: string) {
  if (amount == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

function StatusBadge({ status }: { status: Bill["status"] }) {
  const color =
    status === "done"
      ? "bg-emerald-50 text-[var(--ok)]"
      : status === "failed"
        ? "bg-red-50 text-[var(--danger)]"
        : "bg-amber-50 text-[var(--warn)]";
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize ${color}`}>
      {status}
    </span>
  );
}

type Detail = { bill: Bill; imageUrl: string | null };

export function BillsDashboard() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    if (category) p.set("category", category);
    if (dateFrom) p.set("dateFrom", dateFrom);
    if (dateTo) p.set("dateTo", dateTo);
    if (amountMin) p.set("amountMin", amountMin);
    if (amountMax) p.set("amountMax", amountMax);
    return p.toString();
  }, [q, status, category, dateFrom, dateTo, amountMin, amountMax]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/bills?${queryString}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setBills(data.bills || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/bills/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open bill");
    } finally {
      setDetailLoading(false);
    }
  }

  async function removeBill(id: string) {
    if (!confirm("Delete this bill?")) return;
    const res = await fetch(`/api/bills/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    setDetail(null);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Bills</h1>
          <p className="mt-1 text-[var(--muted)]">Search and filter extracted invoices.</p>
        </div>
        <a
          href="/upload"
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
        >
          Upload bills
        </a>
      </div>

      <div className="grid gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg-elevated)] p-4 md:grid-cols-2 lg:grid-cols-4">
        <label className="block lg:col-span-2">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Search
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Vendor, invoice, category…"
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2 outline-none ring-[var(--accent)] focus:ring-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Status
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          >
            {STATUSES.map((s) => (
              <option key={s || "all"} value={s}>
                {s || "All"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Category
          </span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c || "all"} value={c}>
                {c || "All"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Date from
          </span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Date to
          </span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Amount min
          </span>
          <input
            type="number"
            value={amountMin}
            onChange={(e) => setAmountMin(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Amount max
          </span>
          <input
            type="number"
            value={amountMax}
            onChange={(e) => setAmountMax(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          />
        </label>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--bg-elevated)]">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[#f7f4ee] text-xs uppercase tracking-wide text-[var(--muted)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Vendor</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Invoice #</th>
              <th className="px-4 py-3 font-semibold">Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[var(--muted)]">
                  Loading…
                </td>
              </tr>
            ) : bills.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[var(--muted)]">
                  No bills yet. Upload some images to get started.
                </td>
              </tr>
            ) : (
              bills.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => openDetail(b.id)}
                  className="cursor-pointer border-b border-[var(--line)] last:border-0 hover:bg-white/70"
                >
                  <td className="px-4 py-3 whitespace-nowrap">{b.bill_date || "—"}</td>
                  <td className="px-4 py-3 font-medium">{b.vendor || b.original_filename}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{money(b.total_amount, b.currency)}</td>
                  <td className="px-4 py-3 capitalize">{b.category || "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="px-4 py-3">{b.invoice_number || "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[var(--muted)]">
                    {new Date(b.created_at).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {detailLoading ? (
        <p className="text-sm text-[var(--muted)]">Opening bill…</p>
      ) : null}

      {detail ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setDetail(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--bg-elevated)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  {detail.bill.vendor || detail.bill.original_filename}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {money(detail.bill.total_amount, detail.bill.currency)}
                  {detail.bill.bill_date ? ` · ${detail.bill.bill_date}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Status</dt>
                  <dd>
                    <StatusBadge status={detail.bill.status} />
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Category</dt>
                  <dd className="capitalize">{detail.bill.category || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Invoice #</dt>
                  <dd>{detail.bill.invoice_number || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Tax</dt>
                  <dd>{money(detail.bill.tax_amount, detail.bill.currency)}</dd>
                </div>
                {detail.bill.error_message ? (
                  <p className="text-[var(--danger)]">{detail.bill.error_message}</p>
                ) : null}
              </dl>
              {detail.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={detail.imageUrl}
                  alt="Bill"
                  className="max-h-64 w-full rounded-lg border border-[var(--line)] object-contain bg-white"
                />
              ) : (
                <div className="flex items-center justify-center rounded-lg border border-dashed border-[var(--line)] text-sm text-[var(--muted)]">
                  No preview
                </div>
              )}
            </div>

            <h3 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
              Line items
            </h3>
            <LineItems items={detail.bill.line_items || []} currency={detail.bill.currency} />

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => removeBill(detail.bill.id)}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-[var(--danger)] hover:bg-red-50"
              >
                Delete bill
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function LineItems({ items, currency }: { items: LineItem[]; currency: string }) {
  if (!items.length) {
    return <p className="text-sm text-[var(--muted)]">No line items extracted.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
      <table className="min-w-full text-sm">
        <thead className="bg-[#f7f4ee] text-xs uppercase text-[var(--muted)]">
          <tr>
            <th className="px-3 py-2 text-left">Description</th>
            <th className="px-3 py-2 text-right">Qty</th>
            <th className="px-3 py-2 text-right">Unit</th>
            <th className="px-3 py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i} className="border-t border-[var(--line)]">
              <td className="px-3 py-2">{item.description}</td>
              <td className="px-3 py-2 text-right">{item.quantity ?? "—"}</td>
              <td className="px-3 py-2 text-right">{money(item.unit_price ?? null, currency)}</td>
              <td className="px-3 py-2 text-right">{money(item.amount ?? null, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
