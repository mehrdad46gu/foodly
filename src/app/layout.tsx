import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  title: {
    default: "Foodly | مدیریت هوشمند سفارش رستوران",
    template: "%s | Foodly",
  },
  description:
    "منوی دیجیتال و مدیریت سفارش‌های داخل رستوران؛ ساده، سریع و مناسب استفاده با تلفن همراه.",
  applicationName: "Foodly",
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
};

export const viewport: Viewport = {
  themeColor: "#fbf8f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
