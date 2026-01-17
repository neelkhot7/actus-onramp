import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ACTUS OnRamp",
  description: "Reference onboarding for ACTUS PAM contracts",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} app-body`}>
        <div className="app-shell">
          <header className="app-header">
            <Link href="/" style={{ textDecoration: "none" }}>
              <div className="brand">🚀 ACTUS OnRamp</div>
            </Link>
            <nav className="main-nav">
              <Link href="/">Home</Link>
              <Link href="/docs">Docs</Link>
              <a href="https://www.actusfrf.org/" target="_blank" rel="noopener noreferrer">ACTUS Spec</a>
            </nav>
          </header>
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
