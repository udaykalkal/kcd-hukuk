// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { kur } from "../../../oturum/sahteKur";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { dbKapisiSahte } from "../../../oturum/sahteVeritabani";
import { yedekSahte, type SahteYedek } from "../../../oturum/sahteYedek";
import { OturumSaglayici } from "../../kancalar";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../../../cekirdek/sifreli";
import { taslakAc, taslakDeposu, taslakKisiKoy, taslakYuklemeBekle, taslakYazmaBekle, taslaklarOku } from "../belge/taslakDurum";
import { Ayarlar } from "./Ayarlar";
import { VARSAYILAN, type Tercih } from "./tercih";

beforeEach(() => {
  anahtarDeposuKoy(bellekAnahtarDeposu());
  localStorage.clear();
  location.hash = "#ayarlar";
});
afterEach(() => {
  cleanup();
  anahtarDeposuKoy(undefined);
});

const kirli: Satir[] = [{ kayit: "D-0201", buro: "KCD", durum: "DERDEST", sorumlu: "ay", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007" }];

async function ac(ek: { yonetici?: boolean; tercih?: Partial<Tercih>; yedek?: SahteYedek } = {}) {
  const yonetici = ek.yonetici ?? true;
  const yedek = ek.yedek ?? (yonetici ? yedekSahte({ saat: () => new Date("2026-11-23T07:00:00Z") }) : undefined);
  const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici, dava: kirli, ...(yedek ? { yedek } : {}) });
  const tercih: Tercih = { ...VARSAYILAN, ...(ek.tercih ?? {}) };
  render(
    <OturumSaglayici oturum={k.o}>
      <Ayarlar tercih={tercih} anahtarVar={false} onTercih={() => undefined} onAnahtar={() => undefined} />
    </OturumSaglayici>,
  );
  return k;
}

/** The row of one tool inside a list card (the whole row is the button). */
const satir = async (kart: string, ad: string): Promise<HTMLElement> => {
  const liste = await screen.findByRole("region", { name: kart });
  return await waitFor(() => {
    const b = within(liste).queryAllByRole("button").find((x) => x.querySelector(".ls-t")?.textContent === ad);
    if (!b) throw new Error(`no row ${ad}`);
    return b;
  });
};
const satirAdlari = (kart: string): string[] => within(screen.getByRole("region", { name: kart })).queryAllByRole("button").map((b) => b.querySelector(".ls-t")?.textContent ?? "").filter(Boolean);
const nav = () => within(screen.getByRole("navigation", { name: "Ayarlar sayfaları" }));
const git = (ad: RegExp | string) => fireEvent.click(nav().getByRole("button", { name: ad }));
/** The cards of the open page: its outermost sections. */
const kartlar = (): string[] =>
  Array.from(document.querySelectorAll(".set-body section"))
    .filter((e) => !e.parentElement?.closest("section"))
    .map((e) => e.getAttribute("aria-label") ?? `(adsız) ${e.textContent?.slice(0, 30)}`);
const isaretliKartlar = (): string[] =>
  Array.from(document.querySelectorAll(".set-body section"))
    .filter((e) => e.querySelector(".yonetici-isareti"))
    .map((e) => e.getAttribute("aria-label") ?? "");
const OFIS_KARTLARI = ["Ekip", "Büro profili", "Drive", "Şablon klasörü", "Takvim", "Ofis araçları"];
const VERI_KARTLARI = ["Kayıtların durumu", "Yedekleme", "Düzeltme araçları", "Bakım", "Hakkında"];

describe("Ayarlar: the four pages", () => {
  it("lists the four pages in order, for everyone", async () => {
    for (const yonetici of [true, false]) {
      await ac({ yonetici });
      const adlar = nav().getAllByRole("button").map((b) => b.querySelector(".set-item-ad")?.firstChild?.textContent);
      expect(adlar).toEqual(["Ben", "Ofis", "Asistan ve İçtihat", "Veri ve bakım"]);
      cleanup();
      location.hash = "#ayarlar";
    }
  });

  it("Ben: profile, theme, look, row height and this device, with Çıkış", async () => {
    await ac();
    expect(kartlar()).toEqual(["Profil", "Tema", "Görünüm", "Satır yüksekliği", "Bu cihaz"]);
    expect(screen.getByRole("button", { name: "Çıkış" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Tema" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Kilit süresi" })).toBeTruthy();
  });

  it("Ben: 'Taslaklarımı bu cihazdan sil' asks first, then clears only the device copies", async () => {
    taslakKisiKoy("a@k.com");
    await taslakYuklemeBekle();
    taslakAc({ tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" }, "Şablonsuz", "", "", "A");
    await ac();
    expect(screen.getByText(/bu cihazda sizin için saklanır/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Taslaklarımı bu cihazdan sil" }));
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(taslaklarOku()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Taslaklarımı bu cihazdan sil" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sil" }));
    expect(taslaklarOku()).toEqual([]);
    expect(screen.getByText(/Drive dosyalarına dokunulmadı/)).toBeTruthy();
    taslakKisiKoy("");
  });

  it("Ofis: team, office profile, the Drive folders, the calendar and the office's tools", async () => {
    await ac();
    git(/Ofis/);
    await waitFor(() => expect(satirAdlari("Ofis araçları")).toEqual(["Ofis onayları", "Toplu içe aktar"]));
    expect(kartlar()).toEqual(OFIS_KARTLARI);
    const drive = within(screen.getByRole("region", { name: "Drive" }));
    expect(drive.getByText("Yazılır")).toBeTruthy();
    expect(drive.getByText("Salt okunur")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Resmî tablolar/ }).getAttribute("href")).toBe("#hukuk?s=resmi");
  });

  it("Ofis: a person who is not a yönetici has no Toplu içe aktar", async () => {
    await ac({ yonetici: false });
    git(/Ofis/);
    await screen.findByRole("region", { name: "Ofis araçları" });
    await new Promise((r) => setTimeout(r, 20));
    expect(satirAdlari("Ofis araçları")).toEqual(["Ofis onayları"]);
    expect(screen.queryByText("Toplu içe aktar")).toBeNull();
  });

  it("Asistan ve İçtihat outside an office sign-in: this computer's model and keys", async () => {
    await ac();
    git(/Asistan ve İçtihat/);
    expect(kartlar()).toEqual(["Çalışan model", "Yeni anahtar", "Yapay zeka", "İçtihat"]);
  });

  it("Veri ve bakım: the records, the backup, the correction tools, maintenance and Hakkında", async () => {
    await ac();
    git(/Veri ve bakım/);
    await waitFor(() => expect(kartlar()).toEqual(VERI_KARTLARI));
    await waitFor(() => expect(satirAdlari("Düzeltme araçları")).toEqual(["Veri bulguları", "Yazım düzeltme", "Müvekkil birleştir", "İçe aktarılan görevleri düzenle", "İçe aktarım raporu", "Tablo düzeni"]));
    expect(satirAdlari("Bakım")).toEqual(["Bakım anahtarı", "Temiz başlangıç", "Verileri dışa aktar", "Denetim kaydı"]);
    expect(isaretliKartlar()).toEqual(["Yedekleme", "Düzeltme araçları", "Bakım"]);
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
  });

  it("Veri ve bakım: a person who is not a yönetici sees the records and Hakkında, nothing of the yönetici's", async () => {
    await ac({ yonetici: false });
    git(/Veri ve bakım/);
    await new Promise((r) => setTimeout(r, 30));
    expect(kartlar()).toEqual(["Kayıtların durumu", "Hakkında"]);
    expect(screen.getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    for (const ad of ["Şimdi yedekle", "Yedekler"]) expect(screen.queryByRole("button", { name: ad })).toBeNull();
    for (const ad of ["Bakım anahtarı", "Temiz başlangıç", "Verileri dışa aktar", "Satır sayıları", "Veri bulguları"]) expect(screen.queryByText(ad)).toBeNull();
    expect(document.querySelector(".yonetici-isareti")).toBeNull();
  });

  it("no page has more than six cards, and no card speaks of Sheets, a connection file or 'tablolara bağlan'", async () => {
    await ac();
    for (const g of [/Ben/, /Ofis/, /Asistan ve İçtihat/, /Veri ve bakım/]) {
      git(g);
      await new Promise((r) => setTimeout(r, 30));
      expect(kartlar().length).toBeGreaterThan(0);
      expect(kartlar().length).toBeLessThanOrEqual(6);
      expect(kartlar().filter((k) => k.startsWith("(adsız)"))).toEqual([]);
      expect(document.querySelector(".set-body")?.textContent ?? "").not.toMatch(/Sheets|bağlantı dosyası|tablolara bağlan/i);
    }
  });

  it("no card prints more than five lines of a list on the page (the two tool lists are rows by design)", async () => {
    await ac();
    for (const g of [/Ben/, /Ofis/, /Asistan ve İçtihat/, /Veri ve bakım/]) {
      git(g);
      await new Promise((r) => setTimeout(r, 30));
      for (const kart of screen.getAllByRole("region").filter((r) => !["Düzeltme araçları", "Ekip"].includes(r.getAttribute("aria-label") ?? ""))) {
        for (const liste of within(kart).queryAllByRole("list")) expect(within(liste).queryAllByRole("listitem").length).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe("Ayarlar: the address keeps the page", () => {
  it("choosing a page writes it into the address", async () => {
    await ac();
    git(/Veri ve bakım/);
    expect(location.hash).toBe("#ayarlar?g=veri");
    expect(nav().getByRole("button", { name: /Veri ve bakım/ }).getAttribute("aria-current")).toBe("page");
  });

  it("a reload (an address with the page) and Back return to the page", async () => {
    location.hash = "#ayarlar?g=ofis";
    await ac();
    expect(screen.getByRole("heading", { name: "Ofis" })).toBeTruthy();
    git(/Veri ve bakım/);
    expect(screen.getByRole("heading", { name: "Veri ve bakım" })).toBeTruthy();
    location.hash = "#ayarlar?g=ofis";
    fireEvent(window, new HashChangeEvent("hashchange"));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Ofis" })).toBeTruthy());
  });

  it("the old addresses still open the page that now holds their cards", async () => {
    for (const [eski, ad, yeni] of [["baglanti", "Veri ve bakım", "veri"], ["yonetim", "Veri ve bakım", "veri"], ["buro", "Ofis", "ofis"], ["takvim", "Ofis", "ofis"]] as const) {
      location.hash = `#ayarlar?g=${eski}`;
      await ac();
      expect(screen.getByRole("heading", { name: ad })).toBeTruthy();
      expect(location.hash).toBe(`#ayarlar?g=${yeni}`);
      cleanup();
    }
  });

  it("an address with no page opens the page of the last visit", async () => {
    await ac({ tercih: { sayfa: "asistan" } });
    expect(screen.getByRole("heading", { name: "Asistan ve İçtihat" })).toBeTruthy();
    expect(location.hash).toBe("#ayarlar?g=asistan");
  });
});

describe("Ayarlar: the tools open in their own window", () => {
  const veri = async () => {
    await ac();
    git(/Veri ve bakım/);
  };

  it("Yazım düzeltme: the window has its two tabs and keeps its list while the page is open", async () => {
    await veri();
    const s = await satir("Düzeltme araçları", "Yazım düzeltme");
    expect(s.textContent).toContain("Henüz denetlenmedi");
    fireEvent.click(s);
    const pencere = within(await screen.findByRole("dialog", { name: "Yazımı denetle" }));
    fireEvent.click(pencere.getByRole("button", { name: "Yazımı denetle" }));
    const sekmeler = within(await pencere.findByRole("tablist")).getAllByRole("tab").map((t) => t.textContent);
    expect(sekmeler[0]).toMatch(/^Düzeltmeler/);
    expect(sekmeler[1]).toMatch(/^Olduğu gibi bırakılanlar/);
    fireEvent.click(pencere.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // another page and back: the last run is still there
    git(/Ben/);
    git(/Veri ve bakım/);
    expect((await satir("Düzeltme araçları", "Yazım düzeltme")).textContent).toMatch(/Son denetim: \d+ düzeltme · \d+ olduğu gibi bırakılan/);
  });

  it("İçe aktarım raporu: the window has the day, Önizle and the tabs; the preview stays after another page", async () => {
    await veri();
    fireEvent.click(await satir("Düzeltme araçları", "İçe aktarım raporu"));
    const pencere = within(await screen.findByRole("dialog", { name: "İçe aktarım raporu" }));
    fireEvent.click(pencere.getByRole("button", { name: "Önizle" }));
    await pencere.findByRole("table", { name: "Türe göre kayıt sayısı" });
    expect(pencere.getAllByRole("tab")).toHaveLength(10);
    fireEvent.click(pencere.getByRole("button", { name: "Pencereyi kapat" }));
    git(/Ben/);
    git(/Veri ve bakım/);
    expect((await satir("Düzeltme araçları", "İçe aktarım raporu")).textContent).toMatch(/Son önizleme: \d+ kayıt/);
  });

  it("Veri bulguları: the findings of the last read open in their own window", async () => {
    await veri();
    expect(screen.queryByRole("region", { name: "Kuru bağlantı raporu" })).toBeNull();
    fireEvent.click(await satir("Düzeltme araçları", "Veri bulguları"));
    const pencere = within(await screen.findByRole("dialog", { name: "Veri bulguları" }));
    expect(pencere.getByRole("region", { name: "Kuru bağlantı raporu" })).toBeTruthy();
    expect(pencere.getByRole("button", { name: "Raporu kopyala" })).toBeTruthy();
  });

  it("Denetim kaydı: the row says the last line; the window lists, filters and searches", async () => {
    await veri();
    fireEvent.click(await satir("Bakım", "Denetim kaydı"));
    const pencere = within(await screen.findByRole("dialog", { name: "Denetim kaydı" }));
    expect(pencere.getByLabelText("Tür")).toBeTruthy();
    expect(pencere.getByText(/kayıt yok/i)).toBeTruthy();
  });
});

describe("Veri ve bakım before the records are connected", () => {
  it("the backup stays in the yönetici's reach there (an empty database is brought back from it), nobody else's", async () => {
    for (const yonetici of [true, false]) {
      const t = sahteOturum({ anahtarlar: { yonetici }, ...(yonetici ? { yedek: yedekSahte() } : {}) });
      location.hash = "#ayarlar?g=veri";
      render(
        <OturumSaglayici oturum={t.oturum}>
          <Ayarlar tercih={VARSAYILAN} anahtarVar={false} onTercih={() => undefined} onAnahtar={() => undefined} />
        </OturumSaglayici>,
      );
      await new Promise((r) => setTimeout(r, 30));
      expect(screen.queryByRole("region", { name: "Yedekleme" }) !== null).toBe(yonetici);
      expect(screen.getByRole("region", { name: "Hakkında" })).toBeTruthy();
      expect(kartlar().length).toBeLessThanOrEqual(6);
      cleanup();
    }
  });
});

describe("Veri ve bakım: the state of the records", () => {
  const yedekli = (sonYazma: string) => yedekSahte({ saat: () => new Date("2026-11-23T07:00:00Z"), durum: { sonYazma, tablolar: [{ kitap: "Dosya listesi", ad: "DAVALAR", satir: 12 }, { kitap: "Uygulama kayıtları", ad: "SÜRELER", satir: 3 }] } });

  it("one plain sentence and Yeniden oku; nothing technical on the page", async () => {
    await ac();
    git(/Veri ve bakım/);
    const durum = screen.getByRole("region", { name: "Kayıtların durumu" });
    expect(within(durum).getByRole("status").textContent).toMatch(/^Kayıtlar (az önce |\d+ \S+ önce )?okundu · (her şey yerinde|\d+ kayıtta düzeltme önerisi)$/);
    expect(within(durum).getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    for (const t of [/Teknik ayrıntılar/, /Okunan kayıtlar/, /gözden geçir/]) expect(screen.queryByText(t)).toBeNull();
  });

  it("the yönetici also sees the last write and the rows per table", async () => {
    await ac({ yedek: yedekli("2026-11-22T15:30:00Z") });
    git(/Veri ve bakım/);
    const durum = within(screen.getByRole("region", { name: "Kayıtların durumu" }));
    expect(await durum.findByText("Son kayıt: 22.11.2026 18:30")).toBeTruthy();
    fireEvent.click(durum.getByRole("button", { name: "Satır sayıları" }));
    const p = within(screen.getByRole("dialog", { name: "Satır sayıları" }));
    expect(within(p.getByRole("region", { name: "Dosya listesi" })).getByText("DAVALAR").closest("li")?.textContent).toContain("12 satır");
    expect(within(p.getByRole("region", { name: "Uygulama kayıtları" })).getByText("SÜRELER").closest("li")?.textContent).toContain("3 satır");
  });

  it("a status that cannot be read says nothing about the last write, and the backup card offers another try", async () => {
    const kapi = yedekli("2026-11-22T15:30:00Z");
    kapi.hata.durum = "baglanti_yok";
    await ac({ yedek: kapi });
    git(/Veri ve bakım/);
    expect(await within(await screen.findByRole("region", { name: "Yedekleme" })).findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.queryByText(/Son kayıt:/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Satır sayıları" })).toBeNull();
  });
});

describe("Ayarlar: Görünüm", () => {
  it("offers the four looks, marks the chosen one and hands the new choice up", async () => {
    const secilen: Tercih[] = [];
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: true, dava: kirli });
    render(
      <OturumSaglayici oturum={k.o}>
        <Ayarlar tercih={{ ...VARSAYILAN, palet: "lagun" }} anahtarVar={false} onTercih={(t) => secilen.push(t)} onAnahtar={() => undefined} />
      </OturumSaglayici>,
    );
    const grup = await screen.findByRole("group", { name: "Görünüm" });
    const dugmeler = within(grup).getAllByRole("button");
    expect(dugmeler.map((b) => b.querySelector(".ad")?.textContent)).toEqual(["Gökyüzü", "Lagün", "Zümrüt", "Alacakaranlık"]);
    expect(within(grup).getByRole("button", { name: /Lagün/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(grup).getByRole("button", { name: /Zümrüt/ }));
    expect(secilen.at(-1)?.palet).toBe("zumrut");
  });
});

describe("Ben: 'Ortak bilgisayar' and what Çıkış leaves on the device (audit M-03)", () => {
  const KAGIT = { tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" } as const;
  const cikisYap = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Çıkış" }));
    await taslakYazmaBekle();
    await new Promise((r) => setTimeout(r, 0));
  };

  it("has a switch, off by default, in the 'Bu cihaz' card; turning it on is remembered on this device only", async () => {
    await ac();
    const kart = within(screen.getByRole("region", { name: "Bu cihaz" }));
    const anahtar = kart.getByRole("switch", { name: /Ortak bilgisayar/ }) as HTMLInputElement;
    expect(anahtar.checked).toBe(false);
    fireEvent.click(anahtar);
    expect(localStorage.getItem("kcd2:ortak")).toBe("1");
    expect((kart.getByRole("switch", { name: /Ortak bilgisayar/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(kart.getByRole("switch", { name: /Ortak bilgisayar/ }));
    expect(localStorage.getItem("kcd2:ortak")).toBeNull();
  });

  it("Çıkış on a shared computer wipes everything the page stored; only the switch and the device name stay", async () => {
    localStorage.setItem("kcd2:ortak", "1");
    localStorage.setItem("kcd2:cihazId", "c-abc");
    localStorage.setItem("kcd2:ara:son", '["D-0001"]');
    localStorage.setItem("kcd2:agentTalimat:a@k.com", '["Müvekkil Ahmet için kısa yaz"]');
    localStorage.setItem("kcd2:c-abc~bekleyenler/k1", '{"sifreli":"kcd2e1:AAAA"}');
    localStorage.setItem("kcd2:tercihler", "{}");
    await ac();
    await cikisYap();
    const kalan = Object.keys(localStorage).sort();
    expect(kalan).toEqual(["kcd2:cihazId", "kcd2:ortak"]);
  });

  it("Çıkış on a shared computer keeps no draft, even one the person was typing", async () => {
    localStorage.setItem("kcd2:ortak", "1");
    taslakKisiKoy("a@k.com");
    await taslakYuklemeBekle();
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    const k = await ac();
    k.o.cihazMetni.kaydet(taslakDeposu);
    await cikisYap();
    expect(Object.keys(localStorage).filter((k) => k.startsWith("kcd2:taslaklar:"))).toEqual([]);
    taslakKisiKoy("");
  });

  it("Çıkış on a private computer keeps the person's drafts, encrypted, and clears the recent searches", async () => {
    localStorage.setItem("kcd2:ara:son", '["D-0001"]');
    taslakKisiKoy("a@k.com");
    await taslakYuklemeBekle();
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    const k = await ac();
    k.o.cihazMetni.kaydet(taslakDeposu);
    await cikisYap();
    const ham = localStorage.getItem("kcd2:taslaklar:a@k.com") ?? "";
    expect(ham.startsWith("kcd2e1:")).toBe(true);
    expect(localStorage.getItem("kcd2:ara:son")).toBeNull();
    taslakKisiKoy("");
  });
});
