export type BillStatus = "processing" | "done" | "failed";

export type LineItem = {
  description: string;
  quantity?: number | null;
  unit_price?: number | null;
  amount?: number | null;
};

export type Bill = {
  id: string;
  original_filename: string;
  storage_path: string;
  vendor: string | null;
  bill_date: string | null;
  total_amount: number | null;
  currency: string;
  category: string | null;
  tax_amount: number | null;
  invoice_number: string | null;
  line_items: LineItem[];
  raw_extract: Record<string, unknown> | null;
  status: BillStatus;
  error_message: string | null;
  created_at: string;
};

export type BillExtract = {
  vendor: string | null;
  bill_date: string | null;
  total_amount: number | null;
  currency: string;
  category: string | null;
  tax_amount: number | null;
  invoice_number: string | null;
  line_items: LineItem[];
};
