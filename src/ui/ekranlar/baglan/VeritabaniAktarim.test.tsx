// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { red } from "../../../cekirdek/yanit";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { dbKapisiSahte, type SahteDbKapisi, type VeritabaniKapisi } from "../../../oturum/sahteVeritabani";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { VeritabaniAktarimPaneli } from "./VeritabaniAktarim";

afterEach(cleanup);

const DAVALAR = "DAVALAR"; // katman: baslik-degil
const PENCERE = "Veritabanına aktarım (deneme)";

/** Dosyalar with capital letters and a name that may be two people, so the report has lines to show. */
const kirli: Satir[] = [
  { kayit: "D-0201", buro: "KCD", durum: "DERDEST", sorumlu: "ay", acilis: "02.03.2026", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "KAÇMAZ GRUP" },
  { kayit: "D-0202", buro: "KCD", durum: "Derdest", acilis: "05.04.2026", merci: "İstanbul 9. Asliye Hukuk Mahkemesi", esas: "2026/88", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "1- ALİ VELİ 2- AYŞE VELİ", sorumlu: "MEHMET ZORLU" },
];
/** The dosya the made-up office's hearing belongs to, kept when a test replaces the dosya list. */
const D_0118: Satir = { kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "İstanbul 3. Asliye Hukuk Mahkemesi", esas: "2026/41", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
const cok: Satir[] = Array.from({ length: 60 }, (_, i) => ({ kayit: `D-${String(301 + i).padStart(4, "0")}`, buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "ISTANBUL 5 IS MAH.", esas: `2026/${i + 1}`, muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }));

const ac = (o: Parameters<typeof OturumSaglayici>[0]["oturum"]) =>
  render(
    <OturumSaglayici oturum={o}>
      <ListeKarti etiket="Yönetim araçları"><VeritabaniAktarimPaneli /></ListeKarti>
    </OturumSaglayici>,
  );

/** The card is on the page; its "Aç" opens the window of the tool. */
const hazir = async (ek: { dava?: Satir[]; kapi?: VeritabaniKapisi | null; yonetici?: boolean; masrafBagsiz?: boolean } = {}) => {
  const kapi = ek.kapi === undefined ? dbKapisiSahte() : ek.kapi;
  const k = await kur({}, undefined, { ...(ek.dava ? { dava: [...ek.dava, D_0118] } : {}), ...(kapi ? { veritabani: kapi } : {}), yonetici: ek.yonetici ?? true });
  // the made-up office has one expense line with no client; it stays untied (listed under Eşleşmemiş) and blocks nothing. A test that
  // wants a real inconsistency has the line point at a müvekkil that is not there.
  if (ek.masrafBagsiz) {
    await k.sheets.yaz(SAHTE_DOSYA.masraf as string, "'MASRAF DEFTERİ'!C2", [["M-8888"]]); // katman: baslik-degil
    await k.o.baglan();
  }
  ac(k.o);
  await screen.findByRole("button", { name: /Veritabanına aktarım/ });
  fireEvent.click(screen.getByRole("button", { name: /Veritabanına aktarım/ }));
  await screen.findByRole("dialog", { name: PENCERE });
  return { ...k, kapi: kapi as SahteDbKapisi };
};

const onizle = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Önizle" }));
  await screen.findByRole("table", { name: "Türe göre kayıt sayısı" });
};

const sekme = (ad: string) => fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${ad}`) }));

/** The Veritabanı tab, where the write is. */
const yazSekmesi = () => fireEvent.click(screen.getByRole("tab", { name: "Veritabanı" }));
const yaz = () => {
  fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
  fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
};

describe("Veritabanına aktarım: who sees it", () => {
  it("is not there before the tables are read", () => {
    ac(sahteOturum({ anahtarlar: { yonetici: true } }).oturum);
    expect(screen.queryByRole("button", { name: /Veritabanına aktarım/ })).toBeNull();
  });

  it("a person who is not a yönetici does not see it", async () => {
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: false });
    ac(k.o);
    await waitFor(() => expect(screen.queryByRole("button", { name: /Veritabanına aktarım/ })).toBeNull());
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
  });

  it("a host with no key store (so no way to know) does not show it either", async () => {
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte() });
    ac(k.o);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /Veritabanına aktarım/ })).toBeNull();
  });

  it("a yönetici sees a row with one line and the whole row is the button; the window holds a labelled date, today by default", async () => {
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: true });
    ac(k.o);
    const kart = await screen.findByRole("button", { name: /Veritabanına aktarım/ });
    expect(kart.textContent).toContain("Henüz önizlenmedi");
    expect(kart.textContent).toContain("Henüz yazılmadı");
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
    expect(screen.queryByLabelText("Devir günü")).toBeNull();
    fireEvent.click(kart);
    const gun = (await screen.findByLabelText("Devir günü")) as HTMLInputElement;
    expect(gun.placeholder).toBe("GG.AA.YYYY");
    expect(gun.value).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
  });
});

describe("Veritabanına aktarım: preview", () => {
  it("shows the counts per kind in a two-column table and writes nothing", async () => {
    const { sheets, kapi } = await hazir({ dava: kirli });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    await onizle();
    const tablo = within(screen.getByRole("table", { name: "Türe göre kayıt sayısı" }));
    expect(tablo.getByText("Dosyalar").parentElement?.textContent).toMatch(/\d+/);
    expect(tablo.getAllByRole("columnheader")).toHaveLength(3);
    expect(tablo.getByText("Müvekkiller")).toBeTruthy();
    expect(tablo.getByText("Kişiler")).toBeTruthy();
    expect(screen.getByText(/Önizleme hazır: \d+ kayıt/)).toBeTruthy();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
    expect(kapi?.istekler).toEqual([]);
  });

  it("shows the totals as three small cards and the eight tabs", async () => {
    await hazir({ dava: kirli });
    await onizle();
    for (const ad of ["düzeltilen", "olduğu gibi bırakılan", "olası çift müvekkil"]) {
      expect(screen.getByText(ad).parentElement?.querySelector(".rk-deger")?.textContent).toMatch(/\d/);
    }
    const sekmeler = within(screen.getByRole("tablist", { name: "Aktarım raporu" })).getAllByRole("tab").map((t) => t.textContent);
    expect(sekmeler).toHaveLength(10);
    for (const ad of ["Özet", "Düzeltmeler", "Olduğu gibi bırakılanlar", "Olası çift müvekkil", "Denetimler", "Eşleşmemiş", "Onay bekleyen eşleşmeler", "Kısa listeler", "Diğer bulgular", "Veritabanı"]) {
      expect(sekmeler.some((s) => (s ?? "").startsWith(ad))).toBe(true);
    }
  });

  it("the corrections are filtered by kind and shown old → new", async () => {
    await hazir({ dava: kirli });
    await onizle();
    sekme("Düzeltmeler");
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "Mahkeme" } });
    const satirlar = within(screen.getByRole("list", { name: "Düzeltilen değerler" }));
    expect(satirlar.getByText(/D-0201 · merci: ISTANBUL 23 IS MAH\. → İstanbul 23\. İş Mahkemesi/)).toBeTruthy();
  });

  it("what is kept as typed is grouped by kind, then by value, with counts; nobody is asked", async () => {
    await hazir({ dava: kirli });
    await onizle();
    sekme("Olduğu gibi bırakılanlar");
    expect(within(screen.getByRole("list", { name: "Olduğu gibi bırakılanlar" })).getByText(/Ekipte olmayan kişi/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Göster Ekipte olmayan kişi" }));
    // the distinct values come first, with their row counts; the lines only when a value is opened
    const degerler = within(screen.getByRole("list", { name: "Ekipte olmayan kişi: değerler" }));
    expect(degerler.getByText("MEHMET ZORLU: 1 satır")).toBeTruthy();
    expect(screen.queryByText(/D-0202 · sorumlu/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Göster Ekipte olmayan kişi: MEHMET ZORLU" }));
    expect(screen.getByText(/D-0202 · sorumlu: MEHMET ZORLU/)).toBeTruthy();
  });

  it("the several parties of one name are a correction, not a question", async () => {
    await hazir({ dava: kirli });
    await onizle();
    sekme("Düzeltmeler");
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "Ad / unvan" } });
    expect(screen.getByText(/D-0202 · karsi: 1- ALİ VELİ 2- AYŞE VELİ → Ali Veli; Ayşe Veli/)).toBeTruthy();
  });

  it("the counts table has a column Müvekkile bağlı, N / N per kind", async () => {
    await hazir();
    await onizle();
    const t = within(screen.getByRole("table", { name: "Türe göre kayıt sayısı" }));
    expect(t.getByRole("columnheader", { name: "Müvekkile bağlı" })).toBeTruthy();
    expect(t.queryByText("muvekkilOzetleri")).toBeNull();
    expect(t.getByText("Müvekkil özetleri")).toBeTruthy();
    expect(t.getByText("Dosyalar").closest("tr")?.textContent).toMatch(/\d+ \/ \d+/);
  });

  it("the tab Denetimler shows each check with a tick, and the write is open when all pass", async () => {
    await hazir();
    await onizle();
    sekme("Denetimler");
    expect(screen.getByText(/Bütün denetimler geçti\./)).toBeTruthy();
    expect(screen.getByText(/Tarihi onarılan para satırı: \d/)).toBeTruthy();
    expect(within(screen.getByRole("table", { name: "Denetimler" })).getAllByText("✓ geçti").length).toBeGreaterThan(3);
    yazSekmesi();
    expect((screen.getByRole("button", { name: "Deneme veritabanına yaz" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed check shows the difference and closes the write with the reason; the report can still be downloaded", async () => {
    const { kapi } = await hazir({ masrafBagsiz: true });
    await onizle();
    sekme("Denetimler");
    expect(screen.getByText(/denetim geçmedi; veritabanına yazılmaz/)).toBeTruthy();
    expect(screen.getAllByText("✗ geçmedi").length).toBeGreaterThan(0);
    expect(screen.getByText(/tarihsiz gelir/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Raporu indir" })).toBeTruthy();
    yazSekmesi();
    expect((screen.getByRole("button", { name: "Deneme veritabanına yaz" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toMatch(/Veritabanına yazılmaz: 3 denetim geçmedi/);
    expect(kapi.istekler).toEqual([]);
  });

  it("the tab Eşleşmemiş lists what could not be tied with certainty by kind and typed name, and creates nothing", async () => {
    await hazir({ dava: [{ kayit: "D-0201", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "İstanbul 9. Asliye Hukuk Mahkemesi", esas: "2026/88", muvekkil: "Bilinmeyen Kişi" }] });
    await onizle();
    sekme("Eşleşmemiş");
    const t = within(screen.getByRole("table", { name: "Eşleşmemiş Dosyalar grupları" }));
    expect(t.getByText("Bilinmeyen Kişi")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /^Oluşturulan/ })).toBeNull();
    expect((screen.getByRole("link", { name: "Mali’de aç" }) as HTMLAnchorElement).getAttribute("href")).toBe("#mali?e=");
  });

  it("the tab Olası çift müvekkil is the one list for a person, with the pairs, the reason and the labels", async () => {
    await hazir();
    await onizle();
    sekme("Olası çift müvekkil");
    expect(screen.getByRole("tabpanel", { name: "Olası çift müvekkil" })).toBeTruthy();
    expect(screen.getByText(/yalnız önerilir, kendiliğinden yapılmaz/)).toBeTruthy();
  });

  it("storage-form changes are one muted line with Turkish names, and not listed as corrections", async () => {
    await hazir({ dava: kirli });
    await onizle();
    const satir = screen.getByText(/Biçim çevirileri: \d/);
    expect(satir.textContent).not.toMatch(/\b(bag|secim|sayi|evetHayir|paraBirimi|tarihSaat) \d/);
    expect(satir.textContent).toMatch(/bağlantı \d|seçim \d|sayı \d|tarih \d|tutar \d/);
    sekme("Düzeltmeler");
    expect(screen.queryByRole("option", { name: /Biçim/ })).toBeNull();
  });

  it("a long kind is paged 50 a page and can be searched", async () => {
    await hazir({ dava: cok });
    await onizle();
    sekme("Düzeltmeler");
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "Mahkeme" } });
    expect(within(screen.getByRole("list", { name: "Düzeltilen değerler" })).getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByText(/Sayfa 1 \/ 2/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    const ikinci = within(screen.getByRole("list", { name: "Düzeltilen değerler" })).getAllByRole("listitem").length;
    expect(ikinci).toBeGreaterThan(0);
    expect(ikinci).toBeLessThan(50);
    fireEvent.change(screen.getByLabelText("Düzeltilen değerler: ara"), { target: { value: "D-0307" } });
    const l = within(screen.getByRole("list", { name: "Düzeltilen değerler" })).getAllByRole("listitem");
    expect(l.length).toBeGreaterThan(0);
    expect(l.every((li) => (li.textContent ?? "").includes("D-0307"))).toBe(true);
    expect(screen.queryByText(/Sayfa \d+ \//)).toBeNull();
  });

  it("the empty collections are listed with the reason", async () => {
    await hazir();
    await onizle();
    const l = within(screen.getByRole("list", { name: "Boş gelen türler" }));
    expect(l.getByText("Anlaşmalar").closest("li")?.textContent).toMatch(/Sekme var/);
    expect(l.getByText("Taksitler").closest("li")?.textContent).toMatch(/Sekme var/);
  });

  it("there is one Deneme veritabanına yaz, not two", async () => {
    await hazir();
    await onizle();
    yazSekmesi();
    expect(screen.getAllByText("Deneme veritabanına yaz")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Deneme veritabanına yaz" })).toHaveLength(1);
  });

  it("the other findings come under one tab, and a group with no lines says Yok.", async () => {
    await hazir();
    await onizle();
    sekme("Diğer bulgular");
    expect(screen.getByText(/Atlanan satırlar/)).toBeTruthy();
    expect(screen.getAllByText("Yok.").length).toBeGreaterThan(0);
    expect(screen.queryByRole("list", { name: "Atlanan satırlar" })).toBeNull();
  });

  it("shows the three short lists, with Yok. where empty", async () => {
    await hazir();
    await onizle();
    sekme("Kısa listeler");
    expect(screen.getByText(/Süresi son 30 günde dolmuş/)).toBeTruthy();
    expect(screen.getByText(/Günü son 14 günde geçmiş/)).toBeTruthy();
    expect(screen.getByText(/sonucu girilmemiş duruşmalar/)).toBeTruthy();
    expect(screen.getAllByText("Yok.").length).toBeGreaterThan(0);
  });

  it("a different devir günü changes the preview, and the card says it in GG.AA.YYYY", async () => {
    await hazir();
    fireEvent.change(screen.getByLabelText("Devir günü"), { target: { value: "2030-01-31" } });
    await onizle();
    expect(screen.getByText(/Önizleme hazır/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.getByText(/devir günü 31\.01\.2030/)).toBeTruthy();
  });

  it("closing the window and opening it again shows the same preview, without running it again", async () => {
    await hazir({ dava: kirli });
    await onizle();
    sekme("Düzeltmeler");
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(/Son önizleme: \d+ kayıt/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Veritabanına aktarım/ }));
    expect(await screen.findByText(/Önizleme hazır: \d+ kayıt/)).toBeTruthy();
    expect(screen.getByRole("tab", { name: /^Düzeltmeler/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: "Raporu indir" })).toBeTruthy();
  });

  it("builds the report as a file in the page, no server; the button is in the window's footer", async () => {
    await hazir({ dava: kirli });
    expect(screen.queryByRole("button", { name: "Raporu indir" })).toBeNull();
    await onizle();
    let blob: Blob | null = null;
    const olustur = vi.fn((b: Blob) => ((blob = b), "blob:rapor"));
    const iptal = vi.fn();
    Object.assign(URL, { createObjectURL: olustur, revokeObjectURL: iptal });
    let indirilen = "";
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      indirilen = this.download;
    });
    const dugme = screen.getByRole("button", { name: "Raporu indir" });
    expect(dugme.closest("footer")).toBeTruthy();
    fireEvent.click(dugme);
    expect(tikla).toHaveBeenCalledTimes(1);
    expect(indirilen).toMatch(/^aktarim-raporu-\d{4}-\d{2}-\d{2}\.json$/);
    expect(iptal).toHaveBeenCalled();
    const metin = await (blob as unknown as Blob).text();
    const j = JSON.parse(metin) as { rapor: { toplam: { degisiklik: number } }; kisaListeler: unknown };
    expect(j.rapor.toplam.degisiklik).toBeGreaterThan(0);
    expect(j.kisaListeler).toBeDefined();
    tikla.mockRestore();
  });
});

describe("Veritabanına aktarım: write", () => {
  it("asks first: how many records go where, and that the tables do not change", async () => {
    const { kapi } = await hazir();
    await onizle();
    yazSekmesi();
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    const onay = within(screen.getByRole("group", { name: "Yazmayı onayla" }));
    expect(onay.getByText(/\d+ kayıt deneme veritabanına yazılacak\. Tablolardaki hiçbir şey değişmez/)).toBeTruthy();
    expect(kapi?.istekler).toEqual([]);
    fireEvent.click(onay.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("group", { name: "Yazmayı onayla" })).toBeNull();
    expect(kapi?.istekler).toEqual([]);
  });

  it("writes after the yes, and tells the result; the tables are untouched; the card keeps the last write", async () => {
    const { kapi, sheets } = await hazir({ dava: kirli });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    await onizle();
    yazSekmesi();
    yaz();
    expect(await screen.findByText(/Tüm kayıtlar deneme veritabanına yazıldı: \d+/)).toBeTruthy();
    expect(kapi?.kayitlar.dosyalar?.has("D-0201")).toBe(true);
    expect(kapi?.kayitlar.kisiler?.has("AY")).toBe(true);
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.getByText(/Son yazma: tamamlandı/)).toBeTruthy();
  });

  it("shows the progress while it runs, and a stop button", async () => {
    const asil = dbKapisiSahte();
    let birakilan: (() => void) | null = null;
    let cagri = 0;
    const kapi: VeritabaniKapisi = {
      durum: (o) => asil.durum(o),
      aktar: async (g) => {
        const s = await asil.aktar(g);
        if (++cagri === 2) await new Promise<void>((coz) => (birakilan = coz));
        return s;
      },
    };
    await hazir({ kapi });
    await onizle();
    yazSekmesi();
    yaz();
    await waitFor(() => expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy());
    await waitFor(() => expect(screen.getByText(/^[^\d]+\d+ \/ \d+$/)).toBeTruthy());
    expect((screen.getByRole("button", { name: "Önizle" }) as HTMLButtonElement).disabled).toBe(true);
    (birakilan as (() => void) | null)?.();
    await screen.findByText(/Tüm kayıtlar/);
    expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull();
  });

  it("Durdur stops cleanly and offers to continue from there", async () => {
    const asil = dbKapisiSahte();
    let birakilan: (() => void) | null = null;
    let cagri = 0;
    const kapi: VeritabaniKapisi = {
      durum: (o) => asil.durum(o),
      aktar: async (g) => {
        const s = await asil.aktar(g);
        if (++cagri === 1) await new Promise<void>((coz) => (birakilan = coz));
        return s;
      },
    };
    await hazir({ kapi });
    await onizle();
    yazSekmesi();
    yaz();
    fireEvent.click(await screen.findByRole("button", { name: "Durdur" }));
    (birakilan as (() => void) | null)?.();
    expect(await screen.findByText(/Durduruldu/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kaldığı yerden devam et" }));
    expect(await screen.findByText(/Tüm kayıtlar/)).toBeTruthy();
    expect(asil.kayitlar.kisiler?.size).toBeGreaterThan(0);
  });

  it("when the day's allowance is too small it says so and writes nothing", async () => {
    const { kapi } = await hazir({ kapi: dbKapisiSahte({ sinir: 5 }) });
    await onizle();
    yazSekmesi();
    yaz();
    expect(await screen.findByText(/bugünkü kalan yazma hakkını \(5\) aşıyor/)).toBeTruthy();
    expect(kapi?.istekler).toEqual([]);
  });

  it("then it can write what the allowance allows, explains the day's limit and offers tomorrow's resume", async () => {
    const { kapi } = await hazir({ kapi: dbKapisiSahte({ sinir: 20 }) });
    await onizle();
    yazSekmesi();
    yaz();
    fireEvent.click(await screen.findByRole("button", { name: "Bugün yazılabilenleri yaz" }));
    expect(await screen.findByText(/Bugünkü yazma hakkı doldu/)).toBeTruthy();
    expect(screen.getByText(/Yarın «Kaldığı yerden devam et»/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kaldığı yerden devam et" })).toBeTruthy();
    expect(kapi?.istekler.length).toBeGreaterThan(0);
  });

  it("a limit that comes in the middle of a run is explained the same way", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_gunluk_sinir", 1, { kalan: "0" });
    await hazir({ kapi });
    await onizle();
    yazSekmesi();
    yaz();
    expect(await screen.findByText(/Bugünkü yazma hakkı doldu/)).toBeTruthy();
  });

  it("any other error names the kind and the reason", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_yetki_yok");
    await hazir({ kapi });
    await onizle();
    yazSekmesi();
    yaz();
    expect(await screen.findByText(/durdu .*Sunucunun veritabanına erişim izni yok/)).toBeTruthy();
  });

  it("a page with no database door says so and offers no write", async () => {
    await hazir({ kapi: null });
    await onizle();
    yazSekmesi();
    expect(screen.getByText(/veritabanına bağlı değil/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Deneme veritabanına yaz" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Veritabanında ne var?" })).toBeNull();
  });
});

describe("Veritabanına aktarım: Veritabanında ne var?", () => {
  const satirlar = (): HTMLElement[] => within(screen.getByRole("table", { name: "Veritabanındaki kayıt sayısı" })).getAllByRole("row").slice(1);

  it("shows the database's counts beside the preview's, and the day's allowance", async () => {
    await hazir({ dava: kirli, kapi: dbKapisiSahte({ baslangicSayilari: { dosyalar: 1 } }) });
    await onizle();
    yazSekmesi();
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    await screen.findByRole("table", { name: "Veritabanındaki kayıt sayısı" });
    const dosyalar = satirlar().find((r) => within(r).queryByText("Dosyalar"));
    const h = within(dosyalar as HTMLElement).getAllByRole("cell");
    expect(h[1]?.textContent).toMatch(/^\d+$/);
    expect(h[2]?.textContent).toBe("1");
    expect(screen.getByText(/Bugünkü yazma hakkı: 0 yazıldı · 20000 kaldı/)).toBeTruthy();
  });

  it("works without a preview (the Veritabanı tab alone), and after a write the two sides agree", async () => {
    await hazir();
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    expect(await screen.findByText(/Bugünkü yazma hakkı: 0 yazıldı/)).toBeTruthy();
    await onizle();
    yazSekmesi();
    yaz();
    await screen.findByText(/Tüm kayıtlar/);
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    await waitFor(() => expect(satirlar().length).toBeGreaterThan(0));
    for (const r of satirlar()) {
      const h = within(r).getAllByRole("cell");
      expect(h[1]?.textContent).toBe(h[2]?.textContent);
    }
  });

  it("a refusal of the relay is told in words", async () => {
    const kapi: VeritabaniKapisi = { durum: async () => red("db_yonetici_degil"), aktar: async () => red("db_hata") };
    await hazir({ kapi });
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Bu işlemi yalnız yönetici yapabilir.");
  });
});
