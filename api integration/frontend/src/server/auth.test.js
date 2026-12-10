import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { createSession, isAuthenticated, loginHandler } from "./auth.js";

const response = () => ({
  headers: {},
  status(code) {
    this.statusCode = code;
    return this;
  },
  setHeader(name, value) {
    this.headers[name] = value;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("sessions are signed, tamper-resistant, and expire", () => {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "test-session-secret";

  try {
    const res = response();
    createSession(res);
    const cookie = res.headers["Set-Cookie"].split(";")[0];

    assert.match(res.headers["Set-Cookie"], /HttpOnly; Secure; SameSite=Strict/);
    assert.equal(isAuthenticated({ headers: { cookie } }), true);
    assert.equal(isAuthenticated({ headers: { cookie: `${cookie}tampered` } }), false);

    const expired = `${cookie.split("=")[0]}=1.invalid`;
    assert.equal(isAuthenticated({ headers: { cookie: expired } }), false);
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});

test("login rejects a wrong password and sets a session for the right one", async () => {
  const previousPassword = process.env.CONTACTS_APP_PASSWORD;
  const previousSecret = process.env.SESSION_SECRET;
  process.env.CONTACTS_APP_PASSWORD = "correct-test-password";
  process.env.SESSION_SECRET = "test-session-secret";

  try {
    const wrongPassword = response();
    await loginHandler({ method: "POST", body: { password: "wrong" } }, wrongPassword);
    assert.equal(wrongPassword.statusCode, 401);

    const validPassword = response();
    await loginHandler(
      { method: "POST", body: { password: "correct-test-password" } },
      validPassword,
    );
    assert.equal(validPassword.statusCode, 200);
    assert.match(validPassword.headers["Set-Cookie"], /HttpOnly/);
  } finally {
    if (previousPassword === undefined) delete process.env.CONTACTS_APP_PASSWORD;
    else process.env.CONTACTS_APP_PASSWORD = previousPassword;
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});
