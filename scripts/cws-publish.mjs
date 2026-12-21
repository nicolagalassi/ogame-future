// Sends a new version to the Chrome Web Store (.github/workflows/firefox.yml, job "chrome"; docs/PUBLISHING.md).
// Chrome Web Store API v2 with a service account (https://developer.chrome.com/docs/webstore/using-api):
// 1. a JWT signed with the service account's key is exchanged for an access token (scope chromewebstore);
// 2. the zip is uploaded to the existing item; if the store answers IN_PROGRESS, fetchStatus is polled;
// 3. publish submits it for review with the defaults: published as soon as Google approves it, same visibility.
// The uploaded version must match package.json: the store refuses a version that does not grow.
// Usage: CWS_SERVICE_ACCOUNT='<key json>' CWS_PUBLISHER_ID=… CWS_EXTENSION_ID=… node scripts/cws-publish.mjs <zip> <version>
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const API = 'https://chromewebstore.googleapis.com';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

const b64url = (data) => Buffer.from(data).toString('base64url');

/** The signed JWT a service account trades for an access token (Google's JWT bearer grant). */
export function serviceJwt(key, now = Math.floor(Date.now() / 1000)) {
  if (!key?.client_email || !key?.private_key) throw new Error('service account key without client_email or private_key');
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: key.client_email, scope: SCOPE, aud: key.token_uri || TOKEN_URL, iat: now, exp: now + 600,
  }));
  const sign = createSign('RSA-SHA256');
  sign.update(`${head}.${claims}`);
  return `${head}.${claims}.${sign.sign(key.private_key).toString('base64url')}`;
}

/** The answer as JSON, or an error with the store's own message (never the request, which carries the token). */
async function json(res, what) {
  const text = await res.text();
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}

/**
 * Upload and publish. `fetch` and `wait` are passed in so the test runs it without the network.
 * Returns the item's state after publish (PENDING_REVIEW unless Google skips the review).
 */
export async function publish({ key, publisher, item, zip, version, fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log }) {
  if (!publisher || !item) throw new Error('CWS_PUBLISHER_ID and CWS_EXTENSION_ID are required');
  const token = await json(await fetch(key.token_uri || TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: serviceJwt(key) }).toString(),
  }), 'token');
  if (!token.access_token) throw new Error('token: no access_token in the answer');
  const auth = { Authorization: `Bearer ${token.access_token}` };
  const name = `publishers/${encodeURIComponent(publisher)}/items/${encodeURIComponent(item)}`;

  const up = await json(await fetch(`${API}/upload/v2/${name}:upload`, { method: 'POST', headers: auth, body: zip }), 'upload');
  let state = up.uploadState;
  // the reference calls it UPLOAD_IN_PROGRESS in one place and IN_PROGRESS in the enum: both wait
  for (let i = 0; i < 24 && (state === 'IN_PROGRESS' || state === 'UPLOAD_IN_PROGRESS'); i++) {
    await wait(5000);
    state = (await json(await fetch(`${API}/v2/${name}:fetchStatus`, { headers: auth }), 'fetchStatus')).lastAsyncUploadState;
  }
  if (state !== 'SUCCEEDED') throw new Error(`upload: state ${state ?? 'missing'} (${JSON.stringify(up).slice(0, 500)})`);
  if (up.crxVersion && up.crxVersion !== version) throw new Error(`upload: the store read version ${up.crxVersion}, expected ${version}`);
  log(`Uploaded ${version}`);

  const pub = await json(await fetch(`${API}/v2/${name}:publish`, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: '{}',
  }), 'publish');
  for (const w of pub.warningInfo?.warnings ?? []) log(`::warning::Chrome Web Store: ${w.reason}: ${w.description}`);
  log(`Submitted ${version}: ${pub.state}`);
  return pub.state;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [zipPath, version] = process.argv.slice(2);
  if (!zipPath || !version) throw new Error('usage: node scripts/cws-publish.mjs <zip> <version>');
  const raw = process.env.CWS_SERVICE_ACCOUNT;
  if (!raw) throw new Error('CWS_SERVICE_ACCOUNT missing in the chrome environment (docs/PUBLISHING.md)');
  await publish({
    key: JSON.parse(raw), publisher: process.env.CWS_PUBLISHER_ID, item: process.env.CWS_EXTENSION_ID,
    zip: readFileSync(zipPath), version, fetch: globalThis.fetch,
  });
}
