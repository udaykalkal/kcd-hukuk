import { describe, expect, it } from "vitest";

describe("UYAP evrakı Drive'a (2.22 büro)", () => {
  it("R-16: an empty buffer (what a file over 25 MiB leaves behind) is never sent to Drive", async () => {
    const { evrakiDriveKaydet } = await import("./uyapOku");
    let gitti = false;
    const drive = { yukle: async () => ((gitti = true), { ok: true, deger: { id: "x", ad: "a", url: "u", mime: "m" } }) } as never;
    const m = { dosyalar: { dosya: { tablolar: [{ okuma: { kayitlar: [{ kayitNo: "D-0118", alanlar: { drive: { ham: "klasor9" } } }] } }] } } } as never;
    const y = await evrakiDriveKaydet(drive, m, { dosya: "D-0118", ad: "a.pdf", bicim: "pdf", bayt: new Uint8Array(0) });
    expect(gitti).toBe(false);
    expect(y).toMatchObject({ ok: false });
  });
});
