import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";
import process from "node:process";

const cookieName = "folio_session";
const sessionLifetime = 60 * 60 * 24 * 7;

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    const error = new Error("Set SESSION_SECRET in the Vercel project environment variables.");
    error.code = "AUTH_CONFIG_MISSING";
    throw error;
  }
  return secret;
}

function signature(expiresAt) {
  return createHmac("sha256", sessionSecret())
    .update(String(expiresAt))
    .digest("base64url");
}

function cookieValue(req) {
  const cookies = req.headers?.cookie?.split(";") ?? [];
  const cookie = cookies.find((part) => part.trim().startsWith(`${cookieName}=`));
  return cookie?.trim().slice(cookieName.length + 1);
}

function writeCookie(res, value, maxAge) {
  res.setHeader(
    "Set-Cookie",
    `${cookieName}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`,
  );
}

export function isAuthenticated(req) {
  const value = cookieValue(req);
  if (!value) return false;

  const [expiresText, receivedSignature] = value.split(".");
  if (!/^\d+$/.test(expiresText ?? "")) return false;

  const expiresAt = Number(expiresText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = Buffer.from(signature(expiresAt));
  const received = Buffer.from(receivedSignature ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function createSession(res) {
  const expiresAt = Math.floor(Date.now() / 1000) + sessionLifetime;
  writeCookie(res, `${expiresAt}.${signature(expiresAt)}`, sessionLifetime);
}

export async function loginHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const expectedPassword = process.env.CONTACTS_APP_PASSWORD;
  if (!expectedPassword) {
    return res.status(503).json({
      success: false,
      message: "Set CONTACTS_APP_PASSWORD in the Vercel project environment variables.",
    });
  }

  try {
    const { password } = req.body ?? {};
    const provided = Buffer.from(typeof password === "string" ? password : "");
    const expected = Buffer.from(expectedPassword);
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return res.status(401).json({ success: false, message: "Incorrect password." });
    }

    createSession(res);
    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.code === "AUTH_CONFIG_MISSING") {
      return res.status(503).json({ success: false, message: error.message });
    }
    console.error("Failed to create session:", error);
    return res.status(500).json({ success: false, message: "Could not sign in." });
  }
}

export async function sessionHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "DELETE") {
    writeCookie(res, "", 0);
    return res.status(200).json({ success: true });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, DELETE");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    return res.status(200).json({ success: true, authenticated: isAuthenticated(req) });
  } catch (error) {
    if (error.code === "AUTH_CONFIG_MISSING") {
      return res.status(503).json({ success: false, message: error.message });
    }
    console.error("Failed to check session:", error);
    return res.status(500).json({ success: false, message: "Could not verify access." });
  }
}
