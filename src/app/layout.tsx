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
            <div className="brand">ACTUS OnRamp</div>
            <nav className="main-nav">
              <Link href="/">Overview</Link>
              <Link href="/upload">Upload</Link>
              <Link href="/mapping">Mapping</Link>
              <Link href="/validate">Validate</Link>
              <Link href="/export">Export</Link>
            </nav>
          </header>
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
