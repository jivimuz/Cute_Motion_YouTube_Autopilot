import fs from "node:fs";
import path from "node:path";
import { google } from "googleapis";
import type { OAuth2Client } from "google-auth-library";

const DATA_DIR = path.resolve(process.cwd(), "data");
const TOKEN_PATH = path.join(DATA_DIR, "youtube-token.json");
const CREDENTIALS_PATH = path.join(DATA_DIR, "youtube-credentials.json");

const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube"];

interface StoredCredentials {
  client_id: string;
  client_secret: string;
}

function loadCredentials(): StoredCredentials {
  if (process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return {
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID,
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    };
  }
  if (fs.existsSync(CREDENTIALS_PATH)) {
    return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf-8"));
  }
  throw new Error(
    `No Google OAuth client found. Create a Google Cloud project with the YouTube Data API v3 enabled, ` +
      `create an OAuth client (type "TVs and Limited Input devices" works well for this device-code flow), and either:\n` +
      `  - set GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET env vars, or\n` +
      `  - write { "client_id": "...", "client_secret": "..." } to ${CREDENTIALS_PATH} (gitignored)`
  );
}

/**
 * OAuth 2.0 Device Authorization Grant (the "TV and limited-input device"
 * flow): no redirect URI needed, which suits a headless cloud container.
 * The user opens a short URL on ANY device and enters a code; this process
 * polls Google until they approve.
 */
export async function runDeviceAuthFlow(): Promise<void> {
  const { client_id, client_secret } = loadCredentials();

  const deviceCodeRes = await fetch("https://oauth2.googleapis.com/device/code", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id, scope: SCOPES.join(" ") }),
  });
  if (!deviceCodeRes.ok) {
    throw new Error(`device code request failed: ${deviceCodeRes.status} ${await deviceCodeRes.text()}`);
  }
  const deviceCode = (await deviceCodeRes.json()) as {
    device_code: string;
    user_code: string;
    verification_url: string;
    expires_in: number;
    interval: number;
  };

  console.log(`\nOpen this URL on any device and sign in:\n  ${deviceCode.verification_url}`);
  console.log(`Enter this code when prompted:\n  ${deviceCode.user_code}\n`);
  console.log("Waiting for approval...");

  const deadline = Date.now() + deviceCode.expires_in * 1000;
  const intervalMs = Math.max(2000, deviceCode.interval * 1000);

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id,
        client_secret,
        device_code: deviceCode.device_code,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      }),
    });
    const body = (await tokenRes.json()) as any;
    if (tokenRes.ok) {
      if (typeof body.expires_in === "number") {
        body.expiry_date = Date.now() + body.expires_in * 1000;
      }
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(TOKEN_PATH, JSON.stringify(body, null, 2));
      console.log(`Authorized. Token saved to ${TOKEN_PATH}`);
      return;
    }
    if (body.error && body.error !== "authorization_pending" && body.error !== "slow_down") {
      throw new Error(`device auth failed: ${body.error} ${body.error_description ?? ""}`);
    }
  }
  throw new Error("device authorization timed out - run youtube-device-auth again");
}

export function getAuthorizedClient(): OAuth2Client {
  if (!fs.existsSync(TOKEN_PATH)) {
    throw new Error(`No YouTube token found at ${TOKEN_PATH}. Run: cutemotion youtube-device-auth`);
  }
  const { client_id, client_secret } = loadCredentials();
  const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
  if (typeof token.expiry_date !== "number") {
    // Older tokens saved before expiry_date was tracked - force an immediate
    // refresh instead of letting the client reuse a possibly-stale access_token.
    token.expiry_date = Date.now() - 1;
  }
  const oauth2Client = new google.auth.OAuth2(client_id, client_secret);
  oauth2Client.setCredentials(token);
  oauth2Client.on("tokens", (newTokens) => {
    const merged = { ...token, ...newTokens };
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2));
  });
  return oauth2Client;
}

export function hasStoredToken(): boolean {
  return fs.existsSync(TOKEN_PATH);
}
