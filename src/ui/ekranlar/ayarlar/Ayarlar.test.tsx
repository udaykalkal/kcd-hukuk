// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { kur } from "../../../oturum/sahteKur";
import { sahteOturum } from "../../../oturum/sahteOturum";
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
  const k = await kur({}, undefined, { yonetici, dava: kirli, ...(yedek ? { yedek } : {}) });
  const tercih: Tercih = { ...VARSAYILAN, ...(ek.tercih ?? {}) };
  render(
    <OturumSaglayici oturum={k.o}>
      <Ayarlar tercih={tercih} onTercih={() => undefined} />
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
const nav = () => within(screen.getByRole("tablist", { name: "Ayarlar sayfaları" }));
const git = (ad: RegExp | string) => fireEvent.click(nav().getByRole("tab", { name: ad }));
const seciliSayfa = (): string => screen.getByRole("tab", { selected: true }).textContent ?? "";
/** The one closed "Gelişmiş" line of a page: opened, its tools are on the page. */
const gelismisAc = async () => { fireEvent.click(await screen.findByRole("button", { name: /Gelişmiş/ })); };
/** The cards of the open page: its outermost sections. */
const kartlar = (): string[] =>
  Array.from(document.querySelectorAll(".set-body section"))
    .filter((e) => !e.parentElement?.closest("section"))
    .map((e) => e.getAttribute("aria-label") ?? `(adsız) ${e.textContent?.slice(0, 30)}`);
const isaretliKartlar = (): string[] =>
  Array.from(document.querySelectorAll(".set-body section"))
    .filter((e) => e.querySelector(".yonetici-isareti"))
    .map((e) => e.getAttribute("aria-label") ?? "");
const OFIS_KARTLARI = ["Ekip", "Büro", "Ofis araçları", "Gelişmiş"];
/** The lines of the Onaylar card. */
const onayAdlari = (): string[] => [...document.querySelectorAll('[aria-label="Ofis araçları"] .ayar-sat-baslik')].map((x) => x.textContent ?? "");
const VERI_KARTLARI = ["Kayıtların durumu", "Yedekleme", "Hakkında", "Gelişmiş"];

describe("Ayarlar: the four pages", () => {
  it("lists the four pages in order, for everyone", async () => {
    for (const yonetici of [true, false]) {
      await ac({ yonetici });
      const adlar = nav().getAllByRole("tab").map((b) => b.textContent);
      expect(adlar).toEqual(["Ben", "Ofis", "Asistan ve İçtihat", "Veri ve bakım"]);
      cleanup();
      location.hash = "#ayarlar";
    }
  });

  it("Ben: profile, theme, look, row height and this device, with Çıkış", async () => {
    await ac();
    expect(kartlar()).toEqual(["Profil", "Görünüm", "Bu bilgisayar"]);
    // no setting was taken away: every control of the six old cards is still there
    for (const ad of ["Tema", "Görünüm", "Satır yüksekliği", "Ekran kilidi süresi"]) expect(screen.getByRole("group", { name: ad }), ad).toBeTruthy();
    expect(screen.getByRole("region", { name: "Ortak bilgisayar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Çıkış" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Tema" })).toBeTruthy();
    // the program has no screen lock: nothing may say or offer that it has one
    expect(screen.queryByRole("group", { name: "Kilit süresi" })).toBeNull();
    expect(screen.queryByText(/dakika sonra kapanır|Ekran bir süre kullanılmayınca/)).toBeNull();
  });

  it("Ben: 'Taslaklarımı bu cihazdan sil' asks first, then clears only the device copies", async () => {
    taslakKisiKoy("a@k.com");
    await taslakYuklemeBekle();
    taslakAc({ tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" }, "Şablonsuz", "", "", "A");
    await ac();
    expect(screen.getByText(/Bu bilgisayardaki kopyalar/)).toBeTruthy();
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
    await waitFor(() => expect(onayAdlari()).toEqual(["Ofis onayları", "Avukat onayları", "Resmî tablolar"]));
    expect(kartlar()).toEqual(OFIS_KARTLARI);
    // the bulk import is behind the one closed line
    expect(screen.queryByText("Toplu içe aktar")).toBeNull();
    await gelismisAc();
    expect(await screen.findByText("Toplu içe aktar")).toBeTruthy();
    const drive = within(screen.getByRole("region", { name: "Drive" }));
    expect(drive.getByText(/KCD yazılır · AYH salt okunur/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Resmî tablolar/ }).getAttribute("href")).toBe("#hukuk?s=resmi");
  });

  it("Ofis: a person who is not a yönetici has no Toplu içe aktar, no Gelişmiş and no Avukat onayları", async () => {
    await ac({ yonetici: false });
    git(/Ofis/);
    await screen.findByRole("region", { name: "Ofis araçları" });
    await new Promise((r) => setTimeout(r, 20));
    expect(onayAdlari()).toEqual(["Ofis onayları", "Resmî tablolar"]);
    expect(screen.queryByText("Toplu içe aktar")).toBeNull();
    expect(screen.queryByRole("button", { name: /Gelişmiş/ })).toBeNull();
  });

  // no Claude-page choice and no keys kept in the browser: model keys live with the office, behind the Google sign-in
  it("Asistan ve İçtihat outside an office sign-in: one line, no model choice and no key box", async () => {
    await ac();
    git(/Asistan ve İçtihat/);
    expect(kartlar()).toEqual(["Model ve içtihat"]);
    expect(screen.queryByText(/Claude sayfası/)).toBeNull();
    expect(screen.queryByLabelText("Anahtar")).toBeNull();
  });

  it("Veri ve bakım: the records, the backup, the correction tools, maintenance and Hakkında", async () => {
    await ac();
    git(/Veri ve bakım/);
    await waitFor(() => expect(kartlar()).toEqual(VERI_KARTLARI));
    await gelismisAc();
    await waitFor(() => expect(satirAdlari("Düzeltme araçları")).toEqual(["Veri bulguları", "Yazım düzeltme", "Müvekkil birleştir", "İçe aktarılan görevleri düzenle"]));
    expect(satirAdlari("Bakım")).toEqual(["Bakım anahtarı", "Temiz başlangıç", "Verileri dışa aktar", "Denetim kaydı"]);
    // 19-F2 item 6 (point 9): no label on each card; one quiet line at the top names the three administrator cards
    expect(isaretliKartlar()).toEqual(["Yedekleme", "Gelişmiş"]);
    expect(screen.queryByText(/yalnız yöneticiye görünür/)).toBeNull();
  });

  it("Veri ve bakım: a person who is not a yönetici sees the records and Hakkında, nothing of the yönetici's", async () => {
    await ac({ yonetici: false });
    git(/Veri ve bakım/);
    await new Promise((r) => setTimeout(r, 30));
    expect(kartlar()).toEqual(["Kayıtların durumu", "Hakkında"]);
    expect(screen.getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    for (const ad of ["Şimdi yedekle", "Yedekler"]) expect(screen.queryByRole("button", { name: ad })).toBeNull();
    for (const ad of ["Bakım anahtarı", "Temiz başlangıç", "Verileri dışa aktar", "Kayıt sayıları", "Veri bulguları"]) expect(screen.queryByText(ad)).toBeNull();
    expect(document.querySelector(".yonetici-isareti")).toBeNull();
    expect(screen.queryByText(/yalnız yöneticiye görünür/)).toBeNull();
  });

  it("no page has more than six cards, and no card speaks of Sheets, a connection file or 'tablolara bağlan'", async () => {
    await ac();
    for (const g of [/Ben/, /Ofis/, /Asistan ve İçtihat/, /Veri ve bakım/]) {
      git(g);
      await new Promise((r) => setTimeout(r, 30));
      expect(kartlar().length).toBeGreaterThan(0);
      expect(kartlar().filter((k) => k !== "Gelişmiş").length).toBeLessThanOrEqual(6);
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
    expect(seciliSayfa()).toBe("Veri ve bakım");
  });

  it("a reload (an address with the page) and Back return to the page", async () => {
    location.hash = "#ayarlar?g=ofis";
    await ac();
    expect(seciliSayfa()).toBe("Ofis");
    git(/Veri ve bakım/);
    expect(seciliSayfa()).toBe("Veri ve bakım");
    location.hash = "#ayarlar?g=ofis";
    fireEvent(window, new HashChangeEvent("hashchange"));
    await waitFor(() => expect(seciliSayfa()).toBe("Ofis"));
  });

  it("the old addresses still open the page that now holds their cards", async () => {
    for (const [eski, ad, yeni] of [["baglanti", "Veri ve bakım", "veri"], ["yonetim", "Veri ve bakım", "veri"], ["buro", "Ofis", "ofis"], ["takvim", "Ofis", "ofis"]] as const) {
      location.hash = `#ayarlar?g=${eski}`;
      await ac();
      expect(seciliSayfa()).toBe(ad);
      expect(location.hash).toBe(`#ayarlar?g=${yeni}`);
      cleanup();
    }
  });

  it("an address with no page opens the page of the last visit", async () => {
    await ac({ tercih: { sayfa: "asistan" } });
    expect(seciliSayfa()).toBe("Asistan ve İçtihat");
    expect(location.hash).toBe("#ayarlar?g=asistan");
  });
});

describe("Ayarlar: the tools open in their own window", () => {
  const veri = async () => {
    await ac();
    git(/Veri ve bakım/);
    await gelismisAc();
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
    await gelismisAc();
    expect((await satir("Düzeltme araçları", "Yazım düzeltme")).textContent).toMatch(/Son denetim: \d+ düzeltme · \d+ olduğu gibi bırakılan/);
  });

  it("Veri bulguları: the findings of the last read open in their own window", async () => {
    await veri();
    expect(screen.queryByRole("region", { name: "Veri raporu" })).toBeNull();
    fireEvent.click(await satir("Düzeltme araçları", "Veri bulguları"));
    const pencere = within(await screen.findByRole("dialog", { name: "Veri bulguları" }));
    expect(pencere.getByRole("region", { name: "Veri raporu" })).toBeTruthy();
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
          <Ayarlar tercih={VARSAYILAN} onTercih={() => undefined} />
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
    expect(within(durum).getByRole("status").textContent).toMatch(/^Kayıtlar (az önce |\d+ \S+ önce )?okundu · (her şey yerinde|\d+ kayıtta gözden geçirilecek bilgi var)$/);
    expect(within(durum).getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    for (const t of [/Teknik ayrıntılar/, /Okunan kayıtlar/, /gözden geçir/]) expect(screen.queryByText(t)).toBeNull();
  });

  it("shows no last-write time and no record counts, not even to the yönetici (2.21)", async () => {
    await ac({ yedek: yedekli("2026-11-22T15:30:00Z") });
    git(/Veri ve bakım/);
    const durum = within(await screen.findByRole("region", { name: "Kayıtların durumu" }));
    expect(durum.queryByText(/Son kayıt/)).toBeNull();
    expect(durum.queryByRole("button", { name: "Kayıt sayıları" })).toBeNull();
    expect(durum.queryByText(/Çalışan:/)).toBeNull();
  });

  it("a status that cannot be read says nothing about the last write, and the backup card offers another try", async () => {
    const kapi = yedekli("2026-11-22T15:30:00Z");
    kapi.hata.durum = "baglanti_yok";
    await ac({ yedek: kapi });
    git(/Veri ve bakım/);
    expect(await within(await screen.findByRole("region", { name: "Yedekleme" })).findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.queryByText(/Son kayıt:/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Kayıt sayıları" })).toBeNull();
  });
});

describe("Ayarlar: Görünüm", () => {
  it("offers the six looks (Klasik mavi first, Grafit second, no Gökyüzü), marks the chosen one and hands the new choice up", async () => {
    const secilen: Tercih[] = [];
    const k = await kur({}, undefined, { yonetici: true, dava: kirli });
    render(
      <OturumSaglayici oturum={k.o}>
        <Ayarlar tercih={{ ...VARSAYILAN, palet: "lagun" }} onTercih={(t) => secilen.push(t)} />
      </OturumSaglayici>,
    );
    const grup = await screen.findByRole("group", { name: "Görünüm" });
    const dugmeler = within(grup).getAllByRole("button");
    expect(dugmeler.map((b) => b.getAttribute("aria-label"))).toEqual(["Klasik mavi", "Grafit", "Lagün", "Zümrüt", "Alacakaranlık", "Pudra", "Özel renk"]);
    expect(within(grup).getByRole("button", { name: "Lagün" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(grup).getByRole("button", { name: "Zümrüt" }));
    expect(secilen.at(-1)?.palet).toBe("zumrut");
  });
});

describe("R-46: Çıkış says so when the sign-out could not be saved for good", () => {
  async function acCikisli() {
    const k = await kur({}, undefined, { yonetici: true });
    let once: unknown = null;
    let sarili: unknown = null;
    const o = { ...k.o, al: () => { const d = k.o.al(); if (d !== once) { once = d; sarili = { ...d, cikisAdresi: "/aktarici/oturum/cikis" }; } return sarili as ReturnType<typeof k.o.al>; } };
    render(<OturumSaglayici oturum={o}><Ayarlar tercih={VARSAYILAN} onTercih={() => undefined} /></OturumSaglayici>);
  }
  it("shows the plain sentence, not success, when the relay answers `kalici: false`", async () => {
    const eski = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ iptal: true, kalici: false }), { headers: { "content-type": "application/json" } })) as typeof fetch;
    try {
      await acCikisli();
      fireEvent.click(screen.getByRole("button", { name: "Çıkış" }));
      expect(await screen.findByText("Oturumlar bu cihazda kapatıldı ama kalıcı olarak kaydedilemedi; birazdan tekrar deneyin.")).toBeTruthy();
    } finally {
      globalThis.fetch = eski;
    }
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
    const kart = within(screen.getByRole("region", { name: "Ortak bilgisayar" }));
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
