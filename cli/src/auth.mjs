/**
 * Signing the `hooky` command in.
 *
 * Two ways. A key made in Hooky under Settings (HOOKY_API_KEY, or
 * `auth:login --key`), for a machine with no browser. Or the same approval
 * Claude and ChatGPT use: the command registers itself, opens Hooky's consent
 * page, and is handed a token on a loopback address of this machine (OAuth
 * with PKCE; RFC 8252). Nothing is typed into the terminal.
 *
 * What is kept is one file only this user can read.
 */

import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { CliError } from "./cli.mjs";

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
const LOGIN_WAIT_MS = 5 * 60 * 1000;

/** What is kept for this Hooky address, or null. */
export async function saved(io) {
  const all = await io.store.read();
  return all && all.url === io.url ? all : null;
}

export async function forget(io) {
  const kept = await io.store.read();
  if (!kept) return false;
  if (kept.refreshToken && kept.revoke) {
    // Best effort: the sign-in is gone from this machine either way.
    await io
      .fetch(kept.revoke, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: kept.refreshToken, client_id: kept.clientId }), signal: AbortSignal.timeout(10_000) })
      .catch(() => null);
  }
  await io.store.clear();
  return true;
}

const json = async (io, url, init, what) => {
  let response;
  try {
    response = await io.fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new CliError(`Could not reach Hooky at ${io.url}.`, "Check the connection and run `hooky auth:login` again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new CliError(`Hooky would not ${what}${body?.error_description ? `: ${body.error_description}` : ` (it answered ${response.status})`}.`, "Run `hooky auth:login` again. With no browser on this machine, use `hooky auth:login --key hk_...` with a key from Settings in Hooky.");
  return body;
};

const form = (fields) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields) });

/** The token to call with now: the key, or the saved token, renewed when it is about to run out. */
export async function fresh(io, { force = false } = {}) {
  if (io.env.HOOKY_API_KEY) return io.env.HOOKY_API_KEY;
  const kept = await saved(io);
  if (!kept) return null;
  if (kept.key) return kept.key;
  const now = (io.now ?? Date.now)();
  if (!force && kept.accessToken && kept.expiresAt - now > 60_000) return kept.accessToken;
  if (!kept.refreshToken) return null;
  let response;
  try {
    response = await io.fetch(kept.token, { ...form({ grant_type: "refresh_token", refresh_token: kept.refreshToken, client_id: kept.clientId, resource: kept.resource }), signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new CliError(`Could not reach Hooky at ${io.url}.`, "Check the connection and run the command again.");
  }
  const body = await response.json().catch(() => null);
  // Refused: the customer disconnected the command in Hooky, or the sign-in ran out.
  if (!response.ok || !body?.access_token) return null;
  await io.store.write({ ...kept, accessToken: body.access_token, refreshToken: body.refresh_token ?? kept.refreshToken, expiresAt: now + (body.expires_in ?? 3600) * 1000 });
  return body.access_token;
}

/** Waits on a loopback address for Hooky to send the customer back with a code. */
function waitForCode(state) {
  let finish;
  const answer = new Promise((resolve, reject) => (finish = { resolve, reject }));
  const page = (words) => `<!doctype html><meta charset="utf-8"><title>Hooky</title><body style="font:16px system-ui;margin:15vh auto;max-width:28rem;text-align:center"><p>${words}</p>`;
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname !== "/callback") return void response.writeHead(404).end();
    const ok = url.searchParams.get("state") === state && url.searchParams.get("code");
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page(ok ? "Hooky is connected. You can close this tab and go back to the terminal." : "Hooky was not connected. Go back to the terminal."));
    if (ok) finish.resolve(url.searchParams.get("code"));
    else finish.reject(new CliError(url.searchParams.get("error") === "access_denied" ? "Access was not allowed in the browser." : "The answer from the browser was not the one this sign-in was waiting for.", "Run `hooky auth:login` again and choose Allow."));
  });
  const timer = setTimeout(() => finish.reject(new CliError("Nobody approved the sign-in within five minutes.", "Run `hooky auth:login` again, or use `hooky auth:login --key hk_...` with a key from Settings in Hooky.")), LOGIN_WAIT_MS);
  const listening = new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
  const done = () => {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections?.();
  };
  return { listening, answer: answer.finally(done) };
}

export async function login(io, { key, browser = true } = {}) {
  if (key !== undefined) {
    if (!/^hk_[A-Za-z0-9_-]{20,}$/.test(key)) throw new CliError("That does not look like a Hooky key.", "Keys start with hk_ and are made in Hooky under Settings.");
    return io.store.write({ url: io.url, key });
  }

  const server = await json(io, `${io.url}/.well-known/oauth-authorization-server`, {}, "say how to sign in");
  const resource = (await json(io, `${io.url}/.well-known/oauth-protected-resource/api/mcp`, {}, "say how to sign in")).resource ?? `${io.url}/api/mcp`;
  const client = await json(
    io,
    server.registration_endpoint,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Hooky CLI", redirect_uris: ["http://127.0.0.1/callback"], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }) },
    "register this command",
  );

  const verifier = b64(randomBytes(48));
  const state = b64(randomBytes(16));
  const waiting = waitForCode(state);
  const redirect = `http://127.0.0.1:${await waiting.listening}/callback`;
  const page = new URL(server.authorization_endpoint);
  for (const [name, value] of Object.entries({ response_type: "code", client_id: client.client_id, redirect_uri: redirect, code_challenge: b64(createHash("sha256").update(verifier).digest()), code_challenge_method: "S256", state, scope: "hooky", resource })) page.searchParams.set(name, value);

  io.out(`Open this page and choose Allow:\n${page}\n\nWaiting for you in the browser…`);
  if (browser) await io.open(String(page)).catch(() => null);
  const code = await waiting.answer;

  const tokens = await json(io, server.token_endpoint, form({ grant_type: "authorization_code", code, client_id: client.client_id, redirect_uri: redirect, code_verifier: verifier, resource }), "finish the sign-in");
  if (!tokens.access_token) throw new CliError("Hooky did not hand over a sign-in.", "Run `hooky auth:login` again.");
  await io.store.write({
    url: io.url,
    clientId: client.client_id,
    resource,
    token: server.token_endpoint,
    revoke: server.revocation_endpoint ?? null,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    expiresAt: (io.now ?? Date.now)() + (tokens.expires_in ?? 3600) * 1000,
  });
}
