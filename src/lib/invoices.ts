export type InvoiceStatus = "needs-review" | "approved" | "paid";

export type InvoiceCategory =
  | "Food & supplies"
  | "Equipment"
  | "Utilities"
  | "Travel"
  | "Other";

export type InvoiceLineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type ParsedInvoice = {
  vendor: string;
  invoiceNumber: string;
  invoiceDate: string;
  category: InvoiceCategory;
  subtotal: number;
  tax: number | null;
  total: number;
  currency: string;
  lineItems: InvoiceLineItem[];
};

export type Invoice = ParsedInvoice & {
  id: string;
  status: InvoiceStatus;
  fileName: string;
  createdAt: string;
  logoColor: "lavender" | "peach" | "blue" | "mint" | "yellow" | "rose";
};

export const DEMO_INVOICES: Invoice[] = [
  {
    id: "demo-1",
    vendor: "Chennai Fresh Mart",
    invoiceNumber: "CFM-2026-1184",
    invoiceDate: "2026-12-12",
    category: "Food & supplies",
    subtotal: 18450,
    tax: 922.5,
    total: 19373,
    currency: "INR",
    status: "needs-review",
    fileName: "chennai-fresh-dec.pdf",
    createdAt: "2026-12-12T10:15:00.000Z",
    logoColor: "lavender",
    lineItems: [
      { description: "Basmati rice, 25 kg", quantity: 3, unitPrice: 2800, amount: 8400 },
      { description: "Sunflower oil, 15 L", quantity: 2, unitPrice: 5025, amount: 10050 },
    ],
  },
  {
    id: "demo-2",
    vendor: "Metro Equipment Co.",
    invoiceNumber: "MEC-88931",
    invoiceDate: "2026-12-10",
    category: "Equipment",
    subtotal: 32750,
    tax: 5895,
    total: 38645,
    currency: "INR",
    status: "approved",
    fileName: "kitchen-mixer.jpg",
    createdAt: "2026-12-10T09:30:00.000Z",
    logoColor: "blue",
    lineItems: [
      { description: "Commercial mixer", quantity: 1, unitPrice: 32750, amount: 32750 },
    ],
  },
  {
    id: "demo-3",
    vendor: "A2B Wholesale Foods",
    invoiceNumber: "A2B-26-0447",
    invoiceDate: "2026-12-08",
    category: "Food & supplies",
    subtotal: 8750,
    tax: 437.5,
    total: 9188,
    currency: "INR",
    status: "paid",
    fileName: "a2b-wholesale-0447.png",
    createdAt: "2026-12-08T12:05:00.000Z",
    logoColor: "peach",
    lineItems: [
      { description: "Fresh vegetables assortment", quantity: 1, unitPrice: 5400, amount: 5400 },
      { description: "Dairy and pantry items", quantity: 1, unitPrice: 3350, amount: 3350 },
    ],
  },
  {
    id: "demo-4",
    vendor: "Southern Power & Light",
    invoiceNumber: "SPL-DEC-26091",
    invoiceDate: "2026-12-06",
    category: "Utilities",
    subtotal: 12680,
    tax: 2282,
    total: 14962,
    currency: "INR",
    status: "needs-review",
    fileName: "electricity-december.png",
    createdAt: "2026-12-06T08:45:00.000Z",
    logoColor: "yellow",
    lineItems: [
      { description: "Electricity charges", quantity: 1, unitPrice: 12680, amount: 12680 },
    ],
  },
  {
    id: "demo-5",
    vendor: "QuickServe Packaging",
    invoiceNumber: "QSP-60172",
    invoiceDate: "2026-12-04",
    category: "Food & supplies",
    subtotal: 6420,
    tax: 1156,
    total: 7576,
    currency: "INR",
    status: "approved",
    fileName: "packaging-supplies.pdf",
    createdAt: "2026-12-04T11:25:00.000Z",
    logoColor: "mint",
    lineItems: [
      { description: "Takeaway containers, 500 pcs", quantity: 2, unitPrice: 3210, amount: 6420 },
    ],
  },
  {
    id: "demo-6",
    vendor: "City Gas Services",
    invoiceNumber: "CGS-2026-731",
    invoiceDate: "2026-12-02",
    category: "Utilities",
    subtotal: 4180,
    tax: 752,
    total: 4932,
    currency: "INR",
    status: "paid",
    fileName: "city-gas-731.jpg",
    createdAt: "2026-12-02T07:50:00.000Z",
    logoColor: "rose",
    lineItems: [
      { description: "Commercial LPG refill", quantity: 2, unitPrice: 2090, amount: 4180 },
    ],
  },
];
