"use client";

import { useEffect } from "react";
import { PrimaryButton } from "@/components/ui/Button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col bg-sand">
      <div className="mx-auto w-full max-w-xl px-4 py-16">
        <h1 className="font-display text-2xl font-semibold text-forest-dark">
          La page des prix n’a pas pu s’afficher
        </h1>
        <p className="mt-3 text-bark-muted">Réessayez dans un instant.</p>
        <div className="mt-6">
          <PrimaryButton type="button" onClick={reset}>
            Réessayer
          </PrimaryButton>
        </div>
      </div>
    </main>
  );
}
