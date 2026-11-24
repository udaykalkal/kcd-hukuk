import { describe, expect, it } from "vitest";
import { gundemIlgili } from "../alan/hukuk/sorgular";
import { gazeteAyikla, gazeteGetir, gazeteMetni } from "./gazete";

const SAYFA = `
<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2>
<a href="20261121-4.htm">Konut kiralarında
arabuluculuk yönetmeliği</a>
<h2>YARGI BÖLÜMÜ</h2>
<a href="20261121-9.htm">Anayasa Mahkemesinin vergi cezasına ilişkin kararı</a>
<h2>İLÂN BÖLÜMÜ</h2>
<a href="20261121-20.htm">Belediye ihale ilanı ve satılık arsa</a>
`;

describe("gazeteAyikla", () => {
  it("keeps yürütme and yargı titles and drops ilan", () => {
    const maddeler = gazeteAyikla(SAYFA, "2026-11-21");
    expect(maddeler.map((m) => m.bolum)).toEqual(["Yürütme ve idare", "Yargı"]);
    expect(maddeler[0]?.baslik).toBe("Konut kiralarında arabuluculuk yönetmeliği");
    expect(maddeler[0]?.konular).toContain("kiralarında");
    expect(maddeler[1]?.tur).toBe("AYM kararı");
    expect(maddeler.some((m) => m.baslik.includes("ihale"))).toBe(false);
  });

  it("matches a title word to an open file on this computer", () => {
    const madde = gazeteAyikla(`<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2><a href="a.htm">Kira alacağının tahsili hakkında tebliğ</a>`, "2026-11-21")[0];
    expect(madde).toBeTruthy();
    const ilgili = gundemIlgili(
      { konular: madde?.konular ?? [] },
      [{ kayitNo: "D-0118", konu: "Kira alacağı", tur: "dava", durum: "Derdest" }],
    );
    expect(ilgili).toEqual(["D-0118"]);
  });

  it("reads a windows-1254 issue page before matching section names", () => {
    const harf: Record<string, number> = { Ü: 0xdc, İ: 0xdd, Ş: 0xde, Ğ: 0xd0, Ö: 0xd6, Ç: 0xc7, ü: 0xfc, ı: 0xfd, ş: 0xfe, ğ: 0xf0, ö: 0xf6, ç: 0xe7, Â: 0xc2, "–": 0x96 };
    const bayt: number[] = [];
    const sayfa = `<meta charset="windows-1254"><p>YÜRÜTME VE İDARE BÖLÜMÜ</p><p>YÖNETMELİKLER</p><a href="b.htm">–– Belediye çalışma yönetmeliği</a><p>ATAMA KARARLARI</p><a href="a.htm">Atama kararı</a><p>KURUL KARARLARI</p><a href="d.htm">Kurul kararı örneği</a><p>İLÂN BÖLÜMÜ</p><a href="c.htm">İhale ilanı</a>`;
    for (const ch of sayfa) bayt.push(harf[ch] ?? ch.charCodeAt(0));
    const maddeler = gazeteAyikla(gazeteMetni(Uint8Array.from(bayt)), "2026-11-22");
    expect(maddeler.map((m) => m.baslik)).toEqual(["Belediye çalışma yönetmeliği", "Kurul kararı örneği"]);
  });

  it("names a regulation when the title uses the inflected form", () => {
    const madde = gazeteAyikla(
      `<p>YÜRÜTME VE İDARE BÖLÜMÜ</p><a href="b.htm">Hatay Mustafa Kemal Üniversitesi Ön Lisans ve Lisans Eğitim-Öğretim ve Sınav Yönetmeliği</a>`,
      "2026-11-22",
    )[0];
    expect(madde?.tur).toBe("Yönetmelik");
  });

  it("a published page asks the office relay for the issue page and picks the titles out itself", async () => {
    const adresler: string[] = [];
    const sayfa = btoa("<html><body><p>yok</p></body></html>");
    const getir: typeof fetch = (adres) => {
      adresler.push(String(adres));
      return Promise.resolve(new Response(JSON.stringify({ tarih: "2026-11-20", govde: sayfa })));
    };
    const sonuc = await gazeteGetir("2026-11-22", false, getir);
    expect(adresler).toEqual(["/aktarici/gazete?gun=2026-11-22"]);
    expect(sonuc).toEqual({ ok: true, tarih: "2026-11-20", maddeler: [] });
  });

  it("a page with no relay behind it says the gazette cannot be read there", async () => {
    const yok: typeof fetch = () => Promise.resolve(new Response("{}", { status: 404 }));
    expect(await gazeteGetir("2026-11-22", false, yok)).toEqual({ ok: false, metin: "Resmî Gazete bu sayfada okunamıyor." });
  });
});
