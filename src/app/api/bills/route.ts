import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import type { Bill } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const category = (searchParams.get("category") || "").trim();
  const vendor = (searchParams.get("vendor") || "").trim();
  const dateFrom = (searchParams.get("dateFrom") || "").trim();
  const dateTo = (searchParams.get("dateTo") || "").trim();
  const amountMin = searchParams.get("amountMin");
  const amountMax = searchParams.get("amountMax");

  const sb = getSupabase();
  let query = sb.from("bills").select("*").order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);
  if (category) query = query.ilike("category", category);
  if (vendor) query = query.ilike("vendor", `%${vendor}%`);
  if (dateFrom) query = query.gte("bill_date", dateFrom);
  if (dateTo) query = query.lte("bill_date", dateTo);
  if (amountMin != null && amountMin !== "") {
    const n = Number(amountMin);
    if (Number.isFinite(n)) query = query.gte("total_amount", n);
  }
  if (amountMax != null && amountMax !== "") {
    const n = Number(amountMax);
    if (Number.isFinite(n)) query = query.lte("total_amount", n);
  }
  if (q) {
    // PostgREST or() filter — escape commas in search term
    const safe = q.replace(/,/g, " ");
    query = query.or(
      `vendor.ilike.%${safe}%,invoice_number.ilike.%${safe}%,category.ilike.%${safe}%,original_filename.ilike.%${safe}%`,
    );
  }

  const { data, error } = await query.limit(500);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ bills: (data || []) as Bill[] });
}
