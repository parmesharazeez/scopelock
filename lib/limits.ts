// A short-lived guard per warm server instance, not a cross-region quota.
// Store counts only. Never store client messages or credentials.
export function createLimiter(perAddress = 8, perInstance = 40) {
  let reset = 0;
  let total = 0;
  const requests = new Map<string, number>();
  return (address: string, now = Date.now()) => {
    if (now >= reset) {
      requests.clear();
      reset = now + 60000;
      total = 0;
    }
    const hits = requests.get(address) ?? 0;
    if (hits >= perAddress || total >= perInstance) return false;
    requests.set(address, hits + 1);
    total++;
    return true;
  };
}
