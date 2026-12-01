"use server";

import { cookies, headers } from "next/headers";
import {
  ADMIN_COOKIE,
  clearFailures,
  isAdminConfigured,
  isRateLimited,
  readSession,
  registerFailure,
  SESSION_TTL_MS,
  signSession,
  verifyAdminPassword,
} from "@/lib/admin/session";
import { applyPricePatch, PricePatchError } from "@/lib/admin/prices";
import {
  CatalogConflictError,
  GitHubCatalogError,
  MissingGitHubConfigError,
  readRemoteCatalog,
  writeRemoteCatalog,
} from "@/lib/admin/github-catalog";
import { publishPricesSchema } from "@/lib/validation";

export type AdminActionResult =
  | { ok: true; sha?: string }
  | { ok: false; message: string };

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

async function clientIp(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const ip = forwarded.split(",")[0]?.trim();
    if (ip) return ip;
  }
  return headerList.get("x-real-ip")?.trim() || "local";
}

export async function login(password: string): Promise<AdminActionResult> {
  if (!isAdminConfigured()) {
    return { ok: false, message: "Page introuvable." };
  }

  const ip = await clientIp();
  if (isRateLimited(ip)) {
    return {
      ok: false,
      message: "Trop de tentatives. Réessayez dans un quart d’heure.",
    };
  }

  const valid = await verifyAdminPassword(password);
  if (!valid) {
    registerFailure(ip);
    return { ok: false, message: "Mot de passe incorrect." };
  }

  clearFailures(ip);
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, signSession(), cookieOptions());
  return { ok: true };
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}

export async function publishPrices(input: unknown): Promise<AdminActionResult> {
  if (!isAdminConfigured()) {
    return { ok: false, message: "Page introuvable." };
  }

  const jar = await cookies();
  if (!readSession(jar.get(ADMIN_COOKIE)?.value)) {
    return { ok: false, message: "Session expirée. Reconnectez-vous." };
  }

  const parsed = publishPricesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Les prix saisis sont invalides." };
  }

  try {
    const remote = await readRemoteCatalog();
    if (remote.sha !== parsed.data.baseSha) {
      return {
        ok: false,
        message: "Le catalogue a été modifié entre-temps, recharge la page.",
      };
    }

    const next = applyPricePatch(remote.catalog, parsed.data.changes);
    const count = parsed.data.changes.length;
    const sha = await writeRemoteCatalog({
      sha: remote.sha,
      catalog: next,
      message: `Prix : ${count} article${count > 1 ? "s" : ""} mis à jour`,
    });
    return { ok: true, sha };
  } catch (error) {
    if (error instanceof CatalogConflictError) {
      return { ok: false, message: error.message };
    }
    if (error instanceof PricePatchError) {
      return { ok: false, message: error.message };
    }
    if (error instanceof MissingGitHubConfigError) {
      return {
        ok: false,
        message: "La publication n’est pas encore configurée.",
      };
    }
    if (error instanceof GitHubCatalogError) {
      console.error("publishPrices", error.message);
      return { ok: false, message: "Publication impossible, réessayez." };
    }
    console.error("publishPrices");
    return { ok: false, message: "Publication impossible, réessayez." };
  }
}
