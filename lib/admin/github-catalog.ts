import "server-only";

import type { Catalog } from "@/lib/types";
import { decodeCatalogContent } from "@/lib/admin/catalog-codec";
import { serializeCatalog } from "@/lib/admin/prices";

const CATALOG_PATH = "data/catalog.json";

export class CatalogConflictError extends Error {
  constructor() {
    super("Le catalogue a été modifié entre-temps, recharge la page.");
    this.name = "CatalogConflictError";
  }
}

export class MissingGitHubConfigError extends Error {
  constructor() {
    super("La publication n’est pas configurée.");
    this.name = "MissingGitHubConfigError";
  }
}

export class GitHubCatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitHubCatalogError";
  }
}

interface GitHubConfig {
  token: string;
  repository: string;
  branch: string;
}

export function readGitHubConfig(): GitHubConfig {
  const token = process.env.GITHUB_TOKEN?.trim() ?? "";
  const repository = process.env.GITHUB_REPOSITORY?.trim() ?? "";
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  if (!token || !repository || !repository.includes("/")) {
    throw new MissingGitHubConfigError();
  }
  return { token, repository, branch };
}

export interface RemoteCatalog {
  sha: string;
  catalog: Catalog;
}

function githubHeaders(token: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "clotures-morel-admin",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function catalogUrl(config: GitHubConfig): string {
  return `https://api.github.com/repos/${config.repository}/contents/${CATALOG_PATH}`;
}

export async function readRemoteCatalog(): Promise<RemoteCatalog> {
  const config = readGitHubConfig();
  const url = new URL(catalogUrl(config));
  url.searchParams.set("ref", config.branch);

  const response = await fetch(url, {
    headers: githubHeaders(config.token),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture du catalogue impossible (${response.status}).`);
  }

  const body = (await response.json()) as { sha?: string; content?: string };
  if (!body.sha || !body.content) {
    throw new GitHubCatalogError("Réponse GitHub incomplète.");
  }

  return { sha: body.sha, catalog: decodeCatalogContent(body.content) };
}

export async function writeRemoteCatalog(input: {
  sha: string;
  catalog: Catalog;
  message: string;
}): Promise<string> {
  const config = readGitHubConfig();
  const content = Buffer.from(serializeCatalog(input.catalog), "utf8").toString("base64");

  const response = await fetch(catalogUrl(config), {
    method: "PUT",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      message: input.message,
      content,
      sha: input.sha,
      branch: config.branch,
    }),
  });

  if (response.status === 409 || response.status === 422) {
    throw new CatalogConflictError();
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Publication impossible (${response.status}).`);
  }

  const body = (await response.json()) as { content?: { sha?: string } };
  return body.content?.sha ?? "";
}
