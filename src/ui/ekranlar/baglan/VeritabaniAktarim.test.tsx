// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { red } from "../../../cekirdek/yanit";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { dbKapisiSahte, type SahteDbKapisi, type VeritabaniKapisi } from "../../../oturum/sahteVeritabani";
import { OturumSaglayici } from "../../kancalar";
import { VeritabaniAktarimPaneli } from "./VeritabaniAktarim";

afterEach(cleanup);

const DAVALAR = "DAVALAR"; // katman: baslik-degil

/** Dosyalar with capital letters and a name that may be two people, so the report has lines to show. */
const kirli: Satir[] = [
  { kayit: "D-0201", buro: "KCD", durum: "DERDEST", sorumlu: "ay", acilis: "02.03.2026", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "KAÇMAZ GRUP" },
  { kayit: "D-0202", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "05.04.2026", merci: "İstanbul 9. Asliye Hukuk Mahkemesi", esas: "2026/88", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "1- ALİ VELİ 2- AYŞE VELİ" },
];
const cok: Satir[] = Array.from({ length: 60 }, (_, i) => ({ kayit: `D-${String(301 + i).padStart(4, "0")}`, buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "ISTANBUL 5 IS MAH.", esas: `2026/${i + 1}`, muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }));

const ac = (o: Parameters<typeof OturumSaglayici>[0]["oturum"]) =>
  render(
    <OturumSaglayici oturum={o}>
      <VeritabaniAktarimPaneli />
    </OturumSaglayici>,
  );

const hazir = async (ek: { dava?: Satir[]; kapi?: VeritabaniKapisi | null; yonetici?: boolean } = {}) => {
  const kapi = ek.kapi === undefined ? dbKapisiSahte() : ek.kapi;
  const k = await kur({}, undefined, { ...(ek.dava ? { dava: ek.dava } : {}), ...(kapi ? { veritabani: kapi } : {}), yonetici: ek.yonetici ?? true });
  ac(k.o);
  await screen.findByRole("region", { name: "Veritabanına aktarım" });
  return { ...k, kapi: kapi as SahteDbKapisi };
};

const onizle = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Önizle" }));
  await screen.findByRole("list", { name: "Türe göre kayıt sayısı" });
};

describe("Veritabanına aktarım: who sees it", () => {
  it("is not there before the tables are read", () => {
    ac(sahteOturum({ anahtarlar: { yonetici: true } }).oturum);
    expect(screen.queryByRole("region", { name: "Veritabanına aktarım" })).toBeNull();
  });

  it("a person who is not a yönetici does not see it", async () => {
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: false });
    ac(k.o);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Veritabanına aktarım" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Önizle" })).toBeNull();
  });

  it("a host with no key store (so no way to know) does not show it either", async () => {
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte() });
    ac(k.o);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("region", { name: "Veritabanına aktarım" })).toBeNull();
  });

  it("a yönetici sees the titled panel with a labelled date, today by default", async () => {
    await hazir();
    expect(screen.getByRole("heading", { name: "Veritabanına aktarım (deneme)" })).toBeTruthy();
    const gun = screen.getByLabelText("Devir günü") as HTMLInputElement;
    expect(gun.type).toBe("date");
    expect(gun.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("Veritabanına aktarım: preview", () => {
  it("shows the counts per kind and writes nothing", async () => {
    const { sheets, kapi } = await hazir({ dava: kirli });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    await onizle();
    const liste = within(screen.getByRole("list", { name: "Türe göre kayıt sayısı" }));
    expect(liste.getByText("Dosyalar").parentElement?.textContent).toMatch(/\d+ kayıt/);
    expect(liste.getByText("Müvekkiller")).toBeTruthy();
    expect(liste.getByText("Kişiler")).toBeTruthy();
    expect(screen.getByText(/Önizleme hazır: \d+ kayıt/)).toBeTruthy();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
    expect(kapi?.istekler).toEqual([]);
  });

  it("shows the totals, split by kind with counts first, each kind opening to its lines old → new", async () => {
    await hazir({ dava: kirli });
    await onizle();
    const ozet = within(screen.getByRole("list", { name: "Rapor özeti" }));
    expect(ozet.getAllByText("Düzeltilen değerler")[0]?.parentElement?.textContent).toMatch(/\d+/);
    expect(ozet.getByText(/Mahkeme: \d+/)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Düzeltilen değerler: türler" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Göster Düzeltilen değerler" }));
    expect(screen.getByRole("list", { name: "Düzeltilen değerler: türler" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Göster Düzeltilen değerler: Mahkeme" }));
    const satirlar = within(screen.getByRole("list", { name: "Düzeltilen değerler: Mahkeme" }));
    expect(satirlar.getByText(/D-0201 · merci: ISTANBUL 23 IS MAH\. → İstanbul 23\. İş Mahkemesi/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gizle Düzeltilen değerler" }));
    expect(screen.queryByRole("list", { name: "Düzeltilen değerler: türler" })).toBeNull();
  });

  it("the questions are grouped by kind of question, with counts", async () => {
    await hazir({ dava: kirli });
    await onizle();
    expect(within(screen.getByRole("list", { name: "Rapor özeti" })).getByText(/İki kişi olabilecek ad: 1/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Göster Karar bekleyenler" }));
    fireEvent.click(screen.getByRole("button", { name: "Göster Karar bekleyenler: İki kişi olabilecek ad" }));
    // the distinct values come first, with their row counts; the lines only when a value is opened
    const degerler = within(screen.getByRole("list", { name: "Karar bekleyenler: İki kişi olabilecek ad: değerler" }));
    expect(degerler.getByText("1- ALİ VELİ 2- AYŞE VELİ: 1 satır")).toBeTruthy();
    expect(screen.queryByText(/D-0202 · karsi/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Göster Karar bekleyenler: İki kişi olabilecek ad: 1- ALİ VELİ 2- AYŞE VELİ" }));
    expect(screen.getByText(/D-0202 · karsi: 1- ALİ VELİ 2- AYŞE VELİ/)).toBeTruthy();
  });

  it("a Drive link or a date that only changes its storage form is counted under Biçim çevirileri, not listed as a correction", async () => {
    await hazir({ dava: kirli });
    await onizle();
    expect(screen.getByText(/Biçim çevirileri: \d+/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Göster Düzeltilen değerler" }));
    expect(screen.queryByRole("button", { name: /Göster Düzeltilen değerler: Biçim/ })).toBeNull();
  });

  it("shows only the first 50 lines of a long kind and says where the rest is", async () => {
    await hazir({ dava: cok });
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Göster Düzeltilen değerler" }));
    fireEvent.click(screen.getByRole("button", { name: "Göster Düzeltilen değerler: Mahkeme" }));
    expect(within(screen.getByRole("list", { name: "Düzeltilen değerler: Mahkeme" })).getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByText(/İlk 50 satır gösterildi/)).toBeTruthy();
  });

  it("the empty collections are listed with the reason", async () => {
    await hazir();
    await onizle();
    const l = within(screen.getByRole("list", { name: "Boş gelen türler" }));
    expect(l.getByText(/Anlaşmalar: Sekme var/)).toBeTruthy();
    expect(l.getByText(/Taksitler: Sekme var/)).toBeTruthy();
  });

  it("there is one Deneme veritabanına yaz, not two", async () => {
    await hazir();
    await onizle();
    expect(screen.getAllByText("Deneme veritabanına yaz")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Deneme veritabanına yaz" })).toHaveLength(1);
  });

  it("a group with no lines has nothing to open", async () => {
    await hazir();
    await onizle();
    expect(screen.queryByRole("button", { name: /Göster Atlanan satırlar/ })).toBeNull();
  });

  it("shows the three short lists, with Yok. where empty", async () => {
    await hazir();
    await onizle();
    expect(screen.getByText(/Süresi son 30 günde dolmuş/)).toBeTruthy();
    expect(screen.getByText(/Günü son 14 günde geçmiş/)).toBeTruthy();
    expect(screen.getByText(/sonucu girilmemiş duruşmalar/)).toBeTruthy();
    expect(screen.getAllByText("Yok.").length).toBeGreaterThan(0);
  });

  it("a different devir günü changes the preview", async () => {
    await hazir();
    fireEvent.change(screen.getByLabelText("Devir günü"), { target: { value: "2030-01-01" } });
    await onizle();
    expect(screen.getByText(/Önizleme hazır/)).toBeTruthy();
  });

  it("builds the report as a file in the page, no server", async () => {
    await hazir({ dava: kirli });
    await onizle();
    let blob: Blob | null = null;
    const olustur = vi.fn((b: Blob) => ((blob = b), "blob:rapor"));
    const iptal = vi.fn();
    Object.assign(URL, { createObjectURL: olustur, revokeObjectURL: iptal });
    let indirilen = "";
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      indirilen = this.download;
    });
    fireEvent.click(screen.getByRole("button", { name: "Raporu indir" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    const onay = within(screen.getByRole("group", { name: "Yazmayı onayla" }));
    expect(onay.getByText(/\d+ kayıt deneme veritabanına yazılacak\. Tablolardaki hiçbir şey değişmez/)).toBeTruthy();
    expect(kapi?.istekler).toEqual([]);
    fireEvent.click(onay.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("group", { name: "Yazmayı onayla" })).toBeNull();
    expect(kapi?.istekler).toEqual([]);
  });

  it("writes after the yes, and tells the result; the tables are untouched", async () => {
    const { kapi, sheets } = await hazir({ dava: kirli });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
    expect(await screen.findByText(/Tüm kayıtlar deneme veritabanına yazıldı: \d+/)).toBeTruthy();
    expect(kapi?.kayitlar.dosyalar?.has("D-0201")).toBe(true);
    expect(kapi?.kayitlar.kisiler?.has("AY")).toBe(true);
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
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
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
    expect(await screen.findByText(/bugünkü kalan yazma hakkını \(5\) aşıyor/)).toBeTruthy();
    expect(kapi?.istekler).toEqual([]);
  });

  it("then it can write what the allowance allows, explains the day's limit and offers tomorrow's resume", async () => {
    const { kapi } = await hazir({ kapi: dbKapisiSahte({ sinir: 20 }) });
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
    expect(await screen.findByText(/Bugünkü yazma hakkı doldu/)).toBeTruthy();
  });

  it("any other error names the kind and the reason", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_yetki_yok");
    await hazir({ kapi });
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
    expect(await screen.findByText(/durdu .*Sunucunun veritabanına erişim izni yok/)).toBeTruthy();
  });

  it("a page with no database door says so and offers no write", async () => {
    await hazir({ kapi: null });
    await onizle();
    expect(screen.getByText(/veritabanına bağlı değil/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Deneme veritabanına yaz" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Veritabanında ne var?" })).toBeNull();
  });
});

describe("Veritabanına aktarım: Veritabanında ne var?", () => {
  it("shows the database's counts beside the preview's, and the day's allowance", async () => {
    await hazir({ dava: kirli, kapi: dbKapisiSahte({ baslangicSayilari: { dosyalar: 1 } }) });
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    const liste = within(await screen.findByRole("list", { name: "Veritabanındaki kayıt sayısı" }));
    expect(liste.getByText("Dosyalar").parentElement?.textContent).toMatch(/Önizleme: \d+ · Veritabanında: 1/);
    expect(screen.getByText(/Bugünkü yazma hakkı: 0 yazıldı · 20000 kaldı/)).toBeTruthy();
  });

  it("works without a preview, and after a write the two sides agree", async () => {
    await hazir();
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    expect(await screen.findByText(/Bugünkü yazma hakkı: 0 yazıldı/)).toBeTruthy();
    await onizle();
    fireEvent.click(screen.getByRole("button", { name: "Deneme veritabanına yaz" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet, yaz" }));
    await screen.findByText(/Tüm kayıtlar/);
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    const liste = within(await screen.findByRole("list", { name: "Veritabanındaki kayıt sayısı" }));
    for (const li of liste.getAllByRole("listitem")) {
      const m = /Önizleme: (\d+) · Veritabanında: (\d+)/.exec(li.textContent ?? "");
      expect(m?.[1]).toBe(m?.[2]);
    }
  });

  it("a refusal of the relay is told in words", async () => {
    const kapi: VeritabaniKapisi = { durum: async () => red("db_yonetici_degil"), aktar: async () => red("db_hata") };
    await hazir({ kapi });
    fireEvent.click(screen.getByRole("button", { name: "Veritabanında ne var?" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Bu işlemi yalnız yönetici yapabilir.");
  });
});
