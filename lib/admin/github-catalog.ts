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
import {
  homeCarouselSlidesOrFallback,
  readHomeCarousel,
  serializeHomeCarouselJson,
  type HomeCarouselSlide,
} from "@/lib/home-carousel";

const CATALOG_PATH = "data/catalog.json";
const IMAGE_ORDER_PATH = "data/image-order.json";
const EQUESTRE_PATH = "data/equestre.json";
const PAGES_PATH = "data/pages.json";
const HOME_CAROUSEL_PATH = "data/home-carousel.json";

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

export interface RemoteHomeCarousel {
  sha: string | null;
  slides: HomeCarouselSlide[];
}

export async function readRemoteHomeCarousel(): Promise<RemoteHomeCarousel> {
  const config = readGitHubConfig();
  const url = new URL(contentUrl(config, HOME_CAROUSEL_PATH));
  url.searchParams.set("ref", config.branch);

  const response = await fetch(url, {
    headers: githubHeaders(config.token),
    cache: "no-store",
  });

  if (response.status === 404) {
    return { sha: null, slides: readHomeCarousel() };
  }
  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture du carrousel impossible (${response.status}).`);
  }

  const payload = (await response.json()) as { sha?: string; content?: string };
  if (!payload.sha || !payload.content) {
    throw new GitHubCatalogError("Réponse GitHub incomplète.");
  }

  const json = Buffer.from(payload.content.replace(/\n/g, ""), "base64").toString("utf8");
  try {
    return { sha: payload.sha, slides: homeCarouselSlidesOrFallback(JSON.parse(json)) };
  } catch {
    return { sha: payload.sha, slides: readHomeCarousel() };
  }
}

interface RemoteFileChange {
  path: string;
  /** Contenu déjà en base64. `null` supprime le fichier. */
  content: string | null;
}

function repoApi(config: GitHubConfig, suffix: string): string {
  return `https://api.github.com/repos/${config.repository}${suffix}`;
}

async function githubFetch(config: GitHubConfig, url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      ...githubHeaders(config.token),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
}

async function githubJson<T>(config: GitHubConfig, url: string, init?: RequestInit): Promise<T> {
  const response = await githubFetch(config, url, init);
  if (!response.ok) {
    throw new GitHubCatalogError(`Publication impossible (${response.status}).`);
  }
  return (await response.json()) as T;
}

async function readContentSha(config: GitHubConfig, path: string): Promise<string | null> {
  const url = new URL(contentUrl(config, path));
  url.searchParams.set("ref", config.branch);
  const response = await githubFetch(config, url.toString());
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new GitHubCatalogError(`Lecture impossible (${response.status}).`);
  }
  const body = (await response.json()) as { sha?: string };
  if (!body.sha) throw new GitHubCatalogError("Réponse GitHub incomplète.");
  return body.sha;
}

function utf8Base64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

/**
 * Un seul commit pour toute la publication.
 * Un commit par photo lançait un déploiement Vercel à chaque fichier, et plusieurs photos se bloquaient.
 */
async function commitRemoteFiles(input: {
  message: string;
  files: RemoteFileChange[];
  expected: Record<string, string | null>;
}): Promise<Record<string, string>> {
  if (input.files.length === 0) return {};
  const config = readGitHubConfig();
  const ref = await githubJson<{ object?: { sha?: string } }>(
    config,
    repoApi(config, `/git/ref/heads/${config.branch}`),
  );
  const parent = ref.object?.sha;
  if (!parent) throw new GitHubCatalogError("Branche GitHub introuvable.");

  for (const [path, sha] of Object.entries(input.expected)) {
    const current = await readContentSha(config, path);
    if (current !== sha) throw new CatalogConflictError();
  }

  const commit = await githubJson<{ tree?: { sha?: string } }>(
    config,
    repoApi(config, `/git/commits/${parent}`),
  );
  const baseTree = commit.tree?.sha;
  if (!baseTree) throw new GitHubCatalogError("Arbre GitHub introuvable.");

  const written: Record<string, string> = {};
  const tree: { path: string; mode: "100644"; type: "blob"; sha: string | null }[] = [];
  for (const file of input.files) {
    if (file.content === null) {
      const current = await readContentSha(config, file.path);
      if (current === null) continue;
      tree.push({ path: file.path, mode: "100644", type: "blob", sha: null });
      continue;
    }
    const blob = await githubJson<{ sha?: string }>(config, repoApi(config, "/git/blobs"), {
      method: "POST",
      body: JSON.stringify({ content: file.content.replace(/\s/g, ""), encoding: "base64" }),
    });
    if (!blob.sha) throw new GitHubCatalogError("Fichier refusé par GitHub.");
    written[file.path] = blob.sha;
    tree.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
  }

  if (tree.length === 0) return written;

  const nextTree = await githubJson<{ sha?: string }>(config, repoApi(config, "/git/trees"), {
    method: "POST",
    body: JSON.stringify({ base_tree: baseTree, tree }),
  });
  if (!nextTree.sha) throw new GitHubCatalogError("Publication impossible.");

  const nextCommit = await githubJson<{ sha?: string }>(config, repoApi(config, "/git/commits"), {
    method: "POST",
    body: JSON.stringify({ message: input.message, tree: nextTree.sha, parents: [parent] }),
  });
  if (!nextCommit.sha) throw new GitHubCatalogError("Publication impossible.");

  const updated = await githubFetch(config, repoApi(config, `/git/refs/heads/${config.branch}`), {
    method: "PATCH",
    body: JSON.stringify({ sha: nextCommit.sha, force: false }),
  });
  if (updated.status === 409 || updated.status === 422) throw new CatalogConflictError();
  if (!updated.ok) {
    throw new GitHubCatalogError(`Publication impossible (${updated.status}).`);
  }

  return written;
}

export interface RemotePublishInput {
  message: string;
  catalog?: { sha: string; catalog: Catalog };
  images?: {
    sha: string | null;
    library: ImageLibrary;
    uploads: { src: string; content: string }[];
    removed: string[];
  };
  equestre?: { sha: string | null; file: EquestreFile };
  pages?: { sha: string | null; file: PageCopyFile };
  homeCarousel?: { sha: string | null; slides: HomeCarouselSlide[] };
  /** Envois hors galerie (carrousel), dans le même commit. */
  uploads?: { src: string; content: string }[];
  removed?: string[];
}

export interface RemotePublishResult {
  catalogSha?: string;
  imageOrderSha?: string;
  equestreSha?: string;
  pagesSha?: string;
  homeCarouselSha?: string;
}

function uniqueUploads(
  uploads: { src: string; content: string }[],
): { src: string; content: string }[] {
  const seen = new Set<string>();
  const next: { src: string; content: string }[] = [];
  for (const upload of uploads) {
    if (seen.has(upload.src)) continue;
    seen.add(upload.src);
    next.push(upload);
  }
  return next;
}

/** Écrit catalogue, photos, pages, carrousel et clôtures équestres dans le même commit. */
export async function publishRemoteChanges(input: RemotePublishInput): Promise<RemotePublishResult> {
  const files: RemoteFileChange[] = [];
  const expected: Record<string, string | null> = {};
  const uploads = uniqueUploads([...(input.images?.uploads ?? []), ...(input.uploads ?? [])]);
  const removed = [...new Set([...(input.images?.removed ?? []), ...(input.removed ?? [])])];

  if (input.catalog) {
    files.push({ path: CATALOG_PATH, content: utf8Base64(serializeCatalog(input.catalog.catalog)) });
    expected[CATALOG_PATH] = input.catalog.sha;
  }
  for (const upload of uploads) {
    const path = `public${upload.src}`;
    files.push({ path, content: upload.content });
    expected[path] = null;
  }
  if (input.images) {
    files.push({
      path: IMAGE_ORDER_PATH,
      content: utf8Base64(serializeImageLibrary(input.images.library)),
    });
    expected[IMAGE_ORDER_PATH] = input.images.sha;
  }
  for (const src of removed) {
    files.push({ path: `public${src}`, content: null });
  }
  if (input.equestre) {
    files.push({ path: EQUESTRE_PATH, content: utf8Base64(serializeEquestreFile(input.equestre.file)) });
    expected[EQUESTRE_PATH] = input.equestre.sha;
  }
  if (input.pages) {
    files.push({ path: PAGES_PATH, content: utf8Base64(serializePageCopy(input.pages.file)) });
    expected[PAGES_PATH] = input.pages.sha;
  }
  if (input.homeCarousel) {
    files.push({
      path: HOME_CAROUSEL_PATH,
      content: utf8Base64(serializeHomeCarouselJson(input.homeCarousel.slides)),
    });
    expected[HOME_CAROUSEL_PATH] = input.homeCarousel.sha;
  }

  const written = await commitRemoteFiles({ message: input.message, files, expected });
  return {
    catalogSha: written[CATALOG_PATH],
    imageOrderSha: written[IMAGE_ORDER_PATH],
    equestreSha: written[EQUESTRE_PATH],
    pagesSha: written[PAGES_PATH],
    homeCarouselSha: written[HOME_CAROUSEL_PATH],
  };
}
