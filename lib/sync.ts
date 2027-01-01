import { recordsSchema, type Entry } from "./projects";

function encode(bytes: Uint8Array) {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192)
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function decode(s: string) {
  return Uint8Array.from(
    atob(s.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
}
export const makeCode = () =>
  "SL1-" + encode(crypto.getRandomValues(new Uint8Array(32)));
export async function openVault(code: string) {
  if (!/^SL1-[A-Za-z0-9_-]{43}$/.test(code))
    throw Error("Check the sync code and paste it in full.");
  const bytes = decode(code.slice(4));
  if (encode(bytes) !== code.slice(4)) throw Error("Invalid sync code.");
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  const token = encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  );
  async function seal(records: Entry[]) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(JSON.stringify(records)),
    );
    return encode(iv) + "." + encode(new Uint8Array(encrypted));
  }
  async function unseal(data: string) {
    const [iv, body] = data.split(".");
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(iv) },
      key,
      decode(body),
    );
    return recordsSchema.parse(JSON.parse(new TextDecoder().decode(decrypted)));
  }
  return { token, seal, unseal };
}

export async function exchange(
  code: string,
  write?: { records: Entry[]; revision: string | null },
  account?: string,
) {
  const vault = await openVault(code);
  const body = write
    ? { revision: write.revision, data: await vault.seal(write.records) }
    : {};
  if (JSON.stringify(body).length > 3_000_000)
    throw Error(
      "This library is too large to sync. Back up finished projects and remove them from the library.",
    );
  const response = await fetch("/api/projects", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(account
        ? { "X-ScopeLock-Account": account }
        : { Authorization: "Bearer " + vault.token }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(16000),
  }).catch(() => {
    throw Error("Can’t reach sync. Check your connection and retry.");
  });
  if (response.status === 401 && account)
    throw Error(
      "Your session has ended. Reload and sign in to this account again. Pending changes remain on this device.",
    );
  if (response.status === 404)
    throw Error("No library found. Check the sync code and try again.");
  if (response.status === 409) return null;
  if (response.status === 429)
    throw Error("Too many sync requests. Try again in a minute.");
  if (!response.ok) throw Error("Sync unavailable. Please try again later.");
  const result = await response.json();
  if (account && !write && result.empty === true)
    return { records: [] as Entry[], revision: null };
  if (!result.revision || typeof result.revision !== "string")
    throw Error("Couldn’t verify the saved version.");
  if (write) return { records: write.records, revision: result.revision };
  try {
    return {
      records: await vault.unseal(result.data),
      revision: result.revision,
    };
  } catch {
    throw Error(
      "Couldn’t open this library. Check your code. Local projects are unchanged.",
    );
  }
}
