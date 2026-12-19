import { GoogleGenAI } from "@google/genai";
import { getEnv } from "./env";
import type { BillExtract, LineItem } from "./types";

const EXTRACT_PROMPT = `You are a bill/receipt extractor. Look at the image and return ONLY valid JSON (no markdown) with this shape:
{
  "vendor": string | null,
  "bill_date": "YYYY-MM-DD" | null,
  "total_amount": number | null,
  "currency": string,
  "category": string | null,
  "tax_amount": number | null,
  "invoice_number": string | null,
  "line_items": [{ "description": string, "quantity": number | null, "unit_price": number | null, "amount": number | null }]
}

Rules:
- currency defaults to "INR" if unclear
- category: one of groceries, utilities, travel, food, medical, office, fuel, other (or null)
- Prefer the final payable total for total_amount
- Use null when a field is missing or unreadable`;

function parseJsonLoose(text: string): unknown {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1].trim() : trimmed;
  return JSON.parse(raw);
}

function asNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/,/g, "").replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeExtract(data: Record<string, unknown>): BillExtract {
  const itemsRaw = Array.isArray(data.line_items) ? data.line_items : [];
  const line_items: LineItem[] = itemsRaw.map((item) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      description: String(row.description ?? "").trim() || "Item",
      quantity: asNumber(row.quantity),
      unit_price: asNumber(row.unit_price),
      amount: asNumber(row.amount),
    };
  });

  const categoryRaw = data.category != null ? String(data.category).toLowerCase().trim() : null;
  const allowed = new Set([
    "groceries",
    "utilities",
    "travel",
    "food",
    "medical",
    "office",
    "fuel",
    "other",
  ]);

  let bill_date: string | null = null;
  if (typeof data.bill_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.bill_date)) {
    bill_date = data.bill_date;
  }

  return {
    vendor: data.vendor != null && String(data.vendor).trim() ? String(data.vendor).trim() : null,
    bill_date,
    total_amount: asNumber(data.total_amount),
    currency: data.currency != null && String(data.currency).trim() ? String(data.currency).trim() : "INR",
    category: categoryRaw && allowed.has(categoryRaw) ? categoryRaw : categoryRaw || null,
    tax_amount: asNumber(data.tax_amount),
    invoice_number:
      data.invoice_number != null && String(data.invoice_number).trim()
        ? String(data.invoice_number).trim()
        : null,
    line_items,
  };
}

export async function extractBillFromImage(
  bytes: Buffer,
  mimeType: string,
): Promise<{ extract: BillExtract; raw: Record<string, unknown> }> {
  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const res = await ai.models.generateContent({
    model: env.geminiVisionModel,
    contents: [
      {
        role: "user",
        parts: [
          { text: EXTRACT_PROMPT },
          {
            inlineData: {
              mimeType,
              data: bytes.toString("base64"),
            },
          },
        ],
      },
    ],
    config: {
      temperature: 0.1,
      responseMimeType: "application/json",
    },
  });

  const text = res.text || "";
  const parsed = parseJsonLoose(text);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Gemini returned non-object extract");
  }
  const raw = parsed as Record<string, unknown>;
  return { extract: normalizeExtract(raw), raw };
}
