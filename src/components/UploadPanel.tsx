"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";

type UploadResult = {
  ok: boolean;
  filename?: string;
  error?: string;
  bill?: { id: string; vendor?: string | null; status?: string };
};

export function UploadPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<UploadResult[] | null>(null);
  const [error, setError] = useState("");

  const addFiles = useCallback((list: FileList | File[]) => {
    const next = Array.from(list).filter((f) => {
      const okType = /^image\/(jpeg|jpg|png|webp)$/i.test(f.type);
      const okExt = /\.(jpe?g|png|webp)$/i.test(f.name);
      return okType || okExt;
    });
    setFiles((prev) => {
      const map = new Map(prev.map((f) => [`${f.name}-${f.size}`, f]));
      for (const f of next) map.set(`${f.name}-${f.size}`, f);
      return Array.from(map.values()).slice(0, 20);
    });
    setResults(null);
    setError("");
  }, []);

  async function upload() {
    if (!files.length) {
      setError("Select at least one image");
      return;
    }
    setUploading(true);
    setError("");
    setResults(null);
    try {
      const form = new FormData();
      for (const f of files) form.append("files", f);
      const res = await fetch("/api/bills/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResults(data.results || []);
      setFiles([]);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Upload</h1>
        <p className="mt-1 text-[var(--muted)]">
          Drop one or many bill images — they are stored and extracted automatically.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
          dragging
            ? "border-[var(--accent)] bg-teal-50/40"
            : "border-[var(--line)] bg-[var(--bg-elevated)]"
        }`}
      >
        <p className="font-medium">Drag & drop bill images here</p>
        <p className="mt-1 text-sm text-[var(--muted)]">JPG, PNG, or WebP · up to 20 files</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-4 rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#f7f4ee]"
        >
          Browse files
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
          }}
        />
      </div>

      {files.length > 0 ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-elevated)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">{files.length} file(s) ready</p>
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="text-sm text-[var(--muted)] hover:text-[var(--ink)]"
            >
              Clear
            </button>
          </div>
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {files.map((f) => (
              <li key={`${f.name}-${f.size}`} className="flex justify-between gap-4">
                <span className="truncate">{f.name}</span>
                <span className="shrink-0 text-[var(--muted)]">{(f.size / 1024).toFixed(0)} KB</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={uploading}
            onClick={upload}
            className="mt-4 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {uploading ? "Processing…" : `Upload & extract ${files.length} bill(s)`}
          </button>
        </div>
      ) : null}

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      {results ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-elevated)] p-4">
          <p className="font-semibold">Results</p>
          <ul className="mt-3 space-y-2 text-sm">
            {results.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {r.ok ? (
                    <>
                      <span className="font-medium text-[var(--ok)]">Done</span>
                      {" — "}
                      {r.bill?.vendor || r.filename || r.bill?.id}
                    </>
                  ) : (
                    <>
                      <span className="font-medium text-[var(--danger)]">Failed</span>
                      {" — "}
                      {r.filename}: {r.error}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/" className="mt-4 inline-block text-sm font-semibold text-[var(--accent)] hover:underline">
            View bills dashboard →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
