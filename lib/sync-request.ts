import { z } from "zod";
export const limit = 3_000_000;
export const syncRequest = z.union([
  z.strictObject({}),
  z.strictObject({
    revision: z
      .string()
      .max(160)
      // Vercel can mark compressed reads as weak. Blob put expects the
      // original quoted store ETag for its atomic ifMatch check.
      .transform((value) => value.replace(/^W\//, ""))
      .pipe(z.string().regex(/^"?[A-Za-z0-9_+/=.:-]+"?$/))
      .nullable(),
    data: z
      .string()
      .max(limit)
      .regex(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{24,}$/),
  }),
]);
