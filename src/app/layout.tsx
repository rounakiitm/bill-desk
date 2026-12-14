import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bill Desk | Invoice workspace",
  description:
    "Review, organize and export incoming invoices in one workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
