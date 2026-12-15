import "server-only";

import type { Catalog } from "@/lib/types";
import { decodeCatalogContent } from "@/lib/admin/catalog-codec";
import { serializeCatalog } from "@/lib/admin/prices";
import {
  parseImageLibrary,
  serializeImageLibrary,
  type ImageLibrary,
} from "@/lib/image-order";
import { parseEquestreFile, serializeEquestreFile, type EquestreFile } from "@/lib/equestre-config";
import { parsePageCopy, serializePageCopy, type PageCopyFile } from "@/lib/page-copy";

const CATALOG_PATH = "data/catalog.json";
const IMAGE_ORDER_PATH = "data/image-order.json";
const EQUESTRE_PATH = "data/equestre.json";
const PAGES_PATH = "data/pages.json";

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

function contentUrl(config: GitHubConfig, path: string): string {
  return `https://api.github.com/repos/${config.repository}/contents/${path}`;
}

export async function readRemoteCatalog(): Promise<RemoteCatalog> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, CATALOG_PATH));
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

  const response = await fetch(contentUrl(config, CATALOG_PATH), {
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

export interface RemoteImageOrder {
  sha: string | null;
  library: ImageLibrary;
}

export async function readRemoteImageOrder(): Promise<RemoteImageOrder> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, IMAGE_ORDER_PATH));
  url.searchParams.set("ref", config.branch);

  const response = await fetch(url, {
    headers: githubHeaders(config.token),
    cache: "no-store",
  });

  if (response.status === 404) {
    return { sha: null, library: { galleries: {}, added: {}, removed: {}, captions: {} } };
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture des photos impossible (${response.status}).`);
  }

  const body = (await response.json()) as { sha?: string; content?: string };
  if (!body.sha || !body.content) {
    throw new GitHubCatalogError("Réponse GitHub incomplète.");
  }

  const json = Buffer.from(body.content.replace(/\n/g, ""), "base64").toString("utf8");
  return { sha: body.sha, library: parseImageLibrary(json) };
}

export async function writeRemoteImageOrder(input: {
  sha: string | null;
  library: ImageLibrary;
  message: string;
}): Promise<string> {
  const config = readGitHubConfig();
  const content = Buffer.from(serializeImageLibrary(input.library), "utf8").toString("base64");
  const response = await fetch(contentUrl(config, IMAGE_ORDER_PATH), {
    method: "PUT",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      message: input.message,
      content,
      branch: config.branch,
      ...(input.sha ? { sha: input.sha } : {}),
    }),
  });

  if (response.status === 409 || response.status === 422) {
    throw new CatalogConflictError();
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Publication des photos impossible (${response.status}).`);
  }

  const body = (await response.json()) as { content?: { sha?: string } };
  return body.content?.sha ?? "";
}

export async function writeRemoteBinary(path: string, base64: string, message: string): Promise<void> {
  const config = readGitHubConfig();
  const response = await fetch(contentUrl(config, path), {
    method: "PUT",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      message,
      content: base64.replace(/\s/g, ""),
      branch: config.branch,
    }),
  });
  if (!response.ok) {
    throw new GitHubCatalogError(`Envoi de la photo impossible (${response.status}).`);
  }
}

export async function deleteRemoteBinary(path: string, message: string): Promise<void> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, path));
  url.searchParams.set("ref", config.branch);
  const existing = await fetch(url, { headers: githubHeaders(config.token), cache: "no-store" });
  if (existing.status === 404) return;
  if (!existing.ok) {
    throw new GitHubCatalogError(`Lecture de la photo impossible (${existing.status}).`);
  }
  const current = (await existing.json()) as { sha?: string };
  if (!current.sha) return;
  const response = await fetch(contentUrl(config, path), {
    method: "DELETE",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({ message, sha: current.sha, branch: config.branch }),
  });
  if (response.status === 404) return;
  if (!response.ok) {
    throw new GitHubCatalogError(`Suppression de la photo impossible (${response.status}).`);
  }
}

export interface RemoteEquestre {
  sha: string | null;
  file: EquestreFile;
}

export async function readRemoteEquestre(): Promise<RemoteEquestre> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, EQUESTRE_PATH));
  url.searchParams.set("ref", config.branch);

  const response = await fetch(url, {
    headers: githubHeaders(config.token),
    cache: "no-store",
  });

  if (response.status === 404) {
    return { sha: null, file: parseEquestreFile({}) };
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture des clôtures équestres impossible (${response.status}).`);
  }

  const payload = (await response.json()) as { sha?: string; content?: string };
  if (!payload.sha || !payload.content) {
    throw new GitHubCatalogError("Réponse GitHub incomplète.");
  }

  const json = Buffer.from(payload.content.replace(/\n/g, ""), "base64").toString("utf8");
  return { sha: payload.sha, file: parseEquestreFile(JSON.parse(json)) };
}

export async function writeRemoteEquestre(input: {
  sha: string | null;
  file: EquestreFile;
  message: string;
}): Promise<string> {
  const config = readGitHubConfig();
  const content = Buffer.from(serializeEquestreFile(input.file), "utf8").toString("base64");
  const response = await fetch(contentUrl(config, EQUESTRE_PATH), {
    method: "PUT",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      message: input.message,
      content,
      branch: config.branch,
      ...(input.sha ? { sha: input.sha } : {}),
    }),
  });

  if (response.status === 409 || response.status === 422) {
    throw new CatalogConflictError();
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Publication des clôtures équestres impossible (${response.status}).`);
  }

  const written = (await response.json()) as { content?: { sha?: string } };
  return written.content?.sha ?? "";
}

export interface RemotePages {
  sha: string | null;
  file: PageCopyFile;
}

export async function readRemotePages(): Promise<RemotePages> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, PAGES_PATH));
  url.searchParams.set("ref", config.branch);

  const response = await fetch(url, {
    headers: githubHeaders(config.token),
    cache: "no-store",
  });

  if (response.status === 404) {
    return { sha: null, file: parsePageCopy({}) };
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture des pages impossible (${response.status}).`);
  }

  const payload = (await response.json()) as { sha?: string; content?: string };
  if (!payload.sha || !payload.content) {
    throw new GitHubCatalogError("Réponse GitHub incomplète.");
  }

  const json = Buffer.from(payload.content.replace(/\n/g, ""), "base64").toString("utf8");
  return { sha: payload.sha, file: parsePageCopy(JSON.parse(json)) };
}

export async function writeRemotePages(input: {
  sha: string | null;
  file: PageCopyFile;
  message: string;
}): Promise<string> {
  const config = readGitHubConfig();
  const content = Buffer.from(serializePageCopy(input.file), "utf8").toString("base64");
  const response = await fetch(contentUrl(config, PAGES_PATH), {
    method: "PUT",
    headers: {
      ...githubHeaders(config.token),
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      message: input.message,
      content,
      branch: config.branch,
      ...(input.sha ? { sha: input.sha } : {}),
    }),
  });

  if (response.status === 409 || response.status === 422) {
    throw new CatalogConflictError();
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Publication des pages impossible (${response.status}).`);
  }

  const written = (await response.json()) as { content?: { sha?: string } };
  return written.content?.sha ?? "";
}
