import { describe, expect, it } from "vitest";
import { base64Bayta, bayttanBase64, driveBaglayici, driveRest, KLASOR_MIME, type DrivePlug } from "./drive";
import { driveSahte, type SahteDrive } from "./drive.sahte";
import type { AracCagir } from "./sheets";

const BAYT = new Uint8Array([1, 2, 3, 250]);

/** The connector's tools, answered from the fake: the adapter is run against the same contract as the fake itself. */
function aracSahte(f: SahteDrive): AracCagir {
  const bul = (id: string) => f.ogeler().find((x) => x.id === id);
  return async (arac, g) => {
    const hata = (m: string) => Object.assign(new Error(m), { status: m === "404" ? 404 : 0 });
    if (arac === "create_file") {
      const r = await f.yukle({ ad: String(g.title), ust: String(g.parentId), bayt: base64Bayta(String(g.base64Content)), mime: String(g.contentMimeType) });
      if (!r.ok) throw hata(r.kod === "klasor_bulunamadi" ? "404" : r.kod === "kota" ? "429" : "network");
      return { id: r.deger.id, title: r.deger.ad, mimeType: r.deger.mime, viewUrl: r.deger.url };
    }
    if (arac === "search_files") {
      const ust = /parentId = '([^']+)'/.exec(String(g.query))?.[1] ?? "";
      const r = await f.listele(ust);
      if (!r.ok) throw hata(r.kod === "klasor_bulunamadi" ? "404" : r.kod === "kota" ? "429" : "network");
      return { files: r.deger.map((x) => ({ id: x.id, title: x.ad, mimeType: x.mime, viewUrl: x.url })) };
    }
    if (arac === "download_file_content") {
      const r = await f.oku(String(g.fileId));
      if (!r.ok) throw hata("404");
      return { content: bayttanBase64(r.deger) };
    }
    if (arac === "copy_file") {
      const r = await f.kopyala(String(g.fileId), String(g.parentId), String(g.title));
      if (!r.ok) throw hata("404");
      return { id: r.deger.id, title: r.deger.ad, mimeType: r.deger.mime, viewUrl: r.deger.url };
    }
    if (arac === "get_file_metadata") {
      const x = bul(String(g.fileId));
      if (!x) throw hata("404");
      const r = await f.oku(x.id);
      return { id: x.id, title: x.ad, mimeType: x.mime, size: r.ok ? r.deger.length : 0 };
    }
    if (arac === "trash_file") {
      const r = await f.copeAt(String(g.fileId));
      if (!r.ok) throw hata("network");
      return {};
    }
    throw hata("network");
  };
}

function sozlesme(ad: string, uret: () => { plug: DrivePlug; f: SahteDrive }) {
  describe(`drive contract: ${ad}`, () => {
    it("uploads into a folder, reads the same bytes back, and lists the folder", async () => {
      const { plug, f } = uret();
      f.klasorKur("k1");
      const y = await plug.yukle({ ad: "Cevap v1.docx", ust: "k1", bayt: BAYT, mime: "application/octet-stream" });
      expect(y.ok && y.deger.ad).toBe("Cevap v1.docx");
      const id = y.ok ? y.deger.id : "";
      expect(await plug.oku(id)).toEqual({ ok: true, deger: BAYT });
      const l = await plug.listele("k1");
      expect(l.ok && l.deger.map((x) => x.id)).toEqual([id]);
    });
    it("no folder id is klasor_yok; a folder that is not there is klasor_bulunamadi", async () => {
      const { plug } = uret();
      expect(await plug.yukle({ ad: "x", ust: "", bayt: BAYT, mime: "a/b" })).toMatchObject({ ok: false, kod: "klasor_yok" });
      expect(await plug.yukle({ ad: "x", ust: "yok", bayt: BAYT, mime: "a/b" })).toMatchObject({ ok: false, kod: "klasor_bulunamadi" });
      expect(await plug.listele("yok")).toMatchObject({ ok: false, kod: "klasor_bulunamadi" });
    });
    it("a copy is a second file; the original stays", async () => {
      const { plug, f } = uret();
      f.klasorKur("k1");
      f.klasorKur("k2");
      const y = await plug.yukle({ ad: "Şablon.docx", ust: "k1", bayt: BAYT, mime: "a/b" });
      const id = y.ok ? y.deger.id : "";
      const c = await plug.kopyala(id, "k2", "Cevap v1.docx");
      expect(c.ok && c.deger.ad).toBe("Cevap v1.docx");
      expect(f.ogeler().filter((x) => x.mime !== KLASOR_MIME)).toHaveLength(2);
    });
    it("nothing ever goes to the trash: not a full folder, not a file, not even an empty folder (the owner's safety rule)", async () => {
      const { plug, f } = uret();
      f.klasorKur("k1");
      f.klasorKur("bos");
      const y = await plug.yukle({ ad: "a", ust: "k1", bayt: BAYT, mime: "a/b" });
      expect(await plug.copeAt("k1")).toEqual({ ok: false, kod: "silme_yasak" });
      expect(await plug.copeAt(y.ok ? y.deger.id : "")).toEqual({ ok: false, kod: "silme_yasak" });
      expect(await plug.copeAt("bos")).toEqual({ ok: false, kod: "silme_yasak" });
      expect(f.copteki()).toEqual([]);
      expect(await plug.listele("bos")).toMatchObject({ ok: true });
    });
    it("a quota or network failure is a code, not a throw", async () => {
      const { plug, f } = uret();
      f.klasorKur("k1");
      f.hataVer("kota");
      expect(await plug.listele("k1")).toMatchObject({ ok: false, kod: "kota" });
      f.hataVer("baglanti_yok");
      expect(await plug.listele("k1")).toMatchObject({ ok: false, kod: "baglanti_yok" });
    });
  });
}

sozlesme("fake", () => {
  const f = driveSahte();
  return { plug: f, f };
});
sozlesme("connector adapter over the fake's tools", () => {
  const f = driveSahte();
  return { plug: driveBaglayici(aracSahte(f)), f };
});

describe("the adapters without a host", () => {
  it("the connector adapter with no host answers baglanti_yok", async () => {
    const p = driveBaglayici(async () => {
      throw new Error("claude_yok");
    });
    expect(await p.listele("k1")).toMatchObject({ ok: false, kod: "baglanti_yok" });
  });
  it("the REST adapter sends the token, the parent and the bytes, and reads the file back", async () => {
    const gorulen: { url: string; init: { method: string; headers: Record<string, string>; body?: string } }[] = [];
    const p = driveRest(
      async () => ({ ok: true, deger: "tok" }),
      async (url, init) => {
        gorulen.push({ url, init });
        if (init.method === "POST") return { status: 200, json: async () => ({ id: "f9", name: "a.pdf", mimeType: "application/pdf", webViewLink: "https://x/f9" }) };
        return { status: 200, json: async () => null, arrayBuffer: async () => BAYT.buffer };
      },
    );
    const y = await p.yukle({ ad: "a.pdf", ust: "k1", bayt: BAYT, mime: "application/pdf" });
    expect(y).toEqual({ ok: true, deger: { id: "f9", ad: "a.pdf", mime: "application/pdf", url: "https://x/f9" } });
    expect(gorulen[0]?.init.headers.authorization).toBe("Bearer tok");
    expect(gorulen[0]?.init.body).toContain('"parents":["k1"]');
    expect(await p.oku("f9")).toEqual({ ok: true, deger: BAYT });
  });
  it("the REST adapter reads 404 as a missing folder and 429 as quota", async () => {
    const yap = (status: number) => driveRest(async () => ({ ok: true, deger: "t" }), async () => ({ status, json: async () => ({}) }));
    expect(await yap(404).listele("k")).toMatchObject({ ok: false, kod: "klasor_bulunamadi" });
    expect(await yap(429).listele("k")).toMatchObject({ ok: false, kod: "kota" });
    expect(await yap(401).listele("k")).toMatchObject({ ok: false, kod: "giris_yok" });
  });
});
