import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decodeCatalogContent } from "@/lib/admin/catalog-codec";
import {
  CatalogConflictError,
  MissingGitHubConfigError,
  publishRemoteChanges,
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

  it("publie plusieurs photos dans un seul commit", async () => {
    vi.stubEnv("GITHUB_TOKEN", "token-test");
    vi.stubEnv("GITHUB_REPOSITORY", "acme/clotures");
    vi.stubEnv("GITHUB_BRANCH", "main");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url);
      if (path.includes("/git/ref/heads/main") && init?.method !== "PATCH") {
        return new Response(JSON.stringify({ object: { sha: "commit-parent" } }), { status: 200 });
      }
      if (path.includes("/contents/") && (!init?.method || init.method === "GET")) {
        if (path.includes("photo-a.jpg") || path.includes("photo-b.jpg")) {
          return new Response("missing", { status: 404 });
        }
        return new Response(JSON.stringify({ sha: "ordre-ancien" }), { status: 200 });
      }
      if (path.endsWith("/git/commits/commit-parent")) {
        return new Response(JSON.stringify({ tree: { sha: "arbre-ancien" } }), { status: 200 });
      }
      if (path.endsWith("/git/blobs")) {
        return new Response(JSON.stringify({ sha: `blob-${fetchMock.mock.calls.length}` }), { status: 201 });
      }
      if (path.endsWith("/git/trees")) {
        return new Response(JSON.stringify({ sha: "arbre-nouveau" }), { status: 201 });
      }
      if (path.endsWith("/git/commits")) {
        return new Response(JSON.stringify({ sha: "commit-nouveau" }), { status: 201 });
      }
      if (path.includes("/git/refs/heads/main")) {
        return new Response(JSON.stringify({ object: { sha: "commit-nouveau" } }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const written = await publishRemoteChanges({
      message: "Photos : 2 galeries mises à jour",
      images: {
        sha: "ordre-ancien",
        library: { galleries: {}, added: {}, removed: {}, captions: {} },
        uploads: [
          { src: "/images/admin/a/photo-a.jpg", content: "YWJjZA==" },
          { src: "/images/admin/b/photo-b.jpg", content: "ZWZnaA==" },
        ],
        removed: [],
      },
    });

    expect(written.imageOrderSha).toBeTruthy();
    const refUpdates = fetchMock.mock.calls.filter((call) => String(call[0]).includes("/git/refs/heads/main"));
    expect(refUpdates).toHaveLength(1);
    const treeCall = fetchMock.mock.calls.find((call) => String(call[0]).endsWith("/git/trees"));
    const treeBody = JSON.parse(String(treeCall?.[1]?.body));
    expect(treeBody.tree).toHaveLength(3);
    expect(fetchMock.mock.calls.filter((call) => call[1]?.method === "PUT")).toHaveLength(0);
  });

  it("n'écrase pas les photos si le fichier a changé entre-temps", async () => {
    vi.stubEnv("GITHUB_TOKEN", "token-test");
    vi.stubEnv("GITHUB_REPOSITORY", "acme/clotures");
    vi.stubEnv("GITHUB_BRANCH", "main");
    const fetchMock = vi.fn(async (url: string) => {
      const path = String(url);
      if (path.includes("/git/ref/heads/main")) {
        return new Response(JSON.stringify({ object: { sha: "commit-parent" } }), { status: 200 });
      }
      if (path.includes("/contents/")) {
        return new Response(JSON.stringify({ sha: "ordre-nouveau" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      publishRemoteChanges({
        message: "Photos : 1 galerie mise à jour",
        images: {
          sha: "ordre-ancien",
          library: { galleries: {}, added: {}, removed: {}, captions: {} },
          uploads: [],
          removed: [],
        },
      }),
    ).rejects.toBeInstanceOf(CatalogConflictError);

    expect(fetchMock.mock.calls.some((call) => String(call[0]).includes("/git/refs/"))).toBe(false);
  });
});
