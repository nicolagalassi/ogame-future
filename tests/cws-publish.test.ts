import { describe, expect, it } from 'vitest';
import { publish, serviceJwt } from '../scripts/cws-publish.mjs';

// A throwaway RSA key, made with Web Crypto (the tests have no Node types).
const pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
);
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END PRIVATE KEY-----\n`;
const key = { client_email: 'future@example.iam.gserviceaccount.com', private_key: pem, token_uri: 'https://oauth2.googleapis.com/token' };

const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

type Call = { url: string; method: string; body: unknown };
/** A store that answers from a list, in order, and records what it was asked. */
function store(answers: Array<[number, unknown]>) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: { method?: string; body?: unknown } = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body });
    const [status, body] = answers.shift() ?? [500, { error: 'no answer left' }];
    return { ok: status < 300, status, text: async () => JSON.stringify(body) };
  };
  return { calls, fetch };
}
const zip = new Uint8Array([80, 75, 3, 4]);
const base = { key, publisher: 'pub-1', item: 'item-1', zip, version: '1.31.0', wait: async () => {}, log: () => {} };

describe('Chrome Web Store publish', () => {
  it('signs a JWT for the chromewebstore scope that the public key verifies', async () => {
    const [head = '', claims = '', sig = ''] = serviceJwt(key, 1000).split('.');
    expect(JSON.parse(new TextDecoder().decode(fromB64url(claims)))).toEqual({
      iss: key.client_email, scope: 'https://www.googleapis.com/auth/chromewebstore',
      aud: 'https://oauth2.googleapis.com/token', iat: 1000, exp: 1600,
    });
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, fromB64url(sig), new TextEncoder().encode(`${head}.${claims}`));
    expect(ok).toBe(true);
  });

  it('trades the JWT for a token, uploads the zip, then submits it for review', async () => {
    const s = store([
      [200, { access_token: 'tok' }],
      [200, { uploadState: 'SUCCEEDED', crxVersion: '1.31.0' }],
      [200, { state: 'PENDING_REVIEW' }],
    ]);
    expect(await publish({ ...base, fetch: s.fetch })).toBe('PENDING_REVIEW');
    expect(s.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST https://oauth2.googleapis.com/token',
      'POST https://chromewebstore.googleapis.com/upload/v2/publishers/pub-1/items/item-1:upload',
      'POST https://chromewebstore.googleapis.com/v2/publishers/pub-1/items/item-1:publish',
    ]);
    expect(String(s.calls[0]?.body)).toContain('grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer');
    expect(s.calls[1]?.body).toBe(zip);
    expect(s.calls[2]?.body).toBe('{}');
  });

  it('waits on fetchStatus while the upload is in progress', async () => {
    const s = store([
      [200, { access_token: 'tok' }],
      [200, { uploadState: 'IN_PROGRESS' }],
      [200, { lastAsyncUploadState: 'IN_PROGRESS' }],
      [200, { lastAsyncUploadState: 'SUCCEEDED' }],
      [200, { state: 'PENDING_REVIEW' }],
    ]);
    expect(await publish({ ...base, fetch: s.fetch })).toBe('PENDING_REVIEW');
    expect(s.calls.filter((c) => c.url.endsWith(':fetchStatus'))).toHaveLength(2);
  });

  it('stops before publish when the upload fails or the version is not the expected one', async () => {
    const failed = store([[200, { access_token: 'tok' }], [200, { uploadState: 'FAILED' }]]);
    await expect(publish({ ...base, fetch: failed.fetch })).rejects.toThrow(/upload: state FAILED/);
    expect(failed.calls.some((c) => c.url.endsWith(':publish'))).toBe(false);

    const old = store([[200, { access_token: 'tok' }], [200, { uploadState: 'SUCCEEDED', crxVersion: '1.30.1' }]]);
    await expect(publish({ ...base, fetch: old.fetch })).rejects.toThrow(/version 1.30.1, expected 1.31.0/);
  });

  it("reports the store's error message without the token", async () => {
    const s = store([[200, { access_token: 'secret-token' }], [400, { error: { message: 'bad version' } }]]);
    const err = await publish({ ...base, fetch: s.fetch }).catch((e: Error) => e);
    expect(String(err)).toContain('upload: HTTP 400');
    expect(String(err)).toContain('bad version');
    expect(String(err)).not.toContain('secret-token');
  });
});
