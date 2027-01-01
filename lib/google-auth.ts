import { createHmac, randomBytes } from "node:crypto";
import {
  createRemoteJWKSet,
  jwtVerify,
  EncryptJWT,
  jwtDecrypt,
  type JWTVerifyGetKey,
} from "jose";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const issuer = "scopelock";
export const lifetime = 60 * 60 * 24 * 30;
export const secure = process.env.NODE_ENV === "production";
export const sessionCookie = secure ? "__Host-sl-session" : "sl-session";
export const nonceCookie = secure ? "__Host-sl-nonce" : "sl-nonce";
export function configuration() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.SCOPELOCK_AUTH_SECRET?.trim();
  if (
    !clientId?.endsWith(".apps.googleusercontent.com") ||
    !secret ||
    !/^[a-f0-9]{64}$/.test(secret)
  )
    return null;
  return { clientId, secret: Buffer.from(secret, "hex") };
}
type Config = NonNullable<ReturnType<typeof configuration>>;
export const newNonce = () => randomBytes(32).toString("base64url");
export async function googleIdentity(
  token: string,
  nonce: string,
  audience: string,
  keys: JWTVerifyGetKey = googleKeys,
) {
  if (!nonce || !/^[\w-]{43}$/.test(nonce)) throw Error("Missing challenge");
  const { payload } = await jwtVerify(token, keys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "email", "nonce"],
    maxTokenAge: "10m",
    clockTolerance: 10,
  });
  if (
    payload.nonce !== nonce ||
    !payload.sub ||
    typeof payload.email !== "string" ||
    payload.email_verified !== true ||
    (payload.azp && payload.azp !== audience)
  )
    throw Error("Identity mismatch");
  return { sub: payload.sub, email: payload.email };
}
function derived(config: Config, purpose: string) {
  return createHmac("sha256", config.secret).update(purpose).digest();
}
export async function issueSession(
  config: Config,
  user: { sub: string; email: string },
) {
  return new EncryptJWT({ email: user.email })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(user.sub)
    .setIssuer(issuer)
    .setAudience(config.clientId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .encrypt(derived(config, "session:v1"));
}
export async function readSession(value?: string, config = configuration()) {
  if (!config || !value) return null;
  try {
    const { payload } = await jwtDecrypt(value, derived(config, "session:v1"), {
      issuer,
      audience: config.clientId,
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
      requiredClaims: ["exp", "sub", "email"],
    });
    if (!payload.sub || typeof payload.email !== "string") return null;
    // Bind the workspace to Google's stable subject, independent of the display email.
    return {
      id: derived(config, "account:v1:" + payload.sub).toString("base64url"),
      email: payload.email,
      key:
        "SL1-" +
        derived(config, "projects:v1:" + payload.sub).toString("base64url"),
    };
  } catch {
    return null;
  }
}
