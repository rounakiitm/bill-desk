import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import type { Bill } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const sb = getSupabase();

  const { data, error } = await sb.from("bills").select("*").eq("id", id).single();
  if (error || !data) {
    return NextResponse.json({ error: error?.message || "Not found" }, { status: 404 });
  }

  const bill = data as Bill;
  let imageUrl: string | null = null;
  const { data: signed, error: signErr } = await sb.storage
    .from("bills")
    .createSignedUrl(bill.storage_path, 60 * 30);

  if (!signErr && signed?.signedUrl) imageUrl = signed.signedUrl;

  return NextResponse.json({ bill, imageUrl });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const sb = getSupabase();

  const { data, error } = await sb.from("bills").select("storage_path").eq("id", id).single();
  if (error || !data) {
    return NextResponse.json({ error: error?.message || "Not found" }, { status: 404 });
  }

  await sb.storage.from("bills").remove([data.storage_path]);
  const { error: delErr } = await sb.from("bills").delete().eq("id", id);
  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
