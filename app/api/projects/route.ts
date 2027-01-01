import { createHash } from "node:crypto";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { z } from "zod";
import { createLimiter } from "../../../lib/limits";

const allow = createLimiter(90, 600);
const allowCreate = createLimiter(6, 50);
const limit = 3_000_000;
const requestSchema = z.union([
  z.strictObject({}),
  z.strictObject({
    revision: z
      .string()
      .max(160)
      .regex(/^"?[A-Za-z0-9_+/=.:-]+"?$/)
      .nullable(),
    data: z
      .string()
      .max(limit)
      .regex(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{24,}$/),
  }),
]);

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
  if (!token) return reply(401);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415);
  const address =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(address)) return reply(429);
  if (Number(request.headers.get("content-length")) > limit) return reply(413);
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return reply(503);
  // Neither the sync code nor the request credential is stored in the path.
  const path =
    "projects/" + createHash("sha256").update(token).digest("hex") + ".vault";
  try {
    if (!("data" in body.data)) {
      const latest = await get(path, { access: "private", useCache: false });
      if (!latest || latest.statusCode !== 200) return reply(404);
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
