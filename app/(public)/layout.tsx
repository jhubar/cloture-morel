import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CookieBanner } from "@/components/legal/CookieBanner";
import { LocalBusinessJsonLd } from "@/components/seo/LocalBusinessJsonLd";

export default function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <LocalBusinessJsonLd />
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-terracotta focus:px-4 focus:py-2 focus:text-white"
      >
        Aller au contenu principal
      </a>
      <Header />
      <main id="contenu-principal" className="min-w-0 flex-1 overflow-x-clip">
        {children}
      </main>
      <Footer />
      <CookieBanner />
    </>
  );
}
