import type { Metadata, Viewport } from "next";
import { Caprasimo, Figtree, Spline_Sans_Mono } from "next/font/google";
import Link from "next/link";
import { NAME } from "@/lib/site";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const capra = Caprasimo({ subsets: ["latin"], weight: "400", variable: "--font-capra" });
const spline = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-spline" });

const description = "Drop in your food label artwork and see likely problems against Great Britain's labelling rules before you print. Your file stays in your browser.";
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = { metadataBase: new URL(host ? `https://${host}` : "http://localhost:3112"), title: { default: `${NAME}: find label mistakes before you print`, template: `%s | ${NAME}` }, description, openGraph: { title: "Find the mistake before the printer does", description, images: ["/og.png"], locale: "en_GB" } };
export const viewport: Viewport = { themeColor: "#c9dc8a" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${figtree.variable} ${capra.variable} ${spline.variable}`}>
      <body>
        <a href="#main" className="btn btn-main fixed left-4 top-2 z-50 -translate-y-24 focus:translate-y-0">Skip to the checker</a>
        <header className="absolute inset-x-0 top-0 z-30">
          <nav aria-label="Main" className="wrap flex flex-wrap items-center gap-x-4 py-4 sm:gap-x-6">
            <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2.5 text-lg font-bold tracking-tight">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="6" fill="none" stroke="var(--color-mark)" strokeWidth="2" /><path d="M11 0v22M0 11h22" stroke="currentColor" strokeWidth="1.2" /></svg>
              {NAME}
            </Link>
            <Link className="inline-flex min-h-11 items-center hover:text-mark" href="/rules">Rules</Link>
            <Link className="inline-flex min-h-11 items-center hover:text-mark" href="/miss-rates">Miss rates</Link>
            <Link className="hidden min-h-11 items-center hover:text-mark sm:inline-flex" href="/#price">Price</Link>
          </nav>
        </header>
        <main id="main" tabIndex={-1} className="outline-none">{children}</main>
        <footer className="bg-mark text-mark-fg">
          <div className="wrap grid gap-4 py-12 sm:grid-cols-2">
            <p className="max-w-[60ch]">A pre-check, not approval and not legal advice. It can miss things, including allergens. The producer named on the pack stays legally responsible, and a competent person must review every label.</p>
            <p className="max-w-[60ch] sm:justify-self-end">Rules quoted from GOV.UK under the Open Government Licence v3.0, and from EUR-Lex. Great Britain, prepacked food only.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
