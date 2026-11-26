/** Hosts a link taken from a sheet cell may lead to: the office's own Google surfaces. */
const GOOGLE_SUNUCU = ["drive.google.com", "docs.google.com"];

/** The address itself when it is https, has no login part and sits exactly on a Drive or Docs host; else null (audit L-04). */
export function googleAdresi(ham: string): string | null {
  let u: URL;
  try {
    u = new URL(ham.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username !== "" || u.password !== "") return null;
  return GOOGLE_SUNUCU.includes(u.hostname.toLowerCase()) ? u.href : null;
}
