import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "AI Money Tracker - Smart Expense Tracking with AI",
    template: "%s | AI Money Tracker",
  },
  description:
    "Track expenses, plan budgets, and get AI-powered financial insights. Multi-agent AI assistant, forecasting, debt optimization, and more.",
  keywords: [
    "expense tracker",
    "money tracker",
    "AI finance",
    "budgeting app",
    "personal finance",
    "expense management",
  ],
  authors: [{ name: "AI Money Tracker" }],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "AI Money Tracker",
    title: "AI Money Tracker - Smart Expense Tracking with AI",
    description:
      "Track expenses, plan budgets, and get AI-powered financial insights with our multi-agent assistant.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Money Tracker",
    description:
      "Track expenses, plan budgets, and get AI-powered financial insights.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
