/** A fingerprint of the exact document bytes or review input. */
export async function belgeOzu(veri: Uint8Array | string): Promise<string> {
  const bayt = typeof veri === "string" ? new TextEncoder().encode(veri) : veri;
  const oz = await crypto.subtle.digest("SHA-256", new Uint8Array(bayt));
  return Array.from(new Uint8Array(oz), (b) => b.toString(16).padStart(2, "0")).join("");
}
