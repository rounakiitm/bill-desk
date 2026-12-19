"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:bg-white hover:text-[var(--ink)] disabled:opacity-60"
    >
      {loading ? "…" : "Log out"}
    </button>
  );
}
