"use client";

import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Download,
  FileCheck2,
  FileText,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  Plus,
  ReceiptText,
  Search,
  Settings2,
  Upload,
  X,
} from "lucide-react";
import {
  ChangeEvent,
  DragEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DEMO_INVOICES,
  Invoice,
  InvoiceCategory,
  InvoiceStatus,
  ParsedInvoice,
} from "@/lib/invoices";

const STORAGE_KEY = "bill-desk-invoices-v1";
const DEFAULT_INVOICE_SNAPSHOT = JSON.stringify(DEMO_INVOICES);
const STORAGE_ERROR_PREFIX = "__bill-desk-storage-error__:";
const invoiceListeners = new Set<() => void>();
const CATEGORIES: InvoiceCategory[] = [
  "Food & supplies",
  "Equipment",
  "Utilities",
  "Travel",
  "Other",
];

function getInvoiceSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_INVOICE_SNAPSHOT;
  } catch (error) {
    return `${STORAGE_ERROR_PREFIX}${error instanceof Error ? error.message : "Browser storage is unavailable."}`;
  }
}

function getServerInvoiceSnapshot() {
  return DEFAULT_INVOICE_SNAPSHOT;
}

function parseInvoiceSnapshot(snapshot: string): {
  invoices: Invoice[];
  error: string;
} {
  if (snapshot.startsWith(STORAGE_ERROR_PREFIX)) {
    return {
      invoices: DEMO_INVOICES,
      error: snapshot.slice(STORAGE_ERROR_PREFIX.length),
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (
      !Array.isArray(parsed) ||
      parsed.some(
        (invoice) =>
          typeof invoice !== "object" ||
          invoice === null ||
          typeof invoice.id !== "string" ||
          typeof invoice.vendor !== "string" ||
          typeof invoice.total !== "number" ||
          !Array.isArray(invoice.lineItems),
      )
    ) {
      throw new Error("Saved invoice data is not in the expected format.");
    }
    return { invoices: parsed as Invoice[], error: "" };
  } catch (error) {
    return {
      invoices: DEMO_INVOICES,
      error:
        error instanceof Error
          ? error.message
          : "Could not read saved invoices from this browser.",
    };
  }
}

function subscribeToInvoices(onChange: () => void) {
  invoiceListeners.add(onChange);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    invoiceListeners.delete(onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function persistInvoiceUpdate(updater: (current: Invoice[]) => Invoice[]) {
  const current = parseInvoiceSnapshot(getInvoiceSnapshot());
  if (current.error) throw new Error(current.error);
  const next = updater(current.invoices);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  invoiceListeners.forEach((listener) => listener());
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const readableDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

const statusLabel: Record<InvoiceStatus, string> = {
  "needs-review": "Needs review",
  approved: "Approved",
  paid: "Paid",
};

function escapeCsv(value: string | number) {
  const raw = String(value);
  const text = /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

export default function Home() {
  const invoiceSnapshot = useSyncExternalStore(
    subscribeToInvoices,
    getInvoiceSnapshot,
    getServerInvoiceSnapshot,
  );
  const storedInvoiceData = useMemo(
    () => parseInvoiceSnapshot(invoiceSnapshot),
    [invoiceSnapshot],
  );
  const invoices = storedInvoiceData.invoices;
  const [storageWriteError, setStorageWriteError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [notice, setNotice] = useState("");
  const [ocrConfigured, setOcrConfigured] = useState<boolean | null>(null);
  const [ocrStatusError, setOcrStatusError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/extract")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not check the OCR configuration.");
        }
        const result: { configured: boolean } = await response.json();
        setOcrConfigured(result.configured);
        setOcrStatusError("");
      })
      .catch((error: unknown) => {
        setOcrConfigured(false);
        setOcrStatusError(
          error instanceof Error
            ? error.message
            : "Could not check the OCR configuration.",
        );
      });
  }, []);

  function updateInvoices(
    updater: (current: Invoice[]) => Invoice[],
  ): boolean {
    try {
      persistInvoiceUpdate(updater);
      setStorageWriteError("");
      return true;
    } catch (error) {
      setStorageWriteError(
        error instanceof Error
          ? error.message
          : "Could not save invoices in this browser.",
      );
      return false;
    }
  }

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return invoices.filter((invoice) => {
      const matchesSearch =
        !query ||
        invoice.vendor.toLowerCase().includes(query) ||
        invoice.invoiceNumber.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "all" || invoice.status === statusFilter;
      const matchesCategory =
        categoryFilter === "all" || invoice.category === categoryFilter;
      const matchesFrom = !dateFrom || invoice.invoiceDate >= dateFrom;
      const matchesTo = !dateTo || invoice.invoiceDate <= dateTo;
      const matchesMin =
        amountMin === "" || invoice.total >= Number(amountMin);
      const matchesMax =
        amountMax === "" || invoice.total <= Number(amountMax);
      return (
        matchesSearch &&
        matchesStatus &&
        matchesCategory &&
        matchesFrom &&
        matchesTo &&
        matchesMin &&
        matchesMax
      );
    });
  }, [
    amountMax,
    amountMin,
    categoryFilter,
    dateFrom,
    dateTo,
    invoices,
    search,
    statusFilter,
  ]);

  const totals = useMemo(
    () => ({
      amount: invoices.reduce((sum, invoice) => sum + invoice.total, 0),
      review: invoices.filter((invoice) => invoice.status === "needs-review")
        .length,
      approved: invoices.filter((invoice) => invoice.status === "approved")
        .length,
      paid: invoices.filter((invoice) => invoice.status === "paid").length,
    }),
    [invoices],
  );

  const activeFilterCount = [
    statusFilter !== "all",
    categoryFilter !== "all",
    dateFrom !== "",
    dateTo !== "",
    amountMin !== "",
    amountMax !== "",
  ].filter(Boolean).length;

  function updateStatus(id: string, status: InvoiceStatus) {
    updateInvoices((current) =>
      current.map((invoice) =>
        invoice.id === id ? { ...invoice, status } : invoice,
      ),
    );
  }

  function exportCsv() {
    const rows = [
      [
        "Vendor",
        "Invoice number",
        "Invoice date",
        "Category",
        "Amount (INR)",
        "Status",
        "File",
      ],
      ...filteredInvoices.map((invoice) => [
        invoice.vendor,
        invoice.invoiceNumber,
        invoice.invoiceDate,
        invoice.category,
        invoice.total,
        statusLabel[invoice.status],
        invoice.fileName,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "bill-desk-invoices.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function processFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;
    setUploadError("");
    setNotice("");

    const invalidFiles = files.filter(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 4 * 1024 * 1024,
    );
    if (invalidFiles.length) {
      setUploadError(
        `${invalidFiles.map((file) => file.name).join(", ")}: use JPG, PNG, or WebP images up to 4 MB each.`,
      );
      return;
    }

    setProcessing(true);
    const failures: string[] = [];
    let completed = 0;

    for (const [index, file] of files.entries()) {
      setProgress(`Reading ${index + 1} of ${files.length}: ${file.name}`);
      const formData = new FormData();
      formData.set("file", file);

      try {
        const response = await fetch("/api/extract", {
          method: "POST",
          body: formData,
        });
        const result: { invoice?: ParsedInvoice; error?: string } =
          await response.json();
        if (!response.ok || !result.invoice) {
          throw new Error(result.error || "Invoice extraction failed.");
        }

        const extracted = result.invoice;
        const invoice: Invoice = {
          ...extracted,
          id: crypto.randomUUID(),
          status: "needs-review",
          fileName: file.name,
          createdAt: new Date().toISOString(),
          logoColor: "lavender",
        };
        if (!updateInvoices((current) => [invoice, ...current])) {
          throw new Error("The extracted invoice could not be saved in this browser.");
        }
        completed += 1;
      } catch (error) {
        failures.push(
          `${file.name}: ${error instanceof Error ? error.message : "Extraction failed."}`,
        );
      }
    }

    setProcessing(false);
    setProgress("");
    if (failures.length) {
      setUploadError(failures.join(" "));
    }
    if (completed) {
      setNotice(
        `${completed} invoice${completed === 1 ? "" : "s"} extracted and added for review.`,
      );
    }
    if (!failures.length) {
      setUploadOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) void processFiles(event.target.files);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void processFiles(event.dataTransfer.files);
  }

  function clearFilters() {
    setStatusFilter("all");
    setCategoryFilter("all");
    setDateFrom("");
    setDateTo("");
    setAmountMin("");
    setAmountMax("");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Bill Desk home">
          <span className="brand-mark">
            <ReceiptText size={21} strokeWidth={2.2} />
          </span>
          <span>
            <strong>bill desk</strong>
            <small>INVOICE WORKSPACE</small>
          </span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <button className="workspace-switcher">
          <span className="workspace-avatar">B</span>
          <span className="workspace-copy">
            <strong>Basil Bites</strong>
            <small>Operations team</small>
          </span>
          <ChevronDown size={16} />
        </button>

        <div className="nav-label">MENU</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#overview">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </a>
          <a className="nav-item" href="#invoices">
            <FileText size={18} />
            <span>Invoices</span>
            <span className="nav-count">{invoices.length}</span>
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon">
              <CircleHelp size={17} />
            </span>
            <div>
              <strong>Need a hand?</strong>
              <p>Get help with your workspace.</p>
            </div>
            <ChevronDown size={15} />
          </div>
          <button className="profile-button">
            <span className="profile-avatar">RS</span>
            <span className="profile-copy">
              <strong>Rounak Singh</strong>
              <small>Workspace owner</small>
            </span>
            <Settings2 size={17} />
          </button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>Overview</strong>
          </div>
          <div className="topbar-actions">
            <div className="topbar-search">
              <Search size={16} />
              <input
                aria-label="Search invoices"
                placeholder="Search anything..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button notification-button" aria-label="Notifications">
              <Bell size={18} />
              <span />
            </button>
            <span className="topbar-avatar">RS</span>
          </div>
        </header>

        <div className="content" id="overview">
          <div className="page-heading">
            <div>
              <div className="eyebrow">INVOICE WORKSPACE</div>
              <h1>Good morning, Rounak <span>✦</span></h1>
              <p>Here&apos;s what&apos;s happening with your invoices today.</p>
            </div>
            <button
              className="primary-button"
              onClick={() => {
                setUploadError("");
                setNotice("");
                setUploadOpen(true);
              }}
            >
              <Plus size={18} />
              Upload invoices
            </button>
          </div>

          <div className="notice-row">
            <span className={`connection-pill ${ocrConfigured ? "ready" : "setup"}`}>
              <span className="connection-dot" />
              {ocrConfigured === null
                ? "Checking OCR setup"
                : ocrStatusError
                  ? "OCR status unavailable"
                  : ocrConfigured
                  ? "Gemini OCR ready"
                  : "OCR setup required"}
            </span>
            <span className="demo-data-pill">Sample invoices</span>
            <span className="local-storage-note">Demo data saves in this browser</span>
          </div>

          {(storedInvoiceData.error || storageWriteError) && (
            <div className="inline-alert" role="alert">
              {storedInvoiceData.error || storageWriteError}
            </div>
          )}
          {ocrStatusError && (
            <div className="inline-alert" role="alert">
              {ocrStatusError}
            </div>
          )}
          {notice && (
            <div className="inline-success" role="status">
              <Check size={16} />
              {notice}
            </div>
          )}

          <section className="stats-grid" aria-label="Invoice summary">
            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Total invoice value</span>
                <span className="stat-icon purple">
                  <ReceiptText size={18} />
                </span>
              </div>
              <div className="stat-value">{money(totals.amount)}</div>
              <div className="stat-foot">
                <span>{invoices.length} invoices in this workspace</span>
              </div>
              <div className="mini-bars" aria-hidden="true">
                {[28, 42, 34, 56, 45, 70, 53, 78, 61, 88, 69, 100].map(
                  (height, index) => (
                    <i key={index} style={{ height: `${height}%` }} />
                  ),
                )}
              </div>
            </article>
            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Awaiting review</span>
                <span className="stat-icon amber">
                  <Clock3 size={18} />
                </span>
              </div>
              <div className="stat-value">{totals.review}</div>
              <div className="stat-foot">
                <span className="stat-emphasis">Needs your attention</span>
              </div>
              <div className="stat-progress">
                <span style={{ width: `${Math.min(totals.review * 16, 100)}%` }} />
              </div>
            </article>
            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Approved</span>
                <span className="stat-icon blue">
                  <FileCheck2 size={18} />
                </span>
              </div>
              <div className="stat-value">{totals.approved}</div>
              <div className="stat-foot">
                <span>Ready for payment</span>
              </div>
              <div className="stat-progress blue-progress">
                <span style={{ width: `${Math.min(totals.approved * 16, 100)}%` }} />
              </div>
            </article>
            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Paid invoices</span>
                <span className="stat-icon green">
                  <Check size={18} />
                </span>
              </div>
              <div className="stat-value">{totals.paid}</div>
              <div className="stat-foot">
                <span>Marked as settled</span>
              </div>
              <div className="stat-progress green-progress">
                <span style={{ width: `${Math.min(totals.paid * 16, 100)}%` }} />
              </div>
            </article>
          </section>

          <section className="invoice-section" id="invoices">
            <div className="section-heading">
              <div>
                <div className="section-title-row">
                  <h2>Recent invoices</h2>
                  <span className="total-badge">{invoices.length} total</span>
                </div>
                <p>Track, review and manage your incoming bills.</p>
              </div>
              <div className="section-actions">
                <button
                  className={`secondary-button ${filtersOpen ? "selected" : ""}`}
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <Filter size={16} />
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="filter-count">{activeFilterCount}</span>
                  )}
                </button>
                <button className="secondary-button" onClick={exportCsv}>
                  <Download size={16} />
                  Export
                </button>
                <button
                  className="primary-button compact"
                  onClick={() => setUploadOpen(true)}
                >
                  <Upload size={16} />
                  Upload
                </button>
              </div>
            </div>

            <div className="table-toolbar">
              <label className="table-search">
                <Search size={16} />
                <input
                  placeholder="Search by vendor or invoice number..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <button
                className="toolbar-dropdown"
                onClick={() => setStatusFilter("all")}
                aria-label="Show all statuses"
              >
                <span className="toolbar-dot" />
                {statusFilter === "all" ? "All status" : statusLabel[statusFilter as InvoiceStatus]}
                <ChevronDown size={15} />
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="all">All status</option>
                  <option value="needs-review">Needs review</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid</option>
                </select>
              </button>
              <button
                className="toolbar-dropdown category-dropdown"
                aria-label="Filter by category"
              >
                <span>{categoryFilter === "all" ? "All categories" : categoryFilter}</span>
                <ChevronDown size={15} />
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  <option value="all">All categories</option>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </button>
            </div>

            {filtersOpen && (
              <div className="advanced-filters">
                <label>
                  <span>Invoice date from</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(event) => setDateFrom(event.target.value)}
                  />
                </label>
                <label>
                  <span>Invoice date to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(event) => setDateTo(event.target.value)}
                  />
                </label>
                <label>
                  <span>Minimum amount</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="₹0"
                    value={amountMin}
                    onChange={(event) => setAmountMin(event.target.value)}
                  />
                </label>
                <label>
                  <span>Maximum amount</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="No limit"
                    value={amountMax}
                    onChange={(event) => setAmountMax(event.target.value)}
                  />
                </label>
                <button className="clear-filters" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            )}

            <div className="invoice-table-wrap">
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>
                      <span className="th-content">Vendor</span>
                    </th>
                    <th>Invoice date</th>
                    <th>Category</th>
                    <th className="amount-heading">Amount</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((invoice) => (
                    <InvoiceRow
                      key={invoice.id}
                      invoice={invoice}
                      onStatusChange={updateStatus}
                    />
                  ))}
                </tbody>
              </table>
              {filteredInvoices.length === 0 && (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Search size={20} />
                  </span>
                  <strong>No invoices found</strong>
                  <span>Try changing your search or filters.</span>
                  <button onClick={clearFilters}>Clear filters</button>
                </div>
              )}
            </div>
            <div className="table-footer">
              <span>
                Showing <strong>{filteredInvoices.length}</strong> of{" "}
                <strong>{invoices.length}</strong> invoices
              </span>
              <div className="pagination">
                <button disabled aria-label="Previous page">
                  ‹
                </button>
                <button className="page-current">1</button>
                <button disabled aria-label="Next page">
                  ›
                </button>
              </div>
            </div>
          </section>

          <footer className="page-footer">
            <span>Bill Desk <span className="footer-dot">·</span> Invoice workspace</span>
            <span>Data is stored locally in this browser for this MVP.</span>
          </footer>
        </div>
      </section>

      {uploadOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !processing) {
              setUploadOpen(false);
            }
          }}
        >
          <section
            className="upload-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-title"
          >
            <div className="modal-heading">
              <div>
                <span className="modal-icon">
                  <ReceiptText size={20} />
                </span>
                <h2 id="upload-title">Upload invoices</h2>
                <p>Add bill images and let Gemini extract the details.</p>
              </div>
              <button
                className="icon-button"
                onClick={() => setUploadOpen(false)}
                disabled={processing}
                aria-label="Close upload dialog"
              >
                <X size={19} />
              </button>
            </div>

            <div
              className={`dropzone ${dragging ? "dragging" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  fileInputRef.current?.click();
                }
              }}
            >
              <span className="dropzone-icon">
                {processing ? (
                  <LoaderCircle className="spin" size={23} />
                ) : (
                  <Upload size={22} />
                )}
              </span>
              <strong>
                {processing ? progress : "Drop your bill images here"}
              </strong>
              {!processing && (
                <>
                  <span>or <b>browse files</b> from your computer</span>
                  <small>JPG, PNG or WebP · up to 4 MB each · multiple files supported</small>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={handleFileInput}
                disabled={processing}
              />
            </div>

            {ocrConfigured === false && !ocrStatusError && (
              <div className="setup-callout">
                <span className="callout-dot" />
                <span>
                  Add <code>GEMINI_API_KEY</code> to <code>.env.local</code> to enable OCR.
                </span>
              </div>
            )}
            {uploadError && (
              <div className="upload-error" role="alert">
                {uploadError}
              </div>
            )}
            <div className="privacy-note">
              <CalendarDays size={15} />
              Uploaded images are sent to Google Gemini for extraction. Review extracted values before approval.
            </div>
            <div className="modal-footer">
              <button
                className="secondary-button"
                onClick={() => setUploadOpen(false)}
                disabled={processing}
              >
                Cancel
              </button>
              <button
                className="primary-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing}
              >
                <Plus size={17} />
                Choose images
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function InvoiceRow({
  invoice,
  onStatusChange,
}: {
  invoice: Invoice;
  onStatusChange: (id: string, status: InvoiceStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const initials = invoice.vendor
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <>
      <tr className="invoice-row">
        <td>
          <button
            className="vendor-cell"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
          >
            <span className={`vendor-logo ${invoice.logoColor}`}>{initials}</span>
            <span className="vendor-details">
              <strong>{invoice.vendor}</strong>
              <small>#{invoice.invoiceNumber}</small>
            </span>
          </button>
        </td>
        <td>
          <div className="date-cell">
            <strong>{readableDate(invoice.invoiceDate)}</strong>
            <small>{invoice.fileName}</small>
          </div>
        </td>
        <td>
          <span className="category-tag">{invoice.category}</span>
        </td>
        <td className="amount-cell">{money(invoice.total)}</td>
        <td>
          <label className={`status-pill ${invoice.status}`}>
            <span className="status-indicator" />
            {statusLabel[invoice.status]}
            <ChevronDown size={13} />
            <select
              aria-label={`Change status for ${invoice.vendor}`}
              value={invoice.status}
              onChange={(event) =>
                onStatusChange(invoice.id, event.target.value as InvoiceStatus)
              }
            >
              <option value="needs-review">Needs review</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
            </select>
          </label>
        </td>
        <td>
          <button
            className="row-more"
            onClick={() => setExpanded((current) => !current)}
            aria-label={`Toggle details for ${invoice.vendor}`}
          >
            <ChevronDown size={17} className={expanded ? "rotated" : ""} />
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="detail-row">
          <td colSpan={6}>
            <div className="line-items">
              <div className="line-items-heading">
                <span>Extracted line items</span>
                <span>
                  Subtotal {money(invoice.subtotal)} <i /> Tax{" "}
                  {invoice.tax === null ? "—" : money(invoice.tax)}
                </span>
              </div>
              {invoice.lineItems.length ? (
                invoice.lineItems.map((item, index) => (
                  <div className="line-item" key={`${invoice.id}-${index}`}>
                    <span>{item.description}</span>
                    <span>
                      {item.quantity} × {money(item.unitPrice)}
                    </span>
                    <strong>{money(item.amount)}</strong>
                  </div>
                ))
              ) : (
                <div className="line-item">
                  <span>No line items were detected.</span>
                  <span />
                  <strong>Review invoice</strong>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
