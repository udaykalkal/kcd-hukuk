// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklarDosya, taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "../dosya/Dosya";

type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
const AN = new Date("2026-11-23T07:00:00Z");
const BAGLANTI = "baglantiDosyasiId000001";
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const SABLON: BelgeKoku = { id: "kok2", ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false };
const oge = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "text/plain", boyut: 1024, degisti: "2026-11-02T10:00:00Z" });
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];
const ofis: OfisIzgara = { davalar: [DAVA, ["D-0001", "Alacak davası", "Derdest", "", "klasor12345", "", "", ""]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] };

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); taslaklariTemizle(); location.hash = ""; });
afterEach(cleanup);

/** A made-up UYAP paper (.udf): a zip with one stored entry, content.xml. */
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

async function kur(yer: "asistan" | "dosya" = "asistan", cevap = "Yanıt metni", udf = "Sayın {{Mahkeme}}") {
  const istemler: string[] = [];
  const belgeler: Belgeler = {
    kokler: async () => ({ ok: true, deger: [KOK, SABLON] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "x", ust: null, kok: id === "kok2" ? SABLON : KOK }, ogeler: id === "kok2" ? [oge("s1", "Ihtar_sablonu.txt"), oge("s2", "Vekalet_sablonu.udf")] : [oge("f1", "Dava.pdf")] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: id === "s1" ? "SABLON METNI Sayın {{Mahkeme}}" : `metin ${id}`, kisaltildi: false } }),
  };
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: cevap, model: "sahte" }) }, belgeler, drive: { oku: async () => ({ ok: true, deger: udfYap(udf) }) } as never });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  location.hash = yer === "asistan" ? "#asistan" : "#dosyalar?k=D-0001";
  render(<OturumSaglayici oturum={t.oturum}>{yer === "asistan" ? <Kabuk simdi={AN} /> : <DosyaSayfa no="D-0001" okuma={ofis} simdi={AN} />}</OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  await screen.findByLabelText("Asistana yazın");
  return istemler;
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
const yaz = (v: string) => fireEvent.change(kutu(), { target: { value: v } });
const gonder = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
const secenekler = () => within(screen.getByRole("menu")).getAllByRole("menuitem").map((m) => m.textContent);
const IKI = ["‹ Geri", "Şablonsuz", "Şablonla"];

describe("creating a document asks one thing: with a template or without", () => {
  for (const nasil of ["＋", "/"]) {
    it(`choosing the writing job with ${nasil} offers only Şablonsuz and Şablonla, no list of kinds`, async () => {
      await kur();
      if (nasil === "/") { yaz("/dilekçe"); fireEvent.keyDown(kutu(), { key: "Enter" }); }
      else { fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" })); fireEvent.click(screen.getByRole("menuitem", { name: /^Görevler/ })); fireEvent.click(screen.getByRole("menuitem", { name: /^Belge yaz/ })); }
      expect(secenekler()).toEqual(IKI);
    });
  }

  it("a typed request asks first; Şablonsuz then sends it", async () => {
    const istemler = await kur();
    yaz("cevap dilekçesi yaz");
    await gonder();
    expect(secenekler()).toEqual(IKI);
    expect(istemler).toEqual([]);
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" })); });
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("cevap dilekçesi yaz");
    expect(istemler[0]).not.toContain("SABLON METNI");
  });

  it("a typed request with Şablonla sends it with the chosen template", async () => {
    const istemler = await kur();
    yaz("ihtarname hazırla");
    await gonder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Ihtar sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("SABLON METNI");
  });

  // a text template with {{…}} marks: the paper in the conversation is the template's own words with the marks filled
  it("a marked text template comes back in its own words, with only the mark filled", async () => {
    const istemler = await kur("asistan", "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: Kurgu Asliye Hukuk Mahkemesi");
    yaz("ihtarname hazırla");
    await gonder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Ihtar sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await screen.findByText("SABLON METNI Sayın Kurgu Asliye Hukuk Mahkemesi");
    expect(istemler[0]).toContain("[ALAN_1: mahkeme]");
    expect(screen.queryByText(/@@KAYIT/)).toBeNull();
  });

  // the Asistan page moves its box from the first screen to the foot of the conversation once something is sent
  it("once answered, the question does not come back when the conversation starts", async () => {
    const istemler = await kur();
    yaz("cevap dilekçesi yaz");
    await gonder();
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" })); });
    await waitFor(() => expect(istemler).toHaveLength(1));
    await screen.findByText("Yanıt metni");
    expect(screen.queryByRole("menuitem", { name: "Şablonsuz" })).toBeNull();
  });

  it("closed without an answer, a template chosen later waits for Gönder", async () => {
    const istemler = await kur();
    yaz("cevap dilekçesi yaz");
    await gonder();
    fireEvent.keyDown(kutu(), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Ihtar sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(istemler).toEqual([]);
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("SABLON METNI");
  });

  it("a question about a paper is just answered", async () => {
    const istemler = await kur();
    yaz("ihtarname nedir");
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("a plain request for another job runs that job, no command needed", async () => {
    const istemler = await kur();
    yaz("müvekkile duruşma ertelendi diye yaz");
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("müvekkile duruşma ertelendi diye yaz");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByText(/Öneri:/)).toBeNull();
  });

  it("a request that would read the folder first shows what will be read; the second Gönder sends it", async () => {
    const istemler = await kur("dosya");
    yaz("dosyayı özetle");
    await gonder();
    expect(istemler).toEqual([]);
    expect(await screen.findByRole("button", { name: "Görevi kaldır: Özetle" })).toBeTruthy();
    expect(kutu().value).toBe("dosyayı özetle");
    await waitFor(() => expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(false));
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("metin f1");
  });

  it("removing the job keeps the sentence a plain question", async () => {
    const istemler = await kur("dosya");
    yaz("dosyayı özetle");
    await gonder();
    fireEvent.click(await screen.findByRole("button", { name: "Görevi kaldır: Özetle" }));
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).not.toContain("metin f1");
    expect(screen.queryByRole("button", { name: "Görevi kaldır: Özetle" })).toBeNull();
  });

  it("Ekle › Belge on a file opens no window: the Asistan asks the two choices", async () => {
    await kur("dosya");
    fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Belge" })); });
    expect(screen.queryByRole("dialog", { name: "Yeni belge" })).toBeNull();
    await waitFor(() => expect(secenekler()).toEqual(IKI));
  });

  it("on a file, a typed request answered with Şablonsuz shows the folder papers it would read and waits for Gönder", async () => {
    const istemler = await kur("dosya");
    yaz("cevap dilekçesi yaz");
    await gonder();
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" })); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(istemler).toEqual([]);
    expect(screen.getByRole("checkbox", { name: /Dava\.pdf/ })).toBeTruthy();
    expect(kutu().value).toBe("cevap dilekçesi yaz");
    await gonder();
    await waitFor(() => expect(istemler.length).toBeGreaterThan(0));
    expect(istemler[0]).toContain("metin f1");
  });

  it("Ekle › Belge keeps what was already typed in the box", async () => {
    await kur("dosya");
    yaz("faiz başlangıcını ayrıca tartış");
    fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Belge" })); });
    await waitFor(() => expect(secenekler()).toEqual(IKI));
    expect(kutu().value).toBe("faiz başlangıcını ayrıca tartış");
  });

  it("Şablonsuz brings no template, also after one had been picked: only the case's own papers are listed and sent", async () => {
    const istemler = await kur("dosya");
    yaz("ihtarname hazırla");
    await gonder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Ihtar sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(document.querySelector(".bst-satir-ad")?.textContent).toContain("Ihtar sablonu");
    expect(istemler).toEqual([]);
    fireEvent.click(within(document.querySelector(".bst-satir") as HTMLElement).getByRole("button", { name: "Değiştir" }));
    await act(async () => { fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" })); });
    expect(document.querySelector(".bst-satir-ad")?.textContent).not.toContain("sablonu");
    expect(istemler).toEqual([]);
    expect(screen.getAllByRole("checkbox").map((c) => c.closest("label")?.textContent ?? "").join(" ")).not.toMatch(/sablon|şablon/i);
    await gonder();
    await waitFor(() => expect(istemler.length).toBeGreaterThan(0));
    expect(istemler.join("\n")).toContain("metin f1");
    expect(istemler.join("\n")).not.toContain("SABLON METNI");
  });

  it("a Word or UYAP template opened on a file keeps the folder papers that were left ticked", async () => {
    const istemler = await kur("dosya");
    yaz("dilekçe yaz");
    await gonder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Vekalet sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(screen.getByRole("checkbox", { name: /Dava\.pdf/ })).toBeTruthy();
    await gonder();
    await waitFor(() => expect(taslaklarDosya("D-0001")).toHaveLength(1));
    expect(taslaklarDosya("D-0001")[0]?.okunacaklar?.map((b) => b.id)).toEqual(["f1"]);
    expect(istemler).toEqual([]);
  });

  it("a UYAP template with no marked place is written from: its words and the papers go to the model, no fixed copy opens", async () => {
    const istemler = await kur("dosya", "Yanıt metni", "Kurgu Asliye Hukuk Mahkemesine");
    yaz("dilekçe yaz");
    await gonder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const sablon = await screen.findByRole("menuitem", { name: "Vekalet sablonu" });
    await act(async () => { fireEvent.click(sablon); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    await gonder();
    await screen.findByText("Yanıt metni");
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("metin s2");
    expect(istemler[0]).toContain("metin f1");
    expect(taslaklarDosya("D-0001").filter((t) => t.asil)).toEqual([]);
    expect(screen.getByText(/işaretli yer yok/)).toBeTruthy();
    expect(screen.queryByText(/şablonu açıldı/)).toBeNull();
  });
});
