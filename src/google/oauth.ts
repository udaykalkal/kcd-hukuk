/** The shape of a web call that the Google helpers (Drive, Calendar, Gmail) and the relay plug are given, so tests can fake it. Sign-in itself is the relay's. */

export interface GetirYanit {
  status: number;
  json(): Promise<unknown>;
  /** The raw body, for a file download. Absent on a stub that only answers JSON. */
  arrayBuffer?(): Promise<ArrayBuffer>;
  /** The body as it arrives, for an answer that is read piece by piece. Absent on a stub. */
  body?: ReadableStream<Uint8Array> | null;
}
export type Getir = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<GetirYanit>;

export function base64Url(bayt: Uint8Array): string {
  let s = "";
  for (const b of bayt) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
