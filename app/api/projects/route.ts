import { cookies } from "next/headers";
import { readSession, sessionCookie } from "../../../lib/google-auth";
import { createHash } from "node:crypto";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { syncRequest, limit } from "../../../lib/sync-request";
import { createLimiter } from "../../../lib/limits";

const allow = createLimiter(90, 600);
const allowCreate = createLimiter(6, 50);

function reply(status: number, json: object = {}) {
  return Response.json(json, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return reply(403);
  const token = /^Bearer ([\w-]{43})$/.exec(
    request.headers.get("authorization") || "",
  )?.[1];
  const accountId = request.headers.get("x-scopelock-account");
  let path: string;
  if (accountId !== null) {
    if (token || site === "cross-site") return reply(403);
    const account = await readSession(
      (await cookies()).get(sessionCookie)?.value,
    );
    if (!account || account.id !== accountId) return reply(401);
    path = "accounts/" + account.id + ".vault";
  } else {
    if (!token) return reply(401);
    path =
      "projects/" + createHash("sha256").update(token).digest("hex") + ".vault";
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415);
  const address =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(address)) return reply(429);
  if (Number(request.headers.get("content-length")) > limit) return reply(413);
  const body = syncRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return reply(503);
  try {
    if (!("data" in body.data)) {
      const latest = await get(path, { access: "private", useCache: false });
      if (!latest) return accountId ? reply(200, { empty: true }) : reply(404);
      if (latest.statusCode !== 200) return reply(503);
      return reply(200, {
        revision: latest.blob.etag,
        data: await new Response(latest.stream).text(),
      });
    }
    const { revision, data } = body.data;
    if (!revision && !allowCreate(address)) return reply(429);
    const result = await put(path, data, {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      ...(revision
        ? { ifMatch: revision, allowOverwrite: true }
        : { allowOverwrite: false }),
    });
    return reply(200, { revision: result.etag });
  } catch (error) {
    if (
      error instanceof BlobPreconditionFailedError ||
      (error instanceof Error && /already exists/i.test(error.message))
    )
      return reply(409);
    return reply(503);
  }
}
