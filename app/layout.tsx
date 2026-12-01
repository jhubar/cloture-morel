import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { isProductionSite } from "@/lib/env";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Vente & pose de clôtures`,
    template: `%s — ${site.name}`,
  },
  description:
    "Clôtures Morel vous accompagne pour l’achat de matériaux de clôture et la pose de vos projets extérieurs. Catalogue, devis matériaux et devis pose en ligne.",
  keywords: [
    "clôtures",
    "piquets acacia",
    "grillage",
    "barrières",
    "pose de clôture",
    "Sprimont",
    "Liège",
  ],
  openGraph: {
    type: "website",
    locale: "fr_BE",
    siteName: site.name,
    title: `${site.name} — Vente & pose de clôtures`,
    description:
      "Achat de matériaux de clôture et pose professionnelle de vos projets extérieurs à Sprimont et en province de Liège.",
    url: site.url,
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} — Vente & pose de clôtures`,
    description:
      "Matériaux de clôture et pose professionnelle à Sprimont, Esneux et Liège.",
  },
  // En staging/preview (et local), on empêche l'indexation via <meta robots>.
  robots: isProductionSite()
    ? { index: true, follow: true }
    : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${inter.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
