import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { STORE } from "@/lib/constants";
import { Providers } from "./providers";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: true,
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || "http://localhost:3000"),
  title: {
    default: `${STORE.name} | ${STORE.tagline}`,
    template: `%s | ${STORE.name}`,
  },
  description:
    "Paranour à Tétouan — parapharmacie, bien-être et essentiels. Paiement à la livraison au Maroc.",
  keywords: ["paranour", "parapharmacie", "Tétouan", "bien-être", "e-commerce Maroc", "COD"],
  authors: [{ name: STORE.name }],
  robots: "index, follow",
  icons: {
    icon: [{ url: "/favicon.png" }, { url: "/images/logo/logo.png" }],
    apple: [{ url: "/images/logo/logo.png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2f4f44",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${outfit.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
