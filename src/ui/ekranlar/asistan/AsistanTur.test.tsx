// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";

type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "kok1", ad: "Büro Dosyaları", rol: "dosyalar", buro: "KCD", yazma: true };
const pdf = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 1024, degisti: "2026-11-02T10:00:00Z" });

function kaynak(): Belgeler {
  return {
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "Büro Dosyaları", ust: null, kok: KOK }, ogeler: [pdf("b1", "Birinci sürüm.pdf"), pdf("b2", "İkinci sürüm.pdf")] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
  };
}

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); taslaklariTemizle(); location.hash = ""; });
afterEach(cleanup);

async function kur() {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: "Yanıt metni", model: "sahte" }) }, belgeler: kaynak() });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = "#asistan";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
  return istemler;
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
const gonderDugmesi = () => screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement;
function komut(ad: string, onYazi = "") {
  fireEvent.change(kutu(), { target: { value: `${onYazi}/${ad}` } });
  fireEvent.keyDown(kutu(), { key: "Enter" });
}
async function belgeSec(adlar: string[]) {
  const pencere = await screen.findByRole("dialog");
  fireEvent.click(await within(pencere).findByText("Büro Dosyaları"));
  for (const ad of adlar) fireEvent.click(await within(pencere).findByLabelText(ad));
  fireEvent.click(within(pencere).getByRole("button", { name: "Tamam" }));
}
async function gonder() { await act(async () => { fireEvent.click(gonderDugmesi()); }); }

describe("18-A-02 the job belongs to one turn; needs are shown before sending", () => {
  it("choosing a job never changes the typed text, and no canned sentence ever lands in the box", async () => {
    await kur();
    fireEvent.change(kutu(), { target: { value: "kira alacağı " } });
    fireEvent.change(kutu(), { target: { value: "kira alacağı /eksik" } });
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(kutu().value).toBe("kira alacağı");
    for (const k of ["özetle", "süreler", "karşılaştır", "gözden", "rapor", "müvekkil"]) { komut(k); expect(kutu().value).toBe(""); }
  });

  it("E01: after a compare turn a plain question is sent as cevap, not as another comparison", async () => {
    const istemler = await kur();
    komut("karşılaştır");
    await belgeSec(["Birinci sürüm.pdf", "İkinci sürüm.pdf"]);
    expect(gonderDugmesi().disabled).toBe(false);
    await gonder();
    await screen.findByText("Yanıt metni");
    expect(istemler[0]).toContain("Rapor yaz · Karşılaştır");
    expect(screen.queryByRole("button", { name: /İşi kaldır/ })).toBeNull();
    fireEvent.change(kutu(), { target: { value: "Sonuç ne olur?" } });
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(2));
    expect(istemler[1]).toContain("GÖREV\nSoruyu yanıtla");
  });

  it("/özetle with an empty box sends the job's own sentence, writes nothing in the box, and the chip is gone after", async () => {
    const istemler = await kur();
    komut("özetle");
    await belgeSec(["Birinci sürüm.pdf"]);
    expect(kutu().value).toBe("");
    await gonder();
    await screen.findByText("Yanıt metni");
    expect(istemler[0]).toContain("GÖREV\nDosya ve belgeleri özetle");
    expect(istemler[0]).toContain("Okunan belgeleri özetle.");
    expect(kutu().value).toBe("");
    expect(screen.queryByRole("button", { name: /İşi kaldır/ })).toBeNull();
  });

  it("a job that needs documents opens the picker first", async () => {
    await kur();
    komut("özetle");
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  // one test per blocked cell the page can reach: the sentence is beside the send button, the button is off, nothing is in the thread
  const HUCRELER: [string, string, string][] = [
    ["karşılaştır", "Karşılaştırmak için tam iki belge seçin.", ""],
    ["özetle", "Bunun için önce bir dosya seçin ya da bir belge ekleyin.", ""],
    ["süreler", "Bunun için önce bir dosya seçin ya da bir belge ekleyin.", ""],
    ["ara", "Bunun için önce bir dosya seçin ya da bir belge ekleyin.", ""],
    ["eksik", "Bunun için önce bir dosya seçin ya da bir belge ekleyin.", ""],
    ["rapor", "Bunun için önce bir dosya seçin ya da bir belge ekleyin.", ""],
    ["gözden", "Gözden geçirilecek açık bir taslak ya da bir belge seçin.", ""],
    ["dilekçe", "Ne yazılacağını kısaca yazın.", ""],
    ["müvekkil", "Ne yazılacağını kısaca yazın.", ""],
  ];
  for (const [ad, cumle] of HUCRELER) {
    it(`/${ad} without what it needs: says "${cumle.slice(0, 30)}…" beside the send button, which stays off`, async () => {
      await kur();
      komut(ad);
      const pencere = screen.queryByRole("dialog");
      if (pencere) fireEvent.click(within(pencere).getByRole("button", { name: /Vazgeç|Kapat|Tamam/ }));
      expect(screen.getByRole("status").textContent).toContain(cumle);
      expect(gonderDugmesi().disabled).toBe(true);
      expect(document.querySelectorAll(".as2-mesaj").length).toBe(0);
    });
  }

  it("a job that needs a text is fixed by typing it: the sentence goes and the button comes on", async () => {
    await kur();
    komut("dilekçe");
    fireEvent.change(kutu(), { target: { value: "Cevap dilekçesi yaz" } });
    expect(gonderDugmesi().disabled).toBe(false);
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("18-A-09 templates inside Yaz", () => {
  it("/dilekçe offers a kind and 'Boş başla' / 'Şablondan başla'; the office templates show under friendly names, the kind's first", async () => {
    await kur();
    komut("dilekçe");
    // 19-AS-02: nothing of it is on the panel; the kind, the start and the template are levels of the one list
    expect(screen.queryByRole("group", { name: "Nasıl başlansın" })).toBeNull();
    expect(document.querySelector(".bst-yaz, select, .seg")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Tür belirtmeyin/ }));
    expect(screen.getByRole("menuitem", { name: "Boş başla" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablondan başla" }));
    expect(await screen.findByText(/Ofis şablonu bulunamadı|Şablonlar okunuyor/)).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "‹ Geri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Boş başla" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("the kind goes into the request as a word, not into the box", async () => {
    const istemler = await kur();
    komut("dilekçe");
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Cevap dilekçesi" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Boş başla" }));
    expect(screen.getByText("Cevap dilekçesi", { selector: ".bst-satir-ad" })).toBeTruthy();
    fireEvent.change(kutu(), { target: { value: "Kira alacağı davasına" } });
    await gonder();
    await screen.findByText("Yanıt metni");
    expect(istemler[0]).toContain("Cevap dilekçesi yaz: Kira alacağı davasına");
    expect(kutu().value).toBe("");
  });
});

/** A made-up UYAP paper (.udf): a zip with one stored entry, content.xml, its text in CDATA. No real names. */
function udfYap(metin: string): Uint8Array {
  const xml = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[${metin}]]></content><properties/></template>`, "utf8");
  const ad = Buffer.from("content.xml", "utf8");
  const yerel = Buffer.alloc(30);
  yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt32LE(xml.length, 18); yerel.writeUInt32LE(xml.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46);
  merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt32LE(xml.length, 20); merkez.writeUInt32LE(xml.length, 24); merkez.writeUInt16LE(ad.length, 28);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + xml.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, xml, merkez, ad, son]));
}

describe("18-A-09 a protected template", () => {
  it("E02: with an empty box no message with the file name is posted; the editor opens and one line is left in the conversation", async () => {
    const SABLON: BelgeKoku = { id: "kok2", ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false };
    const belgeler: Belgeler = {
      kokler: async () => ({ ok: true, deger: [KOK, SABLON] }),
      liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "x", ust: null, kok: id === "kok2" ? SABLON : KOK }, ogeler: id === "kok2" ? [pdf("s1", "Vekalet_sablonu.udf")] : [] } }),
      ara: async () => ({ ok: true, deger: [] }),
      metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: "", kisaltildi: false } }),
    };
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler, drive: { oku: async () => ({ ok: true, deger: udfYap("Sayın {{Mahkeme}} Müvekkil {{Muvekkil}}") }) } as never });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    location.hash = "#asistan";
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
    await screen.findByLabelText("Asistana yazın");
    komut("dilekçe");
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Tür belirtmeyin/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablondan başla" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Vekalet sablonu" }));
    expect(screen.getByText(/Vekalet sablonu/, { selector: ".bst-satir-ad" })).toBeTruthy();
    await gonder();
    await waitFor(() => expect(document.body.textContent).toContain("Vekalet sablonu şablonu açıldı."));
    expect(document.querySelectorAll(".as2-ben").length).toBe(0);
    // the file name is in no message of the thread (the draft in the editor beside it is named after the template)
    expect(document.querySelector(".as3-konusma")?.textContent).not.toContain("Vekalet_sablonu");
  });
});
