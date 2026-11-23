import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gmailBaglayici, gmailRest, gmailSahte, hamIleti, type GmailPlug, type SahteGmail } from "./gmail";

const coz = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

function sozlesme(ad: string, uret: () => { plug: GmailPlug; f: SahteGmail }) {
  describe(`gmail contract: ${ad}`, () => {
    it("makes a draft and answers its id", async () => {
      const { plug, f } = uret();
      const r = await plug.taslakOlustur({ kime: "ayse@example.test", konu: "Duruşma bilgisi", metin: "Sayın Müvekkil,\nduruşma 03.12.2026 günü." });
      expect(r.ok).toBe(true);
      expect(f.taslaklar()).toHaveLength(1);
      expect(f.taslaklar()[0]).toMatchObject({ kime: "ayse@example.test", konu: "Duruşma bilgisi" });
    });
    it("a draft with no recipient is allowed; a bad address is refused and nothing is made", async () => {
      const { plug, f } = uret();
      expect((await plug.taslakOlustur({ konu: "k", metin: "m" })).ok).toBe(true);
      expect(await plug.taslakOlustur({ kime: "yok", konu: "k", metin: "m" })).toMatchObject({ ok: false, kod: "eposta_gecersiz" });
      expect(f.taslaklar()).toHaveLength(1);
    });
    it("a quota or network failure is a code", async () => {
      const { plug, f } = uret();
      f.hataVer("kota");
      expect(await plug.taslakOlustur({ konu: "k", metin: "m" })).toMatchObject({ ok: false, kod: "kota" });
      f.hataVer("baglanti_yok");
      expect(await plug.taslakOlustur({ konu: "k", metin: "m" })).toMatchObject({ ok: false, kod: "baglanti_yok" });
    });
  });
}

sozlesme("fake", () => {
  const f = gmailSahte();
  return { plug: f, f };
});
sozlesme("connector adapter over a tool that fills the fake", () => {
  const f = gmailSahte();
  const plug = gmailBaglayici(async (_arac, g) => {
    const r = await f.taslakOlustur({ ...(g.to ? { kime: String(g.to) } : {}), konu: String(g.subject), metin: String(g.body) });
    if (!r.ok) throw Object.assign(new Error(r.kod === "kota" ? "429" : "network"), { status: r.kod === "kota" ? 429 : 0 });
    return { id: r.deger.taslakId };
  });
  return { plug, f };
});

describe("the REST adapter and the raw message", () => {
  it("posts one draft with the token and a UTF-8 message", async () => {
    let govde = "";
    let yetki = "";
    const p = gmailRest(
      async () => ({ ok: true, deger: "tok" }),
      async (_u, init) => {
        govde = init.body ?? "";
        yetki = init.headers.authorization ?? "";
        return { status: 200, json: async () => ({ id: "d1" }) };
      },
    );
    expect(await p.taslakOlustur({ kime: "a@b.test", konu: "Duruşma", metin: "Merhaba" })).toEqual({ ok: true, deger: { taslakId: "d1" } });
    expect(yetki).toBe("Bearer tok");
    const ham = coz((JSON.parse(govde) as { message: { raw: string } }).message.raw);
    expect(ham).toContain("To: a@b.test");
    expect(ham).toContain("Subject: =?UTF-8?B?");
    expect(ham.endsWith("Merhaba")).toBe(true);
  });
  it("the raw message keeps Turkish letters in the body and breaks lines as CRLF", () => {
    const ham = coz(hamIleti({ konu: "k", metin: "Çok güzel\nİkinci satır" }));
    expect(ham).toContain("Çok güzel\r\nİkinci satır");
  });
  it("a 401 is giris_yok and a 429 is kota", async () => {
    const yap = (status: number) => gmailRest(async () => ({ ok: true, deger: "t" }), async () => ({ status, json: async () => ({}) }));
    expect(await yap(401).taslakOlustur({ konu: "k", metin: "m" })).toMatchObject({ ok: false, kod: "giris_yok" });
    expect(await yap(429).taslakOlustur({ konu: "k", metin: "m" })).toMatchObject({ ok: false, kod: "kota" });
  });
  it("this plug's source has no way to send, delete or read mail", () => {
    const kaynak = readFileSync(new URL("./gmail.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(kaynak).not.toMatch(/messages\/send|drafts\/send|\.send\(|send_|\/trash|delete|messages\/list|threads/i);
  });
});
