import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  title: {
    default: "Foodly | منوی دیجیتال و مدیریت سفارش کافه",
    template: "%s | Foodly",
  },
  description:
    "منوی دیجیتال با QR اختصاصی میزها و مدیریت سفارش‌های داخل کافه و رستوران؛ طراحی‌شده با اولویت استفاده از تلفن همراه.",
  applicationName: "Foodly",
  keywords: [
    "Foodly",
    "منوی دیجیتال",
    "سفارش با QR",
    "مدیریت کافه",
    "مدیریت رستوران",
    "مدیریت سفارش",
  ],
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "Foodly",
    title: "Foodly | منوی دیجیتال و مدیریت سفارش کافه",
    description:
      "منوی دیجیتال، QR میزها و مدیریت سفارش‌های داخل مجموعه در یک محیط یکپارچه.",
  },
  twitter: {
    card: "summary",
    title: "Foodly | منوی دیجیتال و مدیریت سفارش کافه",
    description:
      "منوی دیجیتال، QR میزها و مدیریت سفارش‌های داخل مجموعه در یک محیط یکپارچه.",
  },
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
