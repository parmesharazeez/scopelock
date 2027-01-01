import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createLimiter } from "../../../lib/limits";
import {
  configuration,
  googleIdentity,
  issueSession,
  lifetime,
  newNonce,
  nonceCookie,
  readSession,
  secure,
  sessionCookie,
} from "../../../lib/google-auth";

const allowed = createLimiter(15, 120);
const cookie = { httpOnly: true, sameSite: "lax", path: "/", secure } as const;
function respond(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}
function sameOrigin(req: NextRequest) {
  return (
    req.headers.get("origin") === req.nextUrl.origin &&
    req.headers.get("content-type") === "application/json" &&
    (!req.headers.has("sec-fetch-site") ||
      req.headers.get("sec-fetch-site") === "same-origin")
  );
}
export async function GET(req: NextRequest) {
  const config = configuration();
  if (!config || !process.env.BLOB_READ_WRITE_TOKEN)
    return respond({ enabled: false });
  const account = await readSession(
    req.cookies.get(sessionCookie)?.value,
    config,
  );
  return respond({ enabled: true, account });
}
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return respond({}, 403);
  const config = configuration();
  if (!config || !process.env.BLOB_READ_WRITE_TOKEN) return respond({}, 503);
  if (!allowed(req.headers.get("x-forwarded-for")?.split(",")[0] || "local"))
    return respond({}, 429);
  if (Number(req.headers.get("content-length")) > 12000)
    return respond({}, 413);
  const body = z
    .union([
      z.strictObject({ challenge: z.literal(true) }),
      z.strictObject({ credential: z.string().min(20).max(11000) }),
    ])
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return respond({}, 400);
  if ("challenge" in body.data) {
    const nonce = newNonce();
    const response = respond({ nonce, clientId: config.clientId });
    response.cookies.set(nonceCookie, nonce, {
      ...cookie,
      maxAge: 600,
      sameSite: "strict",
    });
    return response;
  }
  try {
    const identity = await googleIdentity(
      body.data.credential,
      req.cookies.get(nonceCookie)?.value || "",
      config.clientId,
    );
    const token = await issueSession(config, identity);
    const response = respond({ account: await readSession(token, config) });
    response.cookies.set(nonceCookie, "", { ...cookie, maxAge: 0 });
    response.cookies.set(sessionCookie, token, { ...cookie, maxAge: lifetime });
    return response;
  } catch {
    return respond({}, 401);
  }
}
export function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return respond({}, 403);
  const response = respond({ signedOut: true });
  for (const name of [sessionCookie, nonceCookie])
    response.cookies.set(name, "", { ...cookie, maxAge: 0 });
  return response;
}
