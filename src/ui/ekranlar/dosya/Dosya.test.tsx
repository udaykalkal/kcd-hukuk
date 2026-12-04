// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKlasoru, BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { taslakMetinden, taslaklarOku, taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "./Dosya";

type Secenek = NonNullable<Parameters<typeof sahteOturum>[0]>;
type Kaynak = NonNullable<Secenek["belgeler"]>;

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };

const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL", "MAHKEME", "ESAS NO", "BÜRO", "SORUMLU AVUKAT", "KARŞI VEKİL", "DAVA DEĞERİ", "MÜVEKKİL NO"];
const OZET = ["KCD NO", "DOSYA NO", "ÖZET", "DÜZENLEYEN", "TARİH"];

function ofis(satir: Partial<Record<string, string>> = {}, ozetler?: string[][]): OfisIzgara {
  const s = { kayit: "D-0001", konu: "Alacak davası", durum: "Derdest", asama: "", drive: "", karsi: "", sonraki: "", muvekkil: "", merci: "", esas: "", buro: "", sorumlu: "", karsiVekil: "", davaDegeri: "", muvekkilNo: "", ...satir };
  const okuma: OfisIzgara = {
    davalar: [DAVA, [s.kayit, s.konu, s.durum, s.asama, s.drive, s.karsi, s.sonraki, s.muvekkil, s.merci, s.esas, s.buro, s.sorumlu, s.karsiVekil, s.davaDegeri, s.muvekkilNo]],
    icra: [],
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: [],
    durusmalar: [],
  };
  if (ozetler) okuma.ozetler = ozetler;
  return okuma;
}

const dosya = (id: string, ad: string, degisti = "2026-11-02T10:00:00Z"): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti });
const klasor = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "klasor", mime: "", boyut: 0, degisti: "2026-11-01T10:00:00Z" });

function kaynak(icerik: Record<string, BelgeOgesi[]>, hata = false, bekle = false): Kaynak & { okunan: string[]; listelenen: string[] } {
  const okunan: string[] = [];
  const listelenen: string[] = [];
  return {
    okunan,
    listelenen,
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => {
      listelenen.push(id);
      if (bekle) return new Promise(() => undefined);
      if (hata) return { ok: false, kod: "baglanti_yok" };
      const ust: BelgeKlasoru["ust"] = id === KOK.id ? null : KOK.id;
      return { ok: true, deger: { klasor: { id, ad: id, ust, kok: KOK }, ogeler: icerik[id] ?? [] } };
    },
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
  };
}

beforeEach(() => {
  location.hash = ""; // a tab chosen in one test is part of the address (2.7)
  localStorage.clear();
  taslaklariTemizle();
});
afterEach(cleanup);

/** A connected session (person AY) with the made-up office; `secenek` adds a model and/or documents. */
async function kur(sayfa: ReactElement, secenek: Secenek = {}) {
  const t = sahteOturum({ kimlik: "ayse@example.test", ...secenek });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}>{sayfa}</OturumSaglayici>);
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}

const sekmeAc = (ad: string) => fireEvent.click(screen.getByRole("tab", { name: ad }));

const sayfa = (okuma: OfisIzgara) => <DosyaSayfa no="D-0001" okuma={okuma} simdi={AN} />;

const metinde = (r: RegExp | string) => (_: string, el: Element | null) => !!el && (typeof r === "string" ? el.textContent === r : r.test(el.textContent ?? "")) && ![...el.children].some((c) => (typeof r === "string" ? c.textContent === r : r.test(c.textContent ?? ""))); // a meta line is split into spans (2.22)

describe("Dosya page: a merged dosya", () => {
  it("opens a page that says where it went, with a link to it, and no dosya page", () => {
    const okuma: OfisIzgara = { ...ofis(), davalar: [["KCD NO", "DURUM", "NOTLAR"], ["D-0001", "Birleştirildi", "→ D-0007 ile birleştirildi (23.11.2026, AY)"], ["D-0007", "Derdest", ""]] };
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(okuma)}</OturumSaglayici>);
    expect(screen.getByRole("heading", { name: "D-0001 birleştirildi" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "D-0007" }).getAttribute("href")).toBe("#dosyalar?k=D-0007");
    expect(screen.queryByRole("button", { name: "İşlemler" })).toBeNull();
  });
});

describe("19-SON-04: the file's tabs and its address", () => {
  const SEKMELER: [RegExp, string][] = [[/^Özet/, ""], [/^Hazırlık/, "hazirlik"], [/^Belgeler/, "belgeler"], [/^İş/, "is"], [/^Mali/, "mali"], [/^Geçmiş/, "gecmis"], [/^Bilgiler/, "bilgiler"]];
  const parametre = () => new URLSearchParams(location.hash.split("?")[1] ?? "").get("s") ?? "";
  it("each tab pressed writes its address; an address that arrives later opens its tab", async () => {
    location.hash = "#dosyalar?k=D-0001";
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis())}</OturumSaglayici>);
    for (const [ad, id] of SEKMELER) {
      fireEvent.click(screen.getByRole("tab", { name: ad }));
      expect(parametre()).toBe(id);
    }
    for (const [ad, id] of SEKMELER) {
      location.hash = id ? `#dosyalar?k=D-0001&s=${id}` : "#dosyalar?k=D-0001";
      fireEvent(window, new HashChangeEvent("hashchange"));
      await waitFor(() => expect(screen.getByRole("tab", { name: ad }).getAttribute("aria-selected")).toBe("true"));
    }
  });
});

describe("Dosya page: header and dead controls", () => {
  it("shows no control that can never work, and a real Drive link when the folder is bound", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ drive: "https://drive.google.com/drive/folders/klasor12345" }))}</OturumSaglayici>);
    for (const ad of ["Müvekkile yaz", "Belge yükle", "Tabloda aç", "Belge yazılmaz"]) expect(screen.queryByRole("button", { name: ad })).toBeNull();
    // 2.21: the folder is a line of İşlemler (the header keeps Asistan, Müvekkil raporu and ⋯ on one right edge)
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    const baglanti = screen.getByRole("menuitem", { name: "Drive klasörü" });
    expect(baglanti.getAttribute("href")).toBe("https://drive.google.com/drive/folders/klasor12345");
    expect(baglanti.getAttribute("target")).toBe("_blank");
    expect(baglanti.getAttribute("rel")).toBe("noopener");
  });

  it("has no Drive link without a folder, shows the status in its tone and the next date in the urgency tone", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ sonraki: "24.11.2026 10:30", durum: "İstinaf" }))}</OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    expect(screen.queryByRole("menuitem", { name: "Drive klasörü" })).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.querySelector(".dyh-numara .rozet")?.textContent).toBe("İstinaf");
    // 19-F1 (point 9): on Özet the cards say the next thing; the line above the tabs shows on every other tab
    expect(screen.queryByText(/^Sıradaki:/)).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Geçmiş" }));
    const satir = screen.getByText(/^Sıradaki:/).closest(".dyh-siradaki");
    expect(satir?.textContent).toContain("24.11.2026 10:30");
  });

  it("at 15:00 a 10:35 hearing reads 'Duruşmanın sonucu bekleniyor · bugün 10:35' with Sonucu gir, and is not the next date", () => {
    const okuma = ofis();
    okuma.durusmalar = [["KCD NO", "DOSYA KCD NO", "TARİH", "SAAT", "MAHKEME"], ["E-0700-ab", "D-0001", "23.11.2026", "10:35", "İstanbul 23. İş Mahkemesi"], ["E-0701-cd", "D-0001", "30.11.2026", "10:00", "İstanbul 23. İş Mahkemesi"]];
    render(<OturumSaglayici oturum={sahteOturum().oturum}><DosyaSayfa no="D-0001" okuma={okuma} simdi={new Date("2026-11-23T12:00:00Z")} /></OturumSaglayici>);
    // 2.21: on Özet the waiting hearing is the first line of the card, with its orange pill
    const bekleyen = screen.getByText("Duruşmanın sonucu bekleniyor").closest(".dy-sira-satir");
    expect(bekleyen?.textContent).toContain("Bugün 10:35");
    expect(bekleyen?.textContent).toContain("Sonuç bekliyor");
    expect(screen.queryByText(/^Sıradaki:/)).toBeNull();
    expect(screen.queryByText(/^Sıradaki: 23\.11\.2026/)).toBeNull();
  });

  it("says so in the card when nothing is coming", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis())}</OturumSaglayici>);
    expect(screen.queryByText(/^Sıradaki:/)).toBeNull();
    expect(screen.getByRole("region", { name: "Sıradaki duruşma, süre ve görevler" }).textContent).toContain("Yaklaşan duruşma ya da süre yok.");
  });

  it("2.22: the Özet tab has no 'Son işlemler' card, and 'Sıradaki duruşma, süre ve görevler' is its own card beside the summary, not inside it", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis())}</OturumSaglayici>);
    expect(screen.queryByRole("region", { name: "Son işlemler" })).toBeNull();
    const sira = screen.getByRole("region", { name: "Sıradaki duruşma, süre ve görevler" });
    const ozet = screen.getByRole("region", { name: "Dava özeti" });
    expect(ozet.contains(sira)).toBe(false);
    expect(ozet.parentElement).toBe(sira.parentElement);
    expect(ozet.compareDocumentPosition(sira) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // the summary is first (left); a phone moves Sıradaki up by CSS
  });

  it("shows the stage line muted when no stage is recorded, and fills the current stage otherwise", () => {
    const { unmount } = render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ durum: "" }))}</OturumSaglayici>);
    expect(screen.getAllByText("Aşama girilmemiş").length).toBeGreaterThan(0);
    expect(document.querySelector(".asama-simdiki")).toBeNull();
    unmount();
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ asama: "Yargılama" }))}</OturumSaglayici>);
    expect(screen.queryByText("Aşama girilmemiş")).toBeNull();
    expect(document.querySelector(".asama-simdiki")?.textContent).toContain("Tahkikat");
    expect(document.querySelectorAll(".asama-bitti").length).toBe(2);
  });
});

describe("Dosya page: Bilgiler panel", () => {
  it("lists only filled fields, shows the empty ones on request, and never prints the raw Drive address", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ drive: "https://drive.google.com/drive/folders/klasor12345", asama: "C3 YAPILACAK" }))}</OturumSaglayici>);
    sekmeAc("Bilgiler");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).queryByText("Bağlı dosya")).toBeNull();
    // 19-UA-02: the stage is shown by its name, never the imported code
    expect(within(panel).queryByText("C3 YAPILACAK")).toBeNull();
    expect(within(panel).queryByRole("link", { name: /Drive klasörü/ })).toBeNull();
    expect(panel.textContent).not.toContain("https://drive.google.com");
    fireEvent.click(within(panel).getByRole("button", { name: "Tüm alanları göster" }));
    expect(within(panel).getByText("Bağlı dosya")).toBeTruthy();
    fireEvent.click(within(panel).getByRole("button", { name: "Boş alanları gizle" }));
    expect(within(panel).queryByText("Bağlı dosya")).toBeNull();
  });

  it("clamps a long other-side text with devamı", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({ karsi: "Karşı taraf şirketi. ".repeat(30) }))}</OturumSaglayici>);
    sekmeAc("Bilgiler");
    const devam = screen.getByRole("button", { name: "devamı" });
    expect(document.querySelector(".dy-kisa")).not.toBeNull();
    fireEvent.click(devam);
    expect(document.querySelector(".dy-kisa")).toBeNull();
  });
});

describe("Dosya page: Belgeler tab lists the Drive folder in place", () => {
  it("says so when no folder is bound, and keeps Yeni belge", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis())}</OturumSaglayici>);
    sekmeAc("Belgeler");
    expect(screen.getByText("Bu dosyaya Drive klasörü bağlanmamış.")).toBeTruthy();
    // 19-UA-09: inside a card only a small "Ekle"
    expect(screen.queryByRole("button", { name: "Yeni belge" })).toBeNull();
    expect(screen.getByRole("button", { name: "Belge ekle" }).textContent).toBe("Ekle");
    expect(screen.queryByText("Bu dosyada yazılanlar")).toBeNull();
    expect(screen.getByRole("tabpanel").textContent).not.toContain("Kaydedilmedi. Kaydetmek için önce büroyu açın ve adınızı seçin.");
  });

  it("shows files and folders, opens a folder in place, goes back, and opens a file in Drive", async () => {
    const k = kaynak({ klasor12345: [klasor("alt1", "Ekler"), dosya("f1", "Dava dilekçesi.pdf")], alt1: [dosya("f2", "Cevap.pdf")] });
    await kur(sayfa(ofis({ drive: "https://drive.google.com/drive/folders/klasor12345" })), { belgeler: k });
    sekmeAc("Belgeler");
    const dilekce = await screen.findByText("Dava dilekçesi");
    const baglanti = dilekce.closest("a");
    expect(baglanti?.getAttribute("href")).toContain("/file/d/f1");
    expect(baglanti?.getAttribute("target")).toBe("_blank");
    expect(screen.getByText(metinde("02.11.2026 · 2 KB"))).toBeTruthy();
    expect(document.body.textContent).not.toContain("https://drive.google.com/drive/folders/klasor12345");
    fireEvent.click(screen.getByText("Ekler"));
    expect(await screen.findByText("Cevap")).toBeTruthy();
    expect(k.listelenen).toEqual(["klasor12345", "alt1"]);
    fireEvent.click(screen.getByText("Üst klasör"));
    expect(await screen.findByText("Dava dilekçesi")).toBeTruthy();
    expect(screen.queryByText("Üst klasör")).toBeNull();
  });

  it("says the documents are being read while the list is on its way", async () => {
    await kur(sayfa(ofis({ drive: "klasor12345" })), { belgeler: kaynak({}, false, true) });
    sekmeAc("Belgeler");
    expect(await screen.findByText("Belgeler okunuyor…")).toBeTruthy();
  });

  it("says an empty folder is empty", async () => {
    await kur(sayfa(ofis({ drive: "klasor12345" })), { belgeler: kaynak({}) });
    sekmeAc("Belgeler");
    expect(await screen.findByText("Bu klasörde belge yok.")).toBeTruthy();
  });

  it("shows the refusal with a retry button", async () => {
    await kur(sayfa(ofis({ drive: "klasor12345" })), { belgeler: kaynak({}, true) });
    sekmeAc("Belgeler");
    expect((await screen.findByRole("alert")).textContent).toBe(hataMetni("baglanti_yok"));
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("18-SON-05: the word is Asistan", () => {
  it("the header button that hides the side panel is named Asistan, never Agent", async () => {
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "x", model: "sahte" }) } });
    // 2.21: the button is hidden while the panel is open (the panel folds itself); folded, it is the way back
    expect(screen.queryByRole("button", { name: /^Asistan.ı gizle$/ })).toBeNull();
    expect(screen.getByRole("complementary", { name: "Dosya paneli" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Agent/ })).toBeNull();
  });
});

describe("Dosya page: Dava özeti", () => {
  const OZETLER = [OZET, ["OZ-D-0001", "D-0001", "Alacak davası.\nBilirkişi raporu bekleniyor.", "GC", "20.11.2026 10:30"]];

  it("shows the saved summary with its author line, line breaks kept", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}>{sayfa(ofis({}, OZETLER))}</OturumSaglayici>);
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    expect(kart.querySelector(".dy-ozet-metin")?.textContent).toBe("Alacak davası.\nBilirkişi raporu bekleniyor.");
    expect(within(kart).getByText("GC · 20.11.2026 10:30")).toBeTruthy();
  });

  it("says no summary was written, and offers no Asistan button without a model", async () => {
    await kur(sayfa(ofis()));
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    expect(within(kart).getByText("Bu dosya için özet yazılmadı.")).toBeTruthy();
    expect(within(kart).queryByRole("button", { name: /Özeti yaz|Güncelle/ })).toBeNull();
    // nothing to edit yet: the hand-written way says so
    expect(within(kart).getByRole("button", { name: "Elle yaz" })).toBeTruthy();
  });

  it("Düzenle then Kaydet runs the command and the new text shows", async () => {
    const t = await kur(sayfa(ofis({}, OZETLER)));
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    fireEvent.click(within(kart).getByRole("button", { name: "Düzenle" }));
    const kutu = within(kart).getByRole("textbox") as HTMLTextAreaElement;
    expect(kutu.value).toBe("Alacak davası.\nBilirkişi raporu bekleniyor.");
    expect(kutu.maxLength).toBe(2000);
    fireEvent.change(kutu, { target: { value: "Yeni özet metni." } });
    expect(within(kart).getByText("16 / 2000")).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(kart).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(within(kart).queryByRole("textbox")).toBeNull());
    expect(kart.querySelector(".dy-ozet-metin")?.textContent).toBe("Yeni özet metni.");
    expect(within(kart).getByText("AY · 23.11.2026")).toBeTruthy();
    const satirlar = t.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "ÖZET") as string[][];
    expect(JSON.stringify(satirlar)).toContain("Yeni özet metni.");
  });

  it("Vazgeç leaves the saved text as it was", async () => {
    await kur(sayfa(ofis({}, OZETLER)));
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    fireEvent.click(within(kart).getByRole("button", { name: "Düzenle" }));
    fireEvent.change(within(kart).getByRole("textbox"), { target: { value: "Vazgeçilecek" } });
    fireEvent.click(within(kart).getByRole("button", { name: "Vazgeç" }));
    expect(kart.querySelector(".dy-ozet-metin")?.textContent).toBe("Alacak davası.\nBilirkişi raporu bekleniyor.");
  });

  it("a refusal keeps the text in the box and shows the reason", async () => {
    await kur(sayfa(ofis()));
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    fireEvent.click(within(kart).getByRole("button", { name: "Elle yaz" }));
    fireEvent.change(within(kart).getByRole("textbox"), { target: { value: "Müvekkil 12345678901 numaralı." } });
    await act(async () => {
      fireEvent.click(within(kart).getByRole("button", { name: "Kaydet" }));
    });
    expect((await within(kart).findByRole("alert")).textContent).toBe(hataMetni("tc_kimlik_yasak"));
    expect((within(kart).getByRole("textbox") as HTMLTextAreaElement).value).toBe("Müvekkil 12345678901 numaralı.");
  });

  it("with a model, the streamed text lands in the edit box unsaved, with the note", async () => {
    const k = kaynak({ klasor12345: [dosya("f1", "Dava dilekçesi.pdf"), dosya("f2", "Cevap.pdf")] });
    const t = await kur(sayfa(ofis({ drive: "klasor12345" })), {
      model: { sample: async (_istem: string, secenek: { akis?: (p: string) => void }) => (secenek.akis?.("Taslak "), secenek.akis?.("özet."), { text: "Taslak özet.", model: "sahte" }) },
      belgeler: k,
    });
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    await act(async () => {
      fireEvent.click(within(kart).getByRole("button", { name: "Özeti yaz" }));
    });
    const kutu = (await within(kart).findByRole("textbox")) as HTMLTextAreaElement;
    expect(kutu.value).toBe("Taslak özet.");
    // the shared answer line: the draft is only for review, and what was read can be opened
    expect(within(kart).getByText("Okuyup düzeltin, sonra Kaydet.")).toBeTruthy();
    expect(within(kart).getByRole("button", { name: "2 belge okundu" })).toBeTruthy();
    expect(k.okunan.sort()).toEqual(["f1", "f2"]);
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "ÖZET"))).not.toContain("Taslak özet.");
  });

  it("Güncelle keeps the previous text visible and cuts a draft over 2000 characters at a sentence end", async () => {
    const uzun = "Bir cümle burada biter. ".repeat(100);
    await kur(sayfa(ofis({}, OZETLER)), { model: { sample: async () => ({ text: uzun, model: "sahte" }) }, belgeler: kaynak({}) });
    const kart = screen.getByRole("region", { name: "Dava özeti" });
    await act(async () => {
      fireEvent.click(within(kart).getByRole("button", { name: "Güncelle" }));
    });
    const kutu = (await within(kart).findByRole("textbox")) as HTMLTextAreaElement;
    expect([...kutu.value].length).toBeLessThanOrEqual(2000);
    expect(kutu.value.endsWith(".")).toBe(true);
    expect(within(kart).getByText("Özet 2.000 karaktere kısaltıldı.")).toBeTruthy();
    expect(within(kart).getByText("Önceki özet")).toBeTruthy();
    expect(within(kart).getByText(/Bilirkişi raporu bekleniyor\./)).toBeTruthy();
    fireEvent.click(within(kart).getByRole("button", { name: "Vazgeç" }));
    expect(within(kart).queryByText("Önceki özet")).toBeNull();
  });
});

describe("Dosya page: the draft open in the side panel and the Asistan", () => {
  const sor = async (metin: string) => {
    fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: metin } });
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  };

  it("E03: an old draft of the file with the editor closed is no target: a question gets a plain answer with Kopyala and no Taslağa uygula", async () => {
    taslakMetinden("Cevap dilekçesi", "Sayın Mahkeme,\n\nCevaplarımız aşağıdadır.", AN.toISOString(), "AY", "D-0001");
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "Önerilen paragraf.", model: "sahte" }) } });
    await sor("Bir paragraf öner.");
    expect(await screen.findByText("Önerilen paragraf.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kopyala" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Taslağa uygula" })).toBeNull();
    expect(document.querySelector(".ag-sar[hidden] .docwin")).toBeNull();
  });

  /** The draft is opened the one way there is: from the file's list, as a full page. */
  const taslagiAc = async () => {
    fireEvent.click(screen.getByRole("tab", { name: "Belgeler" }));
    fireEvent.click(await screen.findByText("Cevap dilekçesi"));
    await waitFor(() => expect(document.querySelector(".dosya-editor .docwin.is-page")).not.toBeNull());
  };
  const eskiTaslak = () => taslakMetinden("Cevap dilekçesi", "Sayın Mahkeme,\n\nCevaplarımız aşağıdadır.", AN.toISOString(), "AY", "D-0001");

  it("2.24: a draft in the list opens full page, and there is no second way beside it", async () => {
    eskiTaslak();
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "x", model: "sahte" }) } });
    fireEvent.click(screen.getByRole("tab", { name: "Belgeler" }));
    await screen.findByText("Cevap dilekçesi");
    expect(screen.queryByRole("link", { name: "Tam sayfa" })).toBeNull();
    await taslagiAc();
    expect(screen.queryByRole("button", { name: /Sohbete dön/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Dosyaya dön/ }));
    expect(document.querySelector(".dosya-editor")).toBeNull();
    expect(screen.getByRole("tab", { name: "Belgeler" }).getAttribute("aria-selected")).toBe("true");
  });

  it("2.24: with the draft full page there is one conversation box, and what was typed goes with it and comes back", async () => {
    eskiTaslak();
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "x", model: "sahte" }) } });
    fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: "yarım kalan soru" } });
    await taslagiAc();
    const kutular = () => screen.getAllByLabelText("Asistana yazın") as HTMLTextAreaElement[];
    expect(kutular()).toHaveLength(1);
    expect(kutular()[0]!.closest(".dosya-editor")).not.toBeNull();
    expect(kutular()[0]!.value).toBe("yarım kalan soru");
    fireEvent.click(screen.getByRole("button", { name: /Dosyaya dön/ }));
    expect(kutular()).toHaveLength(1);
    expect(kutular()[0]!.closest(".dosya-split")).not.toBeNull();
    expect(kutular()[0]!.value).toBe("yarım kalan soru");
  });

  it("a draft the lawyer opened stays the target (its handle is passed) after going back to the file", async () => {
    eskiTaslak();
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "Önerilen paragraf.", model: "sahte" }) } });
    await taslagiAc();
    fireEvent.click(screen.getByRole("button", { name: /Dosyaya dön/ }));
    expect(document.querySelector(".ag-sar[hidden] .docwin")).not.toBeNull();
    // a plain question is still only an answer; a paper job's answer can go in at the caret
    await sor("Bir paragraf öner.");
    expect(await screen.findByText("Önerilen paragraf.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Taslağa uygula|İmlece ekle/ })).toBeNull();
    const kutu = screen.getByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "/dilekçe" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    await sor("Cevap paragrafı yaz.");
    expect(await screen.findByRole("button", { name: "İmlece ekle" })).toBeTruthy();
  });

  it("the one conversation writes into the open page, signed with the lawyer's initials", async () => {
    eskiTaslak();
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "Önerilen paragraf.", model: "sahte" }) } });
    await taslagiAc();
    const kutu = screen.getByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "/dilekçe" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: "Cevap paragrafı yaz." } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    const ekle = await screen.findByRole("button", { name: "İmlece ekle" });
    await act(async () => { fireEvent.click(ekle); });
    expect(taslaklarOku()[0]?.surumler[0]).toMatchObject({ ne: "Asistan yanıtı taslağa uygulandı", kim: "AY" });
  });
});

describe("18-A-11 the client report goes through the same engine", () => {
  it("a refused key in the client report shows the shared error card and the report's sections stay as they were", async () => {
    let istek = "";
    await kur(sayfa(ofis()), { model: { sample: async (i) => { istek = i; throw new Error("401 invalid x-api-key"); } } });
    fireEvent.click(screen.getByRole("button", { name: "Müvekkil raporu" }));
    const pencere = await screen.findByRole("dialog");
    await act(async () => { fireEvent.click(within(pencere).getByRole("button", { name: "Asistanla yaz" })); });
    expect((await within(pencere).findByRole("alert")).textContent).toBeTruthy();
    // the call is the engine's decision for this door: a plain answer in one shot, for the client, with no documents
    expect(istek).toContain("GÖREV\nSoruyu yanıtla");
    expect(istek).toContain("SON HATIRLATMA");
  });
});

describe("18-A-12 opening the editor creates nothing", () => {
  it("F7: 'Düzenleyiciyi aç' and leaving stores nothing: the file's 'Bu dosyada yazılanlar' stays empty", async () => {
    await kur(sayfa(ofis()), { model: { sample: async () => ({ text: "x", model: "sahte" }) } });
    expect(taslaklarOku()).toHaveLength(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Belge düzenleyicisini aç" })[0]!);
    await waitFor(() => expect(document.querySelector(".docwin, [contenteditable]")).not.toBeNull());
    expect(taslaklarOku()).toHaveLength(0);
    // leave: back to the file, then the Belgeler tab
    const geri = screen.queryAllByRole("button", { name: /Dosyaya dön|‹/ })[0];
    if (geri) fireEvent.click(geri);
    cleanup();
    expect(taslaklarOku()).toHaveLength(0);
  });
});
