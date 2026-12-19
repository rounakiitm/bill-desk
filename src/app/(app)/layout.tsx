import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-[var(--bg-elevated)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-8">
            <Link href="/" className="font-display text-2xl font-semibold tracking-tight">
              Bill Desk
            </Link>
            <nav className="flex gap-4 text-sm font-medium">
              <Link href="/" className="text-[var(--muted)] hover:text-[var(--ink)]">
                Bills
              </Link>
              <Link href="/upload" className="text-[var(--muted)] hover:text-[var(--ink)]">
                Upload
              </Link>
            </nav>
          </div>
          <LogoutButton />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
