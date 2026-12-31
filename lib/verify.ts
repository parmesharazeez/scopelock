import { z } from "zod";
import { keys, sentences, analyze } from "./scope";
export const schema = z
  .array(
    z.object({
      field: z.enum(keys),
      sentence: z.number().int().min(1).max(5000),
      quote: z.string().min(1).max(500),
    }),
  )
  .max(8);
export function verify(text: string, data: unknown) {
  const lines = sentences(text);
  const review = analyze(text);
  for (const { field, sentence, quote } of schema.parse(data)) {
    const source = lines[sentence - 1];
    if (!quote.trim() || !source?.includes(quote))
      throw new Error("Unverified evidence");
    if (review.items[field].status === "Missing") {
      review.items[field] = {
        status: "Unclear",
        value: quote,
        source,
        quote,
        reason: "Gemini suggestion. Check the full sentence before confirming.",
      };
    }
  }
  return review;
}
