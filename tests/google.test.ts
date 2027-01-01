import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { generateKeyPair, SignJWT } from "jose";
import {
  newNonce,
  googleIdentity,
  issueSession,
  readSession,
} from "../lib/google-auth";
import { NextRequest } from "next/server";
import { POST, DELETE } from "../app/api/account/route";

const config = {
  secret: randomBytes(32),
  clientId: "scopelock.apps.googleusercontent.com",
};
const user = { sub: "123456789", email: "owner@example.org" };
test("Google sign-in validates the audience, nonce, issuer, email and time", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const nonce = newNonce();
  const sign = (options: object = {}) =>
    new SignJWT({
      ...user,
      nonce,
      iss: "https://accounts.google.com",
      aud: config.clientId,
      email_verified: true,
      ...options,
    })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  const verify = (token: string) =>
    googleIdentity(token, nonce, config.clientId, async () => publicKey);
  assert.deepEqual(await verify(await sign()), user);
  for (const changes of [
    { aud: "different" },
    { nonce: newNonce() },
    { email_verified: false },
    { iss: "different" },
    { azp: "different" },
  ])
    await assert.rejects(verify(await sign(changes)));
});
test("Session cookies bind each library to one Google subject across devices", async () => {
  const read = async (sub: string, email: string) =>
    readSession(await issueSession(config, { sub, email }), config);
  const one = await read(user.sub, user.email);
  const next = await read(user.sub, "renamed@example.org");
  const other = await read("other", user.email);
  assert.ok(one && next && other);
  assert.equal(one.id, next.id);
  assert.equal(one.key, next.key);
  assert.notEqual(one.id, other.id);
  assert.notEqual(one.key, other.key);
  assert.equal(
    await readSession(await issueSession(config, user), {
      ...config,
      secret: randomBytes(32),
    }),
    null,
  );
  assert.equal(await readSession(undefined, config), null);
});
test("Cross-site sign-in and sign-out are refused", async () => {
  for (const method of [POST, DELETE]) {
    const req = new NextRequest("https://app.test/api/account", {
      method: "POST",
      headers: {
        origin: "https://other.test",
        "content-type": "application/json",
      },
    });
    assert.equal((await method(req)).status, 403);
  }
});
