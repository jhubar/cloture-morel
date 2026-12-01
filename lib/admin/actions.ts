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
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyImageOrders } from "@/lib/admin/images";
import { modelToFile } from "@/lib/admin/equestre-model";
import { EquestreConfigError } from "@/lib/equestre-config";
import { PricePatchError } from "@/lib/admin/prices";
import {
  CatalogConflictError,
  GitHubCatalogError,
  MissingGitHubConfigError,
  readRemoteCatalog,
  readRemoteImageOrder,
  readRemoteEquestre,
  writeRemoteCatalog,
  writeRemoteImageOrder,
  writeRemoteEquestre,
} from "@/lib/admin/github-catalog";
import { publishPricesSchema } from "@/lib/validation";

export type AdminActionResult =
  | { ok: true; sha?: string; imageOrderSha?: string; equestreSha?: string }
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
    return { ok: false, message: "Les modifications sont invalides." };
  }

  try {
    const descriptions = parsed.data.descriptions ?? [];
    const dimensions = parsed.data.dimensions ?? [];
    const imageOrders = parsed.data.imageOrders ?? [];
    const hasCatalog =
      parsed.data.changes.length > 0 || descriptions.length > 0 || dimensions.length > 0;
    const hasImages = imageOrders.length > 0;
    const hasEquestre = parsed.data.equestre != null;

    let sha = parsed.data.baseSha;
    let preparedCatalog: { sha: string; catalog: Awaited<ReturnType<typeof readRemoteCatalog>>["catalog"]; count: number } | null = null;
    if (hasCatalog) {
      const remote = await readRemoteCatalog();
      if (remote.sha !== parsed.data.baseSha) {
        return {
          ok: false,
          message: "Le catalogue a été modifié entre-temps, recharge la page.",
        };
      }
      preparedCatalog = {
        sha: remote.sha,
        catalog: applyCatalogPatch(remote.catalog, parsed.data.changes, descriptions, dimensions),
        count: parsed.data.changes.length + descriptions.length + dimensions.length,
      };
    }

    let imageOrderSha = parsed.data.imageOrderSha ?? "";
    let preparedImages: { sha: string | null; galleries: Record<string, string[]> } | null = null;
    if (hasImages) {
      const remoteImages = await readRemoteImageOrder();
      if ((remoteImages.sha ?? "") !== (parsed.data.imageOrderSha ?? "")) {
        return {
          ok: false,
          message: "Les photos ont été modifiées entre-temps, recharge la page.",
        };
      }
      preparedImages = {
        sha: remoteImages.sha,
        galleries: applyImageOrders(remoteImages.galleries, imageOrders),
      };
    }

    let equestreSha = parsed.data.equestreSha ?? "";
    let preparedEquestre: { sha: string | null; file: ReturnType<typeof modelToFile> } | null = null;
    if (hasEquestre && parsed.data.equestre) {
      const remoteEquestre = await readRemoteEquestre();
      if ((remoteEquestre.sha ?? "") !== (parsed.data.equestreSha ?? "")) {
        return {
          ok: false,
          message: "Les clôtures équestres ont été modifiées entre-temps, recharge la page.",
        };
      }
      preparedEquestre = {
        sha: remoteEquestre.sha,
        file: modelToFile(parsed.data.equestre),
      };
    }

    if (preparedCatalog) {
      sha = await writeRemoteCatalog({
        sha: preparedCatalog.sha,
        catalog: preparedCatalog.catalog,
        message: `Catalogue : ${preparedCatalog.count} article${preparedCatalog.count > 1 ? "s" : ""} mis à jour`,
      });
    }
    if (preparedImages) {
      imageOrderSha = await writeRemoteImageOrder({
        sha: preparedImages.sha,
        galleries: preparedImages.galleries,
        message: `Photos : ${imageOrders.length} galerie${imageOrders.length > 1 ? "s" : ""} réordonnée${imageOrders.length > 1 ? "s" : ""}`,
      });
    }
    if (preparedEquestre) {
      equestreSha = await writeRemoteEquestre({
        sha: preparedEquestre.sha,
        file: preparedEquestre.file,
        message: "Clôtures équestres : essences et poteaux mis à jour",
      });
    }

    return { ok: true, sha, imageOrderSha, equestreSha };
  } catch (error) {
    if (error instanceof CatalogConflictError) {
      return { ok: false, message: error.message };
    }
    if (error instanceof PricePatchError || error instanceof EquestreConfigError) {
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
