import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import PwaRegister from "@/components/pwa-register";
import { TawkChat } from "@/components/TawkChat";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://agency-reports.vercel.app"),
  title: {
    default: "Agency Reports — Automated Client Reporting for Agencies",
    template: "%s | Agency Reports",
  },
  description:
    "Auto-sync Meta Ads, GA4, Facebook & Instagram into professional white-label client reports. Built by marketers, for agencies. US-based, trusted globally.",
  appleWebApp: { capable: true, title: "Agency Reports", statusBarStyle: "default" },
  other: { "mobile-web-app-capable": "yes" },
  icons: {
    icon: [
      { url: "/favicon/favicon.ico" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/favicon/site.webmanifest",
  openGraph: {
    title: "Agency Reports — Automated Client Reporting",
    description:
      "Stop losing Fridays to Excel. Auto-sync Meta Ads + GA4 into white-label reports in minutes.",
    url: "https://agency-reports.vercel.app",
    siteName: "Agency Reports",
    images: [
      {
        url: "/og",
        width: 1200,
        height: 630,
        alt: "Agency Reports — Automated Client Reporting for Agencies",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Agency Reports — Automated Client Reporting",
    description: "Auto-sync Meta Ads + GA4 into white-label reports.",
    images: ["/og"],
  },
};

export const viewport: Viewport = { themeColor: "#2563eb", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {children}
        </ThemeProvider>
        <PwaRegister />
        <TawkChat />
      </body>
    </html>
  );
}
