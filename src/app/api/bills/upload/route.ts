import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { extractBillFromImage } from "@/lib/extract";
import { getSupabase } from "@/lib/supabase";

function isAllowedImage(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  if (["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(mime)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function extFor(mime: string, filename: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  const fromName = filename.split(".").pop()?.toLowerCase();
  if (fromName && ["jpg", "jpeg", "png", "webp"].includes(fromName)) {
    return fromName === "jpeg" ? "jpg" : fromName;
  }
  return "jpg";
}

async function processOne(file: File) {
  if (!isAllowedImage(file)) {
    return {
      ok: false as const,
      filename: file.name,
      error: `Unsupported type: ${file.type || "unknown"}`,
    };
  }

  const mime = (file.type || "").toLowerCase();
  const effectiveMime =
    !mime || mime === "image/jpg" || mime === "application/octet-stream"
      ? lowerMimeFromName(file.name)
      : mime;

  const bytes = Buffer.from(await file.arrayBuffer());
  const id = randomUUID();
  const ext = extFor(effectiveMime, file.name);
  const storagePath = `${id}.${ext}`;
  const sb = getSupabase();

  const { error: upErr } = await sb.storage.from("bills").upload(storagePath, bytes, {
    contentType: effectiveMime,
    upsert: false,
  });
  if (upErr) {
    return { ok: false as const, filename: file.name, error: upErr.message };
  }

  const { data: row, error: insErr } = await sb
    .from("bills")
    .insert({
      id,
      original_filename: file.name,
      storage_path: storagePath,
      status: "processing",
    })
    .select("*")
    .single();

  if (insErr || !row) {
    await sb.storage.from("bills").remove([storagePath]);
    return { ok: false as const, filename: file.name, error: insErr?.message || "Insert failed" };
  }

  try {
    const { extract, raw } = await extractBillFromImage(bytes, effectiveMime);
    const { data: updated, error: updErr } = await sb
      .from("bills")
      .update({
        vendor: extract.vendor,
        bill_date: extract.bill_date,
        total_amount: extract.total_amount,
        currency: extract.currency,
        category: extract.category,
        tax_amount: extract.tax_amount,
        invoice_number: extract.invoice_number,
        line_items: extract.line_items,
        raw_extract: raw,
        status: "done",
        error_message: null,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) throw new Error(updErr.message);
    return { ok: true as const, bill: updated };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Extraction failed";
    const { data: failed } = await sb
      .from("bills")
      .update({ status: "failed", error_message: message })
      .eq("id", id)
      .select("*")
      .single();
    return { ok: false as const, filename: file.name, error: message, bill: failed };
  }
}

function lowerMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function POST(request: Request) {
  const form = await request.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

  if (!files.length) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  if (files.length > 20) {
    return NextResponse.json({ error: "Max 20 files per upload" }, { status: 400 });
  }

  const results = [];
  for (const file of files) {
    results.push(await processOne(file));
  }

  const ok = results.filter((r) => r.ok).length;
  const failed = results.length - ok;

  return NextResponse.json({ ok, failed, results });
}
