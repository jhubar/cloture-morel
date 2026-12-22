import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createPasswordHash,
  isAdminConfigured,
  isLocalAdminOpen,
  isRateLimited,
  readSession,
  registerFailure,
  resetRateLimits,
  SESSION_TTL_MS,
  signSession,
  verifyAdminPassword,
} from "@/lib/admin/session";

const SECRET = "a".repeat(32);

afterEach(() => {
  delete process.env.ADMIN_SESSION_SECRET;
  delete process.env.ADMIN_PASSWORD_HASH;
  resetRateLimits();
});

describe("session admin", () => {
  it("signe un cookie et refuse une signature ou une échéance fausse", () => {
    process.env.ADMIN_SESSION_SECRET = SECRET;
    const now = 1_700_000_000_000;
    const token = signSession(now);
    expect(readSession(token, now + 1_000)).toBe(true);
    expect(readSession(token, now + SESSION_TTL_MS)).toBe(false);

    const [payload, signature] = token.split(".");
    expect(readSession(`${payload}.${signature}x`, now + 1_000)).toBe(false);
    expect(readSession("pas-un-jeton", now)).toBe(false);
  });

  it("n'ouvre l'admin sans mot de passe qu'en développement local", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(isLocalAdminOpen()).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(isLocalAdminOpen()).toBe(false);
    vi.unstubAllEnvs();
  });

  it("reste fermée si le secret est trop court", () => {
    process.env.ADMIN_SESSION_SECRET = "court";
    process.env.ADMIN_PASSWORD_HASH = createPasswordHash("mot-de-passe-long");
    expect(isAdminConfigured()).toBe(false);
    expect(readSession("a.b")).toBe(false);
  });

  it("vérifie le mot de passe avec le hash scrypt", async () => {
    process.env.ADMIN_SESSION_SECRET = SECRET;
    process.env.ADMIN_PASSWORD_HASH = createPasswordHash("mot-de-passe-long");
    expect(isAdminConfigured()).toBe(true);
    expect(await verifyAdminPassword("mot-de-passe-long")).toBe(true);
    expect(await verifyAdminPassword("autre-mot-de-passe")).toBe(false);
  });

  it("bloque après cinq échecs", () => {
    const now = 10_000;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(isRateLimited("203.0.113.4", now)).toBe(false);
      registerFailure("203.0.113.4", now);
    }
    expect(isRateLimited("203.0.113.4", now + 1_000)).toBe(true);
    expect(isRateLimited("203.0.113.4", now + 16 * 60 * 1000)).toBe(false);
    expect(isRateLimited("198.51.100.8", now)).toBe(false);
  });
});
