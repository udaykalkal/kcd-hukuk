// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { dosyaMesajiEkle, dosyaSohbetiOku, sohbetDeposu, sohbetOzetleri } from "../belge/sohbetDurum";
import { taslaklariTemizle, taslaklarOku } from "../belge/taslakDurum";
import { DosyaSayfa } from "../dosya/Dosya";

type Secenek = NonNullable<Parameters<typeof sahteOturum>[0]>;
type Kaynak = NonNullable<Secenek["belgeler"]>;
type Model = NonNullable<Secenek["model"]>;

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];
const dosya = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti: "2026-11-02T10:00:00Z" });

function ofis(drive = "klasor12345"): OfisIzgara {
  return { davalar: [DAVA, ["D-0001", "Alacak davası", "Derdest", "", drive, "", "", ""]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] };
}

function kaynak(): Kaynak & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: id, ust: null, kok: KOK }, ogeler: [dosya("f1", "Dava dilekçesi.pdf"), dosya("f2", "Cevap.pdf"), dosya("f3", "Vekalet.pdf")] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
  };
}

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

async function kur(secenek: Secenek = {}, drive = "klasor12345") {
  const t = sahteOturum({ kimlik: "ayse@example.test", ...secenek });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <DosyaSayfa no="D-0001" okuma={ofis(drive)} simdi={AN} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}

async function agentAc() {
  await screen.findByLabelText("Asistana yazın");
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;

async function gonder() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
}

/** Types a slash word and chooses the first line of the list with Enter. */
function komut(ad: string) {
  fireEvent.change(kutu(), { target: { value: `/${ad}` } });
  fireEvent.keyDown(kutu(), { key: "Enter" });
  // the writing job asks "Şablonsuz" or "Şablonla" first
  if (ad === "dilekçe") fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" }));
}

/** ＋ → the file's folder: the list of its documents opens above the box. */
function klasoruAc() {
  fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Dosya klasöründen seç" }));
}

describe("the Asistan's /model: the office's model", () => {
  const modeller = (hizli: string, ayrintili: string) => ({ hizli: { anahtar: "ofis:1", model: hizli }, ayrintili: { anahtar: "ofis:1", model: ayrintili } });

  async function ofisleKur(m: ReturnType<typeof modeller>) {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Cevap", model: "claude-sonnet-4-5" }) }, belgeler: kaynak(), anahtarlar: { kendi: [{ anahtar: "kendi-anahtar-123456789012" }], modeller: ["claude-sonnet-4-5"] } });
    const satirNo = (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").length || 1) + 1;
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 1, "asistanModelleri");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 2, JSON.stringify(m));
    await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
    render(<OturumSaglayici oturum={t.oturum}><DosyaSayfa no="D-0001" okuma={ofis()} simdi={AN} /></OturumSaglayici>);
    await act(async () => {
      await t.oturum.ac();
    });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    await agentAc();
  }

  it("05.12.2026: offers one office model, no Hızlı or Ayrıntılı; no model name is shown", async () => {
    await ofisleKur(modeller("claude-haiku-4-5", "claude-sonnet-4-5"));
    komut("model");
    const panel = screen.getByRole("complementary", { name: "Dosya paneli" });
    const grup = await within(panel).findByRole("group", { name: "Model" });
    expect(within(grup).getAllByRole("button").map((b) => b.textContent)).toEqual(["Büro modeli"]);
    expect(within(grup).getByRole("button", { name: "Büro modeli" }).getAttribute("aria-pressed")).toBe("true");
    expect(panel.textContent).not.toContain("claude-");
  });
});

describe("the Asistan panel of a dosya", () => {
  it("has only the composer: no model list, no effort list, no card bar; the ten jobs are commands", async () => {
    await kur({ model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler: kaynak(), anahtarlar: { kendi: [{ anahtar: "kendi-anahtar-123456789012" }], modeller: ["claude-sonnet-4-5"] } });
    await agentAc();
    const panel = screen.getByRole("complementary", { name: "Dosya paneli" });
    expect(within(panel).queryByRole("combobox", { name: "Model" })).toBeNull();
    expect(within(panel).queryByRole("combobox", { name: "Efor" })).toBeNull();
    expect(within(panel).queryByRole("group", { name: "Hızlı işler" })).toBeNull();
    for (const yok of ["Araçlar", "Şablonla yaz", "Hesap aç"]) expect(within(panel).queryByRole("button", { name: yok })).toBeNull();
    fireEvent.change(kutu(), { target: { value: "/" } });
    const liste = await screen.findByRole("menu", { name: "Kaynak ekle" });
    fireEvent.click(within(liste).getByRole("menuitem", { name: /^Diğer görevler/ }));
    const adlar = within(screen.getByRole("menu", { name: "Kaynak ekle" })).getAllByRole("menuitem").map((o) => o.querySelector("span")?.textContent).filter((t) => t && !/^(Dosya|Bilgisayar|İçtihat|Diğer)/.test(t));
    expect([...adlar].sort()).toEqual([...["Özetle", "Karşılaştır", "Tarih ve süreleri çıkar", "Eksikleri bul", "Belgelerde ara", "Taslağı gözden geçir", "Emsal bul", "Belge yaz", "Müvekkile yazı", "Rapor", "Model", "Taraf adlarını maskele", "Yeni sohbet"]].sort());
    expect(within(panel).getByRole("heading", { name: "Asistan" })).toBeTruthy();
  });

  it("a command sets one chip for one turn, writes nothing into the box and sends nothing", async () => {
    const istemler: string[] = [];
    const model: Model = { sample: async (i) => (istemler.push(i), { text: "x", model: "sahte" }) };
    await kur({ model, belgeler: kaynak() });
    await agentAc();
    komut("süreler");
    expect(kutu().value).toBe("");
    expect(screen.getByRole("button", { name: "Görevi kaldır: Tarih ve süreleri çıkar" })).toBeTruthy();
    komut("dilekçe");
    expect(screen.getByRole("button", { name: "Görevi kaldır: Belge yaz" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Görevi kaldır: Tarih ve süreleri çıkar" })).toBeNull();
    expect(kutu().value).toBe("");
    expect(istemler).toHaveLength(0);
  });

  it("/yeni starts an empty conversation and keeps the old one listed (2.35 Y5)", async () => {
    await kur({ model: { sample: async () => ({ text: "İlk yanıt", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Bir soru." } });
    await gonder();
    expect(await screen.findByText("İlk yanıt")).toBeTruthy();
    komut("yeni");
    expect(screen.queryByText("İlk yanıt")).toBeNull();
    expect(screen.queryByText("Bir soru.")).toBeNull();
    expect(sohbetOzetleri().some((s) => s.ilkSoru === "Bir soru." && s.kayitNo === "D-0001")).toBe(true);
  });

  it("stamps the lawyer's messages with the moment of sending, not the page's opening time (2.35 Y8)", async () => {
    await kur({ model: { sample: async () => ({ text: "Yanıt", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    let saat = AN.getTime() + 60_000;
    const casus = vi.spyOn(Date, "now").mockImplementation(() => saat);
    try {
      fireEvent.change(kutu(), { target: { value: "Birinci soru." } });
      await gonder();
      await screen.findByText("Birinci soru.");
      saat += 120_000;
      fireEvent.change(kutu(), { target: { value: "İkinci soru." } });
      await gonder();
      await screen.findByText("İkinci soru.");
    } finally {
      casus.mockRestore();
    }
    const ben = dosyaSohbetiOku("D-0001").filter((m) => m.kim === "ben");
    expect(ben).toHaveLength(2);
    expect(ben[0]?.at).toBe(AN.getTime() + 60_000);
    expect(ben[1]?.at).toBe(AN.getTime() + 180_000);
    expect(ben[1]!.at).toBeGreaterThan(ben[0]!.at);
  });

  it("Enter sends; Shift+Enter and an Enter while composing a letter do not", async () => {
    const istemler: string[] = [];
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Yanıt geldi", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Bir soru." } });
    fireEvent.keyDown(kutu(), { key: "Enter", shiftKey: true });
    fireEvent.keyDown(kutu(), { key: "Enter", isComposing: true });
    expect(istemler).toHaveLength(0);
    await act(async () => {
      fireEvent.keyDown(kutu(), { key: "Enter" });
    });
    expect(await screen.findByText("Yanıt geldi")).toBeTruthy();
    expect(istemler).toHaveLength(1);
  });

  it("ticked documents and the kayıt no reach the model; the stub's sentences are gone", async () => {
    const istemler: string[] = [];
    const k = kaynak();
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Özet metni", model: "sahte" }) }, belgeler: k });
    await agentAc();
    klasoruAc();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Dava dilekçesi.pdf" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Cevap.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    fireEvent.change(kutu(), { target: { value: "Özetle." } });
    await gonder();
    expect(await screen.findByText("Özet metni")).toBeTruthy();
    // only the ticked documents are read (the pre-send check of 2.13 reads them too, so the same ids may repeat)
    expect([...new Set(k.okunan)].sort()).toEqual(["f1", "f2"]);
    expect(istemler).toHaveLength(1);
    // the request names the dosya: its block is not the empty one
    expect(istemler[0]).toMatch(/DOSYA BİLGİLERİ\n(?!yok)/);
    expect(istemler[0]).toContain("metin f1");
    expect(istemler[0]).not.toContain("metin f3");
    expect(document.body.textContent).not.toMatch(/ağ çağrısı/i);
    // the ticked documents stay as chips and the conversation survives a tab switch
    fireEvent.click(within(document.querySelector<HTMLElement>(".bst-satir")!).getByRole("button", { name: /^\d+ belge/ }));
    expect(screen.getByRole("button", { name: "Kaldır: Dava dilekçesi.pdf" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Bilgiler" }));
    expect(screen.getByText("Özet metni")).toBeTruthy();
  });

  it("the streamed text shows and Durdur keeps what was written", async () => {
    let parca: (p: string) => void = () => undefined;
    await kur({
      model: {
        sample: (_i, secenek, sinyal) =>
          new Promise<{ text: string; model: string }>((_coz, reddet) => {
            parca = secenek.akis ?? parca;
            sinyal?.addEventListener("abort", () => reddet(new Error("durduruldu")));
          }),
      },
      belgeler: kaynak(),
    });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Uzun bir yanıt ver." } });
    await gonder();
    await screen.findByText("Yanıt bekleniyor…");
    await act(async () => {
      parca("Sayın Mahkeme");
    });
    expect(await screen.findByText("Sayın Mahkeme")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Durdur" }));
    });
    expect(await screen.findByText("(Durduruldu. Yanıt yarım.)")).toBeTruthy();
    expect(screen.getByText("Sayın Mahkeme")).toBeTruthy();
  });

  it("'Belge olarak aç' opens the draft of this dosya in the editor and returns to the conversation", async () => {
    await kur({ model: { sample: async () => ({ text: "Birinci paragraf.\n\nİkinci paragraf.", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    komut("dilekçe");
    fireEvent.change(kutu(), { target: { value: "Kira alacağı için dilekçe yaz." } });
    await gonder();
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    const geri = await screen.findByRole("button", { name: /Dosyaya dön/ });
    expect(taslaklarOku()[0]?.dosyaNo).toBe("D-0001");
    await waitFor(() => expect(screen.getAllByText("İkinci paragraf.").length).toBeGreaterThan(0));
    fireEvent.click(geri);
    expect(await screen.findByRole("button", { name: "Belge düzenleyicisini aç" })).toBeTruthy();
  });

  it("16-U-08: an invented case number raises the chip; a date the lawyer typed does not; the lawyer's checks are not in the draft's body", async () => {
    const cevap = "Sayın Mahkemeye\n\nDava 25.03.2025 tarihinde açılmıştır. Yargıtay 9. HD, E. 2021/4567 K. 2022/890 sayılı kararı uyarınca talep kabul edilmelidir.\n\n---\nKontrol edilecekler:\n- Karar numarasını doğrulayın";
    await kur({ model: { sample: async () => ({ text: cevap, model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    komut("dilekçe");
    fireEvent.change(kutu(), { target: { value: "Dava 25.03.2025 tarihinde açıldı; cevap dilekçesi yaz." } });
    await gonder();
    // under the answer: the red finding is written out, the chip counts it; the typed date raised nothing
    const kirmizi = await screen.findByRole("list", { name: "Kırmızı bulgular" });
    expect(kirmizi.textContent).toContain("E. 2021/4567 K. 2022/890");
    expect(document.body.textContent).toMatch(/Doğrulanacak 1/);
    expect(document.body.textContent).not.toContain("25.03.2025 · Bu tarih");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    await screen.findByRole("button", { name: /Dosyaya dön/ });
    const taslak = taslaklarOku()[0];
    expect(taslak?.paragraflar.map((p) => p.metin).join("\n")).not.toContain("Kontrol edilecekler");
    expect(taslak?.paragraflar.map((p) => p.metin).join("\n")).not.toContain("Karar numarasını doğrulayın");
    // the opened draft carries the chip, linked to the paragraph
    expect(await screen.findByRole("button", { name: /^Doğrulanacak 1$/ })).toBeTruthy();
  });

  it("Kopyala copies the answer and says so", async () => {
    const yazilan: string[] = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (m: string) => void yazilan.push(m) } });
    await kur({ model: { sample: async () => ({ text: "Kopyalanacak yanıt", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Soru" } });
    await gonder();
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Kopyala" }));
    });
    expect(yazilan).toEqual(["Kopyalanacak yanıt"]);
    expect(screen.getByRole("button", { name: "Kopyalandı" })).toBeTruthy();
  });

  it("without a Drive folder only the picker link and the note show", async () => {
    await kur({ model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler: kaynak() }, "");
    await agentAc();
    klasoruAc();
    const panel = screen.getByRole("complementary", { name: "Dosya paneli" });
    expect(within(panel).getByText("Bu dosyaya Drive klasörü bağlanmamış.")).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Başka klasörden seç" })).toBeTruthy();
  });

  it("without a model, a yönetici sees one calm line to Ayarlar › Asistan and no composer", async () => {
    await kur({ anahtarlar: { yonetici: true } });
    expect(await screen.findByText(/^Bu dosya için model seçin/)).toBeTruthy();
    expect(screen.getByText(/^Bu dosya için model seçin/).textContent).toBe("Bu dosya için model seçin: Ayarlar › Asistan");
    expect(screen.getByRole("link", { name: "Ayarlar › Asistan" }).getAttribute("href")).toBe("#ayarlar?g=asistan");
    expect(screen.queryByLabelText("Asistana yazın")).toBeNull();
    expect(document.body.textContent).not.toMatch(/ağ çağrısı|anahtar|Model:/i);
  });

  it("without a model, anyone else sees no panel and nothing about models or keys", async () => {
    await kur();
    await waitFor(() => expect(screen.getByRole("tab", { name: "Özet" })).toBeTruthy());
    expect(screen.queryByRole("complementary", { name: "Dosya paneli" })).toBeNull();
    expect(screen.queryByLabelText("Asistana yazın")).toBeNull();
    expect(document.body.textContent).not.toMatch(/model|anahtar/i);
  });
});

describe("18-A-04 the folder's documents are said before anything is read", () => {
  it("E04: /eksik in a file proposes the folder's documents, ticked; nothing is fetched until Send, then they are read", async () => {
    const istemler: string[] = [];
    const k = kaynak();
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Eksikler listesi", model: "sahte" }) }, belgeler: k });
    await agentAc();
    komut("eksik");
    const baslik = await screen.findByRole("button", { name: "3 belge" });
    expect(k.okunan).toEqual([]);
    fireEvent.click(baslik);
    for (const ad of ["Dava dilekçesi.pdf", "Cevap.pdf", "Vekalet.pdf"]) expect((screen.getByRole("checkbox", { name: new RegExp(ad) }) as HTMLInputElement).checked).toBe(true);
    expect(k.okunan).toEqual([]);
    await gonder();
    expect(await screen.findByText("Eksikler listesi")).toBeTruthy();
    expect([...new Set(k.okunan)].sort()).toEqual(["f1", "f2", "f3"]);
    expect(istemler[0]).toContain("metin f1");
    expect(istemler[0]).toContain("metin f3");
  });

  it("F10: unticking all shows 'Yalnız kayıt bilgilerine bakılacak' and the job runs on the record alone", async () => {
    const istemler: string[] = [];
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Kayıttan eksikler", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    komut("eksik");
    fireEvent.click(await screen.findByRole("button", { name: "3 belge" }));
    fireEvent.click(screen.getByRole("button", { name: "Hiçbiri — yalnız kayıt bilgileri" }));
    expect(screen.getAllByText("Yalnız kayıt bilgilerine bakılacak").length).toBeGreaterThan(0);
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(false);
    await gonder();
    await screen.findByText("Kayıttan eksikler");
    expect(istemler[0]).not.toContain("metin f1");
  });

  it("2.35: the line over the box says how many documents were left out, without opening anything", async () => {
    const cok = kaynak();
    cok.liste = async (id) => ({ ok: true, deger: { klasor: { id, ad: id, ust: null, kok: KOK }, ogeler: Array.from({ length: 15 }, (_, i) => dosya(`f${i + 1}`, `Ara karar ${i + 1}.pdf`)) } });
    await kur({ model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler: cok });
    await agentAc();
    komut("özetle");
    // a summary proposes twelve; the buttons of the line keep their place and the fact stands under it
    const sayi = await screen.findByRole("button", { name: "12 belge" });
    expect(screen.getByText("Klasörde 3 belge daha var.")).toBeTruthy();
    // opened, the list says it itself: nothing twice
    fireEvent.click(sayi);
    expect(screen.queryByText("Klasörde 3 belge daha var.")).toBeNull();
    expect(screen.getByText("Klasörde 3 belge daha var. Gerekirse ＋ ile ekleyin.")).toBeTruthy();
  });

  it("a job that needs documents is off when all are unticked, and says so beside the send button", async () => {
    await kur({ model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    komut("özetle");
    fireEvent.click(await screen.findByRole("button", { name: "3 belge" }));
    fireEvent.click(screen.getByRole("button", { name: "Hiçbiri — yalnız kayıt bilgileri" }));
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Tümünü seç" }));
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("plain questions and e-mails never propose the folder", async () => {
    await kur({ model: { sample: async () => ({ text: "x", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    komut("müvekkil");
    await waitFor(() => expect(screen.getByRole("button", { name: "Görevi kaldır: Müvekkile yazı" })).toBeTruthy());
    expect(screen.queryByRole("button", { name: /Dosya klasöründen/ })).toBeNull();
  });
});

describe("18-A-05 the empty file panel", () => {
  it("19-UA-13: pressing 'Dosyayı özetle' shows what will be read first (chip, sentence, the folder line); the turn goes only when Gönder is pressed", async () => {
    const istemler: string[] = [];
    const k = kaynak();
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Özet yanıtı", model: "sahte" }) }, belgeler: k });
    await agentAc();
    expect(screen.queryByRole("list", { name: "Öneriler" })).toBeNull();
    expect(k.okunan).toEqual([]);
    await new Promise((r) => setTimeout(r, 50));
    // the situation orders the tasks: the file summary first
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Görevler/ }));
    const gorevler = within(screen.getByRole("menu", { name: "Kaynak ekle" })).getAllByRole("menuitem").map((b) => b.textContent ?? "").filter((t) => /^(Özetle|Eksikleri bul|Tarih ve süreleri çıkar)/.test(t));
    expect(gorevler[0]).toMatch(/^Özetle/);
    fireEvent.keyDown(document, { key: "Escape" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Dosyayı özetle" })); });
    // nothing was sent and nothing was read: the lawyer sees the job, the sentence and the documents that would be read
    expect(istemler).toEqual([]);
    expect(k.okunan).toEqual([]);
    expect(screen.getByRole("button", { name: "Görevi kaldır: Özetle" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /^\d+ belge$/ }));
    // only now, on Gönder, is the folder read
    await gonder();
    expect(await screen.findByText("Özet yanıtı")).toBeTruthy();
    expect(istemler[0]).toContain("GÖREV\nDosya ve belgeleri özetle");
    expect(istemler[0]).toContain("metin f1");
    expect(kutu().value).toBe("");
  });
});

describe("19-UA-14 who answered, in the line under the answer", () => {
  it("a backup model's answer carries the role and 'yedek model'; an answer the relay did not describe says no role", async () => {
    const t = await kur({ model: { sample: async () => ({ text: "Yanıt bir", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    t.oturum.yanitRolu = () => ({ model: "m2", rolAdi: "Uzun belge", yedek: true });
    fireEvent.change(kutu(), { target: { value: "Selam" } });
    await gonder();
    await screen.findByText("Yanıt bir");
    await waitFor(() => expect(document.querySelector(".as2-kapsam")?.textContent).toMatch(/Uzun belge · yedek model/));
    t.oturum.yanitRolu = () => null;
    fireEvent.change(kutu(), { target: { value: "Bir daha" } });
    await gonder();
    await waitFor(() => expect(document.querySelectorAll(".as2-kapsam").length).toBe(2));
    expect([...document.querySelectorAll(".as2-kapsam")].pop()?.textContent).not.toMatch(/yedek|Uzun belge/);
  });
});

describe("18-A-06 waiting, and the line under the answer", () => {
  const PLAN = "@@PLAN\n@@BELGE_TURU: Cevap dilekçesi\n@@BOLUMLER: Açıklamalar";

  it("a two-step draft says its steps: 1/2, then 2/2, then the text; seconds and Durdur stay", async () => {
    const bekleyen: ((y: { text: string; model: string }) => void)[] = [];
    await kur({ model: { sample: () => new Promise((coz) => bekleyen.push(coz)) }, belgeler: kaynak() });
    await agentAc();
    komut("dilekçe");
    klasoruAc();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Dava dilekçesi.pdf" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Cevap.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    fireEvent.change(kutu(), { target: { value: "Cevap dilekçesi yaz." } });
    await gonder();
    expect((await screen.findByText("1/2 Olgular çıkarılıyor…")).getAttribute("role")).toBe("status");
    expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy();
    await act(async () => { bekleyen[0]?.({ text: PLAN, model: "sahte" }); });
    expect(await screen.findByText("2/2 Taslak yazılıyor…")).toBeTruthy();
    await act(async () => { bekleyen[1]?.({ text: "Sayın Mahkeme, cevaplarımız aşağıdadır.", model: "sahte" }); });
    expect(await screen.findByText(/cevaplarımız aşağıdadır/)).toBeTruthy();
    expect(screen.queryByText("2/2 Taslak yazılıyor…")).toBeNull();
  });

  it("the waiting line says how many documents are being read", async () => {
    let coz: (y: { text: string; model: string }) => void = () => undefined;
    await kur({ model: { sample: () => new Promise((c) => (coz = c)) }, belgeler: kaynak() });
    await agentAc();
    klasoruAc();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Dava dilekçesi.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    fireEvent.change(kutu(), { target: { value: "Özetle." } });
    await gonder();
    expect(await screen.findByText("1 belge okunuyor…")).toBeTruthy();
    await act(async () => { coz({ text: "Bitti.", model: "sahte" }); });
    await screen.findByText("Bitti.");
  });

  it("the line under the answer names what was read, the office role and the seconds, never a provider or a model id", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Cevap metni", model: "claude-sonnet-4-5" }) }, belgeler: kaynak(), anahtarlar: { kendi: [{ anahtar: "kendi-anahtar-123456789012" }], modeller: ["claude-sonnet-4-5"] } });
    const satirNo = (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").length || 1) + 1;
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 1, "asistanModelleri");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 2, JSON.stringify({ hizli: { anahtar: "ofis:1", model: "claude-haiku-4-5" }, ayrintili: { anahtar: "ofis:1", model: "claude-sonnet-4-5" } }));
    await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
    render(<OturumSaglayici oturum={t.oturum}><DosyaSayfa no="D-0001" okuma={ofis()} simdi={AN} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Bir soru." } });
    await gonder();
    await screen.findByText("Cevap metni");
    const satir = document.querySelector(".as2-sessiz") as HTMLElement;
    expect(satir.textContent).toMatch(/Büro modeli · \d+ sn/);
    expect(satir.textContent).not.toMatch(/claude|anthropic/i);
  });
});

describe("18-A-07 errors are cards; the question comes back", () => {
  it("a refused key leaves the thread unchanged, shows one card with its button, and the question is back in the box", async () => {
    await kur({ model: { sample: async () => { throw new Error("401 invalid x-api-key"); } }, belgeler: kaynak() });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Kira bedeli ne olur?" } });
    await gonder();
    const kart = await screen.findByRole("alert");
    expect(kart.textContent).toBeTruthy();
    expect(document.querySelectorAll(".as2-mesaj").length).toBe(0);
    expect(kutu().value).toBe("Kira bedeli ne olur?");
    expect(document.body.textContent).not.toContain("anahtarınızı girin");
  });

  it("the job comes back with the question; the thread keeps earlier answers untouched", async () => {
    let say = 0;
    await kur({ model: { sample: async () => { if (say++ === 0) return { text: "İlk yanıt", model: "sahte" }; throw new Error("401 invalid x-api-key"); } }, belgeler: kaynak() });
    await agentAc();
    fireEvent.change(kutu(), { target: { value: "Birinci" } });
    await gonder();
    await screen.findByText("İlk yanıt");
    komut("dilekçe");
    fireEvent.change(kutu(), { target: { value: "Cevap dilekçesi yaz." } });
    await gonder();
    await screen.findByRole("alert");
    expect(screen.getByText("İlk yanıt")).toBeTruthy();
    expect(screen.queryByText("Cevap dilekçesi yaz.", { selector: ".as2-ben p" })).toBeNull();
    expect(kutu().value).toBe("Cevap dilekçesi yaz.");
    expect(screen.getByRole("button", { name: "Görevi kaldır: Belge yaz" })).toBeTruthy();
  });
});

describe("18-A-08 one memory per file", () => {
  it("F8: the history sent is the last six turns of the file's conversation, whatever document each was said about", async () => {
    const istemler: string[] = [];
    const t = Date.now();
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "Birinci taslak sorusu", at: t - 9, belge: "b1" });
    dosyaMesajiEkle("D-0001", { kim: "model", metin: "Birinci taslak yanıtı", at: t - 8, belge: "b1" });
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "İkinci taslak sorusu", at: t - 7, belge: "b2" });
    dosyaMesajiEkle("D-0001", { kim: "model", metin: "İkinci taslak yanıtı", at: t - 6 });
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Yeni yanıt", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    // a file opened again is empty (only the greeting and the box); the earlier conversation is one tap away under Geçmiş
    expect(screen.queryByText("Birinci taslak sorusu")).toBeNull();
    expect(document.querySelector(".ag-selam")).not.toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Geçmiş" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Birinci taslak sorusu/ }));
    fireEvent.change(kutu(), { target: { value: "Yeni soru" } });
    await gonder();
    await screen.findByText("Yeni yanıt");
    for (const parca of ["Birinci taslak sorusu", "Birinci taslak yanıtı", "İkinci taslak sorusu", "İkinci taslak yanıtı"]) expect(istemler[0]).toContain(parca);
  });

  it("only the last six turns are sent", async () => {
    const istemler: string[] = [];
    const t = Date.now();
    for (let i = 0; i < 10; i++) dosyaMesajiEkle("D-0001", { kim: i % 2 ? "model" : "ben", metin: `satir-${i}`, at: t - 100 + i });
    await kur({ model: { sample: async (i) => (istemler.push(i), { text: "Yeni yanıt", model: "sahte" }) }, belgeler: kaynak() });
    await agentAc();
    fireEvent.click(await screen.findByRole("button", { name: "Geçmiş" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /satir-0/ }));
    fireEvent.change(kutu(), { target: { value: "Yeni soru" } });
    await gonder();
    await screen.findByText("Yeni yanıt");
    expect(istemler[0]).not.toContain("satir-3");
    expect(istemler[0]).toContain("satir-4");
    expect(istemler[0]).toContain("satir-9");
  });
});
