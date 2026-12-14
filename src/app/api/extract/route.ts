import { NextResponse } from "next/server";
import type {
  InvoiceCategory,
  InvoiceLineItem,
  ParsedInvoice,
} from "@/lib/invoices";

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CATEGORIES = new Set<InvoiceCategory>([
  "Food & supplies",
  "Equipment",
  "Utilities",
  "Travel",
  "Other",
]);

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finiteNumber(value: unknown, field: string): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`The extracted ${field} is not a valid amount.`);
  }
  return number;
}

function parseLineItems(value: unknown): InvoiceLineItem[] {
  if (!Array.isArray(value)) {
    throw new Error("The OCR response did not include line items in the expected format.");
  }

  return value.map((item, index) => {
    if (!isRecord(item) || typeof item.description !== "string") {
      throw new Error(`Line item ${index + 1} is missing a description.`);
    }
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Line item ${index + 1} has an invalid quantity.`);
    }
    return {
      description: item.description.trim(),
      quantity,
      unitPrice: finiteNumber(item.unitPrice, `line item ${index + 1} unit price`),
      amount: finiteNumber(item.amount, `line item ${index + 1} amount`),
    };
  });
}

function parseInvoice(value: unknown): ParsedInvoice {
  if (!isRecord(value)) {
    throw new Error("The OCR response was not a valid invoice object.");
  }

  const vendor = typeof value.vendor === "string" ? value.vendor.trim() : "";
  const invoiceNumber =
    typeof value.invoiceNumber === "string" ? value.invoiceNumber.trim() : "";
  const invoiceDate =
    typeof value.invoiceDate === "string" ? value.invoiceDate.trim() : "";
  const parsedDate = new Date(`${invoiceDate}T00:00:00Z`);
  if (
    !vendor ||
    !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== invoiceDate
  ) {
    throw new Error("The vendor or invoice date could not be read. Check the image and try again.");
  }

  if (
    typeof value.category !== "string" ||
    !CATEGORIES.has(value.category as InvoiceCategory)
  ) {
    throw new Error("The invoice category could not be read.");
  }
  const category = value.category as InvoiceCategory;
  const tax =
    value.tax === null || value.tax === undefined
      ? null
      : finiteNumber(value.tax, "tax");

  return {
    vendor,
    invoiceNumber,
    invoiceDate,
    category,
    subtotal: finiteNumber(value.subtotal, "subtotal"),
    tax,
    total: finiteNumber(value.total, "total"),
    currency: "INR",
    lineItems: parseLineItems(value.lineItems),
  };
}

export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.GEMINI_API_KEY) });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OCR is not configured. Add GEMINI_API_KEY to .env.local and restart the app." },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Could not read the upload. Choose an image and try again." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Choose an invoice image to upload." },
      { status: 400 },
    );
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Use a JPG, PNG, or WebP image." },
      { status: 415 },
    );
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Each image must be between 1 byte and 4 MB." },
      { status: 413 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const prompt = [
    "Read this Indian business invoice or bill.",
    "Return only a JSON object with these keys:",
    "vendor, invoiceNumber, invoiceDate (YYYY-MM-DD), category, subtotal, tax, total, lineItems.",
    "category must be one of Food & supplies, Equipment, Utilities, Travel, Other.",
    "Each lineItems entry must have description, quantity, unitPrice, amount.",
    "Use numeric INR amounts without currency symbols. Use null for tax if it is not shown.",
    "Do not guess unreadable values. If the vendor, date, or total cannot be read, use an empty string for that field.",
  ].join(" ");

  let response: Response;
  try {
    response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: file.type,
                    data: bytes.toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Could not connect to Gemini: ${error.message}`
            : "Could not connect to Gemini.",
      },
      { status: 502 },
    );
  }

  const result: GeminiResponse = await response.json().catch(() => ({}));
  if (!response.ok) {
    return NextResponse.json(
      { error: result.error?.message || "Gemini could not process this image." },
      { status: 502 },
    );
  }

  const text = result.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!text) {
    return NextResponse.json(
      { error: "Gemini returned no invoice details. Try a clearer image." },
      { status: 502 },
    );
  }

  try {
    return NextResponse.json({ invoice: parseInvoice(JSON.parse(text)) });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not validate the extracted invoice. Try a clearer image.",
      },
      { status: 422 },
    );
  }
}
