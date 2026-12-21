// Types for ./cws-publish.mjs, so tests/cws-publish.test.ts can import it under strict TypeScript.
export interface ServiceKey { client_email: string; private_key: string; token_uri?: string }
type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: unknown }) => Promise<{
  ok: boolean; status: number; text(): Promise<string>;
}>;
export function serviceJwt(key: ServiceKey, now?: number): string;
export function publish(input: {
  key: ServiceKey; publisher: string; item: string; zip: Uint8Array; version: string; fetch: Fetch;
  wait?: (ms: number) => Promise<void>; log?: (line: string) => void;
}): Promise<string>;
