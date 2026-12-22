import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { PriceEditor } from "@/components/admin/PriceEditor";
import { loadAdminEditor } from "@/lib/admin/load-editor";
import { ADMIN_COOKIE, isAdminConfigured, isLocalAdminOpen, readSession } from "@/lib/admin/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const metadata: Metadata = {
  title: "Administration",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default async function AdminPage() {
  if (!isAdminConfigured()) notFound();

  const jar = await cookies();
  const authenticated = isLocalAdminOpen() || readSession(jar.get(ADMIN_COOKIE)?.value);

  return (
    <main id="contenu-principal" className="flex min-w-0 flex-1 flex-col bg-sand">
      {authenticated ? <AuthenticatedEditor /> : <LoginForm />}
    </main>
  );
}

async function AuthenticatedEditor() {
  const loaded = await loadAdminEditor();
  if (!loaded.ok) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-16">
        <h1 className="font-display text-3xl font-semibold text-forest-dark">Prix et intitulés</h1>
        <p role="alert" className="mt-4 text-bark-muted">
          {loaded.message}
        </p>
      </div>
    );
  }
  return <PriceEditor data={loaded.data} />;
}
