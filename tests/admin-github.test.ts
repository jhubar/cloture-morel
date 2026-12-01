import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decodeCatalogContent } from "@/lib/admin/catalog-codec";
import {
  CatalogConflictError,
  MissingGitHubConfigError,
  readRemoteCatalog,
  writeRemoteCatalog,
} from "@/lib/admin/github-catalog";
import type { Catalog } from "@/lib/types";

const catalog: Catalog = {
  generatedAt: "2026-01-01T00:00:00.000Z",
  source: "test",
  currency: "EUR",
  taxNote: "HTVA",
  categories: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("decodeCatalogContent", () => {
  it("décode le base64 renvoyé par GitHub, y compris avec des retours à la ligne", () => {
    const encoded = Buffer.from(JSON.stringify(catalog), "utf8").toString("base64");
    const wrapped = encoded.replace(/(.{8})/g, "$1\n");
    expect(decodeCatalogContent(wrapped)).toEqual(catalog);
  });
});

describe("catalogue GitHub", () => {
  it("refuse de lire le dépôt si le jeton manque", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    vi.stubEnv("GITHUB_REPOSITORY", "");
    await expect(readRemoteCatalog()).rejects.toBeInstanceOf(MissingGitHubConfigError);
  });

  it("lit le fichier et publie avec le sha reçu", async () => {
    vi.stubEnv("GITHUB_TOKEN", "token-test");
    vi.stubEnv("GITHUB_REPOSITORY", "acme/clotures");
    vi.stubEnv("GITHUB_BRANCH", "main");
    const content = Buffer.from(JSON.stringify(catalog), "utf8").toString("base64");
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        return new Response(JSON.stringify({ content: { sha: "nouveau" } }), { status: 200 });
      }
      return new Response(JSON.stringify({ sha: "ancien", content }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const remote = await readRemoteCatalog();
    expect(remote.sha).toBe("ancien");
    expect(remote.catalog.currency).toBe("EUR");

    const sha = await writeRemoteCatalog({
      sha: "ancien",
      catalog,
      message: "Prix : 1 article mis à jour",
    });
    expect(sha).toBe("nouveau");

    const put = fetchMock.mock.calls.find((call) => call[1]?.method === "PUT");
    const body = JSON.parse(String(put?.[1]?.body));
    expect(body.sha).toBe("ancien");
    expect(body.branch).toBe("main");
    expect(body.message).toBe("Prix : 1 article mis à jour");
    expect(put?.[1]?.headers).toMatchObject({ Authorization: "Bearer token-test" });
  });

  it("traduit un conflit GitHub sans écraser le fichier", async () => {
    vi.stubEnv("GITHUB_TOKEN", "token-test");
    vi.stubEnv("GITHUB_REPOSITORY", "acme/clotures");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("conflict", { status: 409 })),
    );

    await expect(
      writeRemoteCatalog({ sha: "ancien", catalog, message: "Prix : 1 article mis à jour" }),
    ).rejects.toBeInstanceOf(CatalogConflictError);
  });
});
