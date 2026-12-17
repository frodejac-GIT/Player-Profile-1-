import { env } from "@/lib/env";

export interface ReplayStorage {
  /** Short-lived URL to stream a replay video, or null when storage isn't connected. */
  signedUrl(storageKey: string, ttlSeconds?: number): Promise<string | null>;
}

// TODO: S3-compatible adapter (AWS S3, Cloudflare R2, Azure Blob) using presigned GET URLs, EU region.
const mockStorage: ReplayStorage = { async signedUrl() { return null; } };

export function storage(): ReplayStorage { return env().STORAGE_PROVIDER === "mock" ? mockStorage : mockStorage; }
