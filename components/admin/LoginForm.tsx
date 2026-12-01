"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/admin/actions";
import { PrimaryButton } from "@/components/ui/Button";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3.5 py-2.5 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await login(password);
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPassword("");
    router.refresh();
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <h1 className="font-display text-3xl font-semibold text-forest-dark">Prix du catalogue</h1>
      <p className="mt-2 text-bark-muted">Réservé à Clôtures Morel.</p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-forest-dark">
            Mot de passe
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={fieldClass}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-terracotta">
            {error}
          </p>
        )}
        <PrimaryButton type="submit" disabled={pending}>
          {pending ? "Vérification…" : "Entrer"}
        </PrimaryButton>
      </form>
    </div>
  );
}
