// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { driveSahte } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { sablonuTani } from "../../../servis/korunanSablon";
import { zipGirdisi } from "../../../servis/uyapOku";
import { tamam } from "../../../cekirdek/yanit";
import { zipYap } from "../../../servis/disaAktar";
import { OturumSaglayici } from "../../kancalar";
import { KorunanBelge } from "./KorunanBelge";
import { korunanTaslakAc } from "./korunanTaslak";
import { taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <KorunanBelge taslak={t} kim="oturum" zaman="2026-11-26" /> : <p>silindi</p>;
}

/**
 * Decision D11 (16-U-09), widened in 2.24: the blank fields may be asked in one go. Every suggestion is still shown with its field
 * before anything is written, and only what the lawyer applies changes.
 */
describe("a protected template: one chosen field", () => {
  it("'Öneri hazırla' asks for the chosen field only, shows it with the current text, and 'Bu alana uygula' fills that one field", async () => {
    const asilBayt = zipYap([["word/document.xml", new TextEncoder().encode("<w:p><w:r><w:t>{{davaci}} ile {{davali}}</w:t></w:r></w:p>")]]);
    const asil = await sablonuTani(asilBayt, "docx", "sablonDosyasi01");
    const drive = driveSahte();
    const oku = drive.oku;
    drive.oku = async (id) => (id === "sablonDosyasi01" ? { ok: true, deger: asilBayt } : oku(id));
    const istemler: string[] = [];
    const t = sahteOturum({ drive, model: { sample: async (istem) => (istemler.push(istem), { text: JSON.stringify({ durum: "oner", metin: "Ali Veli", gerekce: "Dosyada karşı taraf olarak yazılı" }), model: "sahte-model" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");

    const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "D-0001");
    taslakYaz({ ...ilk, asil, paragraflar: asil.alanlar.map((_a, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin: "" })) });
    const alanlar = () => taslakBul(ilk.id)?.paragraflar.map((p) => p.metin);
    render(<OturumSaglayici oturum={t.oturum}><Bagli id={ilk.id} /></OturumSaglayici>);

    fireEvent.change(screen.getByLabelText("Alan"), { target: { value: "0" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Öneri hazırla" }));
    });
    await screen.findByText("Gerekçe · Dosyada karşı taraf olarak yazılı");
    // one field asked (the first), shown with what is there now; nothing written yet
    const ek = istemler[0] ?? "";
    expect(ek).toContain('"alan":"davaci"');
    expect(screen.getByText("Mevcut metin: Boş")).toBeTruthy();
    expect(screen.getByText("Ali Veli")).toBeTruthy();
    expect(alanlar()).toEqual(["", ""]);
    // accepting writes that field alone
    fireEvent.click(screen.getByRole("button", { name: "Bu alana uygula" }));
    await waitFor(() => expect(alanlar()).toEqual(["Ali Veli", ""]));
    expect(screen.queryByRole("button", { name: "Bu alana uygula" })).toBeNull();
  });
});

describe("a protected template with open fields", () => {
  for (const [tur, etiket, satirli] of [["docx", "DOCX", true], ["udf", "UDF", false]] as const) {
    it(`${etiket}: offers a marked draft to download and may be saved to Drive so; the field ${satirli ? "takes several lines" : "is one line"}`, async () => {
      const asilBayt = tur === "docx"
        ? zipYap([["word/document.xml", new TextEncoder().encode("<w:p><w:r><w:t>{{davaci}}</w:t></w:r></w:p>")]])
        : zipYap([["content.xml", new TextEncoder().encode('<template><content><![CDATA[{{davaci}}]]></content><elements><content startOffset="0" length="10"/></elements></template>')]]);
      const asil = await sablonuTani(asilBayt, tur, "sablonDosyasi01");
      const t = sahteOturum({ drive: driveSahte() });
      const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "");
      taslakYaz({ ...ilk, asil, paragraflar: [{ id: "p1", rol: "govde" as const, metin: "" }] });
      render(<OturumSaglayici oturum={t.oturum}><Bagli id={ilk.id} /></OturumSaglayici>);
      expect(screen.getByLabelText("davaci").tagName).toBe(satirli ? "TEXTAREA" : "INPUT");
      expect((screen.getByRole("button", { name: `${etiket} taslak indir` }) as HTMLButtonElement).disabled).toBe(false);
      expect((screen.getByRole("button", { name: "Drive’a kaydet" }) as HTMLButtonElement).disabled).toBe(false);
      // a paper of no file goes back to Belgeler
      expect(screen.getByRole("link", { name: "‹ Belgeler" }).getAttribute("href")).toBe("#belgeler");
    });
  }
});

const word = (govde: string) => zipYap([["word/document.xml", new TextEncoder().encode(`<w:p><w:r><w:t>${govde}</w:t></w:r></w:p>`)]]);

/** A connected office with a made-up Word template in Drive and one draft opened from it, its fields holding `degerler`. */
async function kurulum(degerler: Record<string, string>, secenek: { drivede?: Uint8Array; yanit?: string; onTaslakAc?: (id: string) => void } = {}) {
  const ilkBayt = word(Object.keys(degerler).map((a) => `{{${a}}}`).join(" ile "));
  const asil = await sablonuTani(ilkBayt, "docx", "sablonDosyasi01");
  const drive = driveSahte();
  const oku = drive.oku;
  drive.oku = async (id) => (id === "sablonDosyasi01" ? { ok: true, deger: secenek.drivede ?? ilkBayt } : oku(id));
  const yuklenen: { ad: string; bayt: Uint8Array }[] = [];
  drive.yukle = async (i) => { yuklenen.push(i); return tamam({ id: "yuklenenBelge01", url: "https://example.test/belge", ad: i.ad }) as Awaited<ReturnType<typeof drive.yukle>>; };
  const istemler: string[] = [];
  const t = sahteOturum({ drive, model: { sample: async (istem) => (istemler.push(istem), { text: secenek.yanit ?? "x", model: "sahte-model" }) } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "D-0001");
  taslakYaz({ ...ilk, asil, paragraflar: Object.values(degerler).map((metin, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin })) });
  const alanlar = (id = ilk.id) => taslakBul(id)?.paragraflar.map((p) => p.metin);
  function Sayfa() {
    const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
    const taslak = liste.find((x) => x.id === ilk.id);
    return taslak ? <KorunanBelge taslak={taslak} kim="oturum" zaman="2026-11-26" {...(secenek.onTaslakAc ? { onTaslakAc: secenek.onTaslakAc } : {})} /> : null;
  }
  render(<OturumSaglayici oturum={t.oturum}><Sayfa /></OturumSaglayici>);
  return { id: ilk.id, alanlar, istemler, yuklenen };
}

const KAYITLAR = [
  "@@KAYIT", "@@ALAN: davaci", "@@DURUM: oner", "@@METIN: Ali Veli", "@@GEREKCE: Dosyada müvekkil olarak yazılı",
  "@@KAYIT", "@@ALAN: davali", "@@DURUM: oner", "@@METIN: Mavi Gıda", "@@GEREKCE: Dosyada karşı taraf olarak yazılı",
  "@@KAYIT", "@@ALAN: adres", "@@DURUM: eksik", "@@GEREKCE: Belgelerde adres yok",
].join("\n");

describe("2.24: all the blanks in one go", () => {
  const iste = async () => {
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Öneri hazırla" })); });
    await screen.findByText("Ali Veli");
  };

  it("one request names every blank field; each suggestion is shown, nothing is written, and 'Hepsini uygula' fills those that have one", async () => {
    const k = await kurulum({ davaci: "", davali: "", adres: "" }, { yanit: KAYITLAR });
    await iste();
    expect(k.istemler).toHaveLength(1);
    for (const a of ["davaci", "davali", "adres"]) expect(k.istemler[0]).toContain(a);
    expect(screen.getByText("Mavi Gıda")).toBeTruthy();
    expect(screen.getByText(/Belgelerde adres yok/)).toBeTruthy();
    expect(k.alanlar()).toEqual(["", "", ""]);
    fireEvent.click(screen.getByRole("button", { name: "Hepsini uygula (2)" }));
    await waitFor(() => expect(k.alanlar()).toEqual(["Ali Veli", "Mavi Gıda", ""]));
  });

  it("one suggestion may be applied alone and the others stay ready; typing in the paper makes them stale", async () => {
    const k = await kurulum({ davaci: "", davali: "", adres: "" }, { yanit: KAYITLAR });
    await iste();
    fireEvent.click(screen.getAllByRole("button", { name: "Bu alana uygula" })[0]!);
    await waitFor(() => expect(k.alanlar()).toEqual(["Ali Veli", "", ""]));
    const kalan = screen.getByRole("button", { name: "Bu alana uygula" }) as HTMLButtonElement;
    expect(kalan.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("adres"), { target: { value: "Kurgu sokak" } });
    await waitFor(() => expect((screen.getByRole("button", { name: "Bu alana uygula" }) as HTMLButtonElement).disabled).toBe(true));
  });
});

describe("2.24: Drive with blanks, and a template that was changed in Drive", () => {
  it("is saved with each blank marked in the paper, and the name and the message say so", async () => {
    const k = await kurulum({ davaci: "Ali Veli", davali: "" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" })); });
    await screen.findByText(/Drive’a kaydedildi · v1 · 1 alan boş/);
    expect(k.yuklenen).toHaveLength(1);
    expect(k.yuklenen[0]!.ad).toMatch(/boş alanlı/);
    const xml = new TextDecoder().decode((await zipGirdisi(k.yuklenen[0]!.bayt, "word/document.xml"))!);
    expect(xml).toContain("Ali Veli");
    expect(xml).toContain("[DOLDURULACAK: davali]");
  });

  it("says what happened and what would carry over, and 'Yeni şablonla sürdür' opens a new paper while the old one stays as it was", async () => {
    const acilan: string[] = [];
    const k = await kurulum({ davaci: "Ali Veli", davali: "Mavi Gıda" }, { drivede: word("{{davaci}} adresi {{adres}}"), onTaslakAc: (id) => acilan.push(id) });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" })); });
    const kart = await screen.findByRole("group", { name: "Şablon değişmiş" });
    expect(kart.textContent).toContain("adres");
    expect(kart.textContent).toContain("Mavi Gıda");
    expect(k.yuklenen).toHaveLength(0);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Yeni şablonla sürdür" })); });
    await waitFor(() => expect(acilan).toHaveLength(1));
    expect(taslakBul(acilan[0]!)?.asil?.alanlar).toEqual(["davaci", "adres"]);
    expect(k.alanlar(acilan[0]!)).toEqual(["Ali Veli", ""]);
    expect(k.alanlar()).toEqual(["Ali Veli", "Mavi Gıda"]);
    expect(taslakBul(acilan[0]!)?.drive).toBeUndefined();
  });
});

describe("2.24: the name of a paper opened from a template file", () => {
  it("is the template's readable name, without the file ending", async () => {
    const bayt = word("{{davaci}}");
    const drive = driveSahte();
    const oku = drive.oku;
    drive.oku = async (id) => (id === "sablonDosyasi01" ? { ok: true, deger: bayt } : oku(id));
    const dosya = { tur: "dava" as const, kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };
    const t = await korunanTaslakAc({ drive: async () => drive }, { id: "sablonDosyasi01", ad: "Vekalet_sablonu.docx" }, "docx", dosya, "2026-11-26T08:00:00Z", "oturum", "");
    expect(t.ad).toBe("Vekalet sablonu");
  });
});
