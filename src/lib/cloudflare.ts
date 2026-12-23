import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** True inside a Cloudflare Worker (OpenNext); false on Node (local dev, tests, Vercel). */
export const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/** The subset of an R2 bucket binding this app uses. */
export type Bucket = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
  delete(keys: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
};

type Bindings = { HYPERDRIVE?: { connectionString: string }; IMAGES_BUCKET?: Bucket };

/** The Worker's bindings for the current request, or {} outside Workers. */
export function bindings(): Bindings {
  if (!onWorkers) return {};
  return getCloudflareContext().env as Bindings;
}
