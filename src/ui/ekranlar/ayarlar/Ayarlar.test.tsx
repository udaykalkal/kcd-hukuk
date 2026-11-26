// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { kur } from "../../../oturum/sahteKur";
import { dbKapisiSahte } from "../../../oturum/sahteVeritabani";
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

async function ac(ek: { yonetici?: boolean; tercih?: Partial<Tercih> } = {}) {
  const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: ek.yonetici ?? true, dava: kirli });
  const tercih: Tercih = { ...VARSAYILAN, ...(ek.tercih ?? {}) };
  render(
    <OturumSaglayici oturum={k.o}>
      <Ayarlar tercih={tercih} anahtarVar={false} onTercih={() => undefined} onAnahtar={() => undefined} tablolarOkundu />
    </OturumSaglayici>,
  );
  return k;
}

/** The row of one tool in the Yönetim list (the whole row is the button). */
const yonetimSatiri = async (ad: string): Promise<HTMLElement> => {
  const liste = await screen.findByRole("region", { name: "Yönetim araçları" });
  return await waitFor(() => {
    const b = within(liste).queryAllByRole("button").find((x) => x.querySelector(".ls-t")?.textContent === ad);
    if (!b) throw new Error(`no row ${ad}`);
    return b;
  });
};
const nav = () => within(screen.getByRole("navigation", { name: "Ayarlar sayfaları" }));
const git = (ad: RegExp | string) => fireEvent.click(nav().getByRole("button", { name: ad }));
const kartlar = (): string[] => screen.getAllByRole("region").map((r) => r.getAttribute("aria-label") ?? "");

describe("Ayarlar: the groups", () => {
  it("lists the six groups in order for a yönetici", async () => {
    await ac();
    await waitFor(() => expect(nav().getAllByRole("button")).toHaveLength(6));
    const adlar = nav().getAllByRole("button").map((b) => b.querySelector(".set-item-ad")?.firstChild?.textContent);
    expect(adlar).toEqual(["Ben", "Büro ve ekip", "Asistan ve anahtarlar", "Takvim ve Drive", "Veri", "Yönetim"]);
  });

  it("a person who is not a yönetici sees no Yönetim group, even when the address asks for it", async () => {
    location.hash = "#ayarlar?g=yonetim";
    await ac({ yonetici: false });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Ben" })).toBeTruthy());
    expect(nav().getAllByRole("button")).toHaveLength(5);
    expect(nav().queryByRole("button", { name: /Yönetim/ })).toBeNull();
    expect(screen.queryByRole("region", { name: "Yazım düzeltme" })).toBeNull();
  });

  it("Ben: profile, theme and this device's lock, with Çıkış", async () => {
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

  it("Takvim ve Drive: the folders with their state and the calendar", async () => {
    await ac();
    git(/Takvim ve Drive/);
    expect(kartlar()).toEqual(["Drive", "Şablon klasörü", "Takvim"]);
    const drive = within(screen.getByRole("region", { name: "Drive" }));
    expect(drive.getByText("Yazılır")).toBeTruthy();
    expect(drive.getByText("Salt okunur")).toBeTruthy();
  });

  it("Asistan ve anahtarlar: the model, the keys and the two services", async () => {
    await ac();
    git(/Asistan ve anahtarlar/);
    expect(screen.getByRole("region", { name: "Yapay zeka" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "İçtihat" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Çalışan model" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Yeni anahtar" })).toBeTruthy();
  });

  it("Büro ve ekip: the page of the team", async () => {
    await ac();
    git(/Büro ve ekip/);
    expect(await screen.findByText(/Büro profili|Önce ofis dosyasına bağlanın/)).toBeTruthy();
  });

  it("Veri: one plain sentence and Yeniden oku first; the technical cards sit behind a closed Teknik ayrıntılar for the yönetici", async () => {
    await ac();
    git(/Bağlantı ve durum/);
    const durum = screen.getByRole("region", { name: "Tabloların durumu" });
    expect(within(durum).getByRole("status").textContent).toMatch(/^Tablolar (az önce |\d+ \S+ önce )?okundu · (her şey yerinde|\d+ kayıtta düzeltme önerisi( · gözden geçir)?)$/);
    expect(screen.getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    expect(screen.queryByText(/Program henüz bir hücre yazmaz/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Kuru bağlantı raporu" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Tablo düzeni" })).toBeNull();
    const ayr = await screen.findByRole("button", { name: "Teknik ayrıntılar" });
    expect(ayr.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(ayr);
    expect(screen.getByRole("region", { name: "Kuru bağlantı raporu" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Ofis tabloları" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Tablo düzeni" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Yazım düzeltme" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Denetim kaydı" })).toBeNull();
  });

  it("Veri: a person who is not a yönetici sees the sentence and Yeniden oku but no Teknik ayrıntılar", async () => {
    await ac({ yonetici: false });
    git(/Bağlantı ve durum/);
    expect(screen.getByRole("region", { name: "Tabloların durumu" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeniden oku" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Teknik ayrıntılar" })).toBeNull());
    expect(screen.queryByRole("region", { name: "Kuru bağlantı raporu" })).toBeNull();
  });

  it("no card prints more than five lines of a list on the page", async () => {
    await ac();
    for (const g of [/Ben/, /Takvim ve Drive/, /Asistan ve anahtarlar/, /Bağlantı ve durum/, /Düzeltme, aktarım, denetim/]) {
      await waitFor(() => git(g));
      // the Yönetim tools are one list of rows by design
      for (const kart of screen.getAllByRole("region").filter((r) => r.getAttribute("aria-label") !== "Yönetim araçları")) {
        for (const liste of within(kart).queryAllByRole("list")) expect(within(liste).queryAllByRole("listitem").length).toBeLessThanOrEqual(5);
      }
    }
  });

  it("Yönetim: the tools are ONE list with one row each (name, state, chevron), no lone Aç button, no card per tool", async () => {
    await ac();
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    const liste = await screen.findByRole("region", { name: "Yönetim araçları" });
    await waitFor(() => expect(within(liste).queryAllByRole("button").map((b) => b.querySelector(".ls-t")?.textContent)).toContain("Müvekkil birleştir"));
    expect(within(liste).queryAllByRole("button").map((b) => b.querySelector(".ls-t")?.textContent)).toEqual(["Yazım düzeltme", "Müvekkil birleştir", "İçe aktarılan görevleri düzenle", "Veritabanına aktarım", "Ofis onayları", "Toplu içe aktar", "Denetim kaydı"]);
    expect(within(liste).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
    for (const t of ["Yazım düzeltme", "Müvekkil birleştir", "İçe aktarılan görevleri düzenle", "Veritabanına aktarım", "Ofis onayları", "Toplu içe aktar", "Denetim kaydı"]) expect(screen.queryByRole("region", { name: t })).toBeNull();
  });
});

describe("Ayarlar: the address keeps the group", () => {
  it("choosing a group writes it into the address", async () => {
    await ac();
    git(/Bağlantı ve durum/);
    expect(location.hash).toBe("#ayarlar?g=veri");
    expect(nav().getByRole("button", { name: /Bağlantı ve durum/ }).getAttribute("aria-current")).toBe("page");
  });

  it("a reload (an address with the group) and Back return to the group", async () => {
    location.hash = "#ayarlar?g=takvim";
    await ac();
    expect(screen.getByRole("heading", { name: "Takvim ve Drive" })).toBeTruthy();
    git(/Bağlantı ve durum/);
    expect(screen.getByRole("heading", { name: "Veri" })).toBeTruthy();
    location.hash = "#ayarlar?g=takvim";
    fireEvent(window, new HashChangeEvent("hashchange"));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Takvim ve Drive" })).toBeTruthy());
  });

  it("the old address and the old stored id still open the right group", async () => {
    location.hash = "#ayarlar?g=baglanti";
    await ac();
    expect(screen.getByRole("heading", { name: "Veri" })).toBeTruthy();
    cleanup();
    location.hash = "#ayarlar";
    await ac({ tercih: { sayfa: "veri" } });
    expect(screen.getByRole("heading", { name: "Veri" })).toBeTruthy();
    expect(location.hash).toBe("#ayarlar?g=veri");
  });

  it("an address with no group opens the group of the last visit", async () => {
    await ac({ tercih: { sayfa: "asistan" } });
    expect(screen.getByRole("heading", { name: "Asistan ve anahtarlar" })).toBeTruthy();
  });
});

describe("Ayarlar: the tools open in their own window", () => {
  it("Yazım düzeltme: the window has its two tabs and keeps its list while the page is open", async () => {
    await ac();
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    const satir = await yonetimSatiri("Yazım düzeltme");
    expect(satir.textContent).toContain("Henüz denetlenmedi");
    fireEvent.click(satir);
    const pencere = within(await screen.findByRole("dialog", { name: "Yazımı denetle" }));
    fireEvent.click(pencere.getByRole("button", { name: "Yazımı denetle" }));
    const sekmeler = within(await pencere.findByRole("tablist")).getAllByRole("tab").map((t) => t.textContent);
    expect(sekmeler[0]).toMatch(/^Düzeltmeler/);
    expect(sekmeler[1]).toMatch(/^Olduğu gibi bırakılanlar/);
    fireEvent.click(pencere.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // another group and back: the page still holds the last run
    git(/Ben/);
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    expect((await yonetimSatiri("Yazım düzeltme")).textContent).toMatch(/Son denetim: \d+ düzeltme · \d+ olduğu gibi bırakılan/);
  });

  it("Veritabanına aktarım: the window has the day, Önizle and the tabs; the preview stays after another group", async () => {
    await ac();
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    fireEvent.click(await yonetimSatiri("Veritabanına aktarım"));
    const pencere = within(await screen.findByRole("dialog", { name: "Veritabanına aktarım (deneme)" }));
    fireEvent.click(pencere.getByRole("button", { name: "Önizle" }));
    await pencere.findByRole("table", { name: "Türe göre kayıt sayısı" });
    expect(pencere.getAllByRole("tab")).toHaveLength(10);
    fireEvent.click(pencere.getByRole("button", { name: "Pencereyi kapat" }));
    git(/Ben/);
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    expect((await yonetimSatiri("Veritabanına aktarım")).textContent).toMatch(/Son önizleme: \d+ kayıt/);
  });

  it("Denetim kaydı: the card says the last line; the window lists, filters and searches", async () => {
    await ac();
    await waitFor(() => git(/Düzeltme, aktarım, denetim/));
    fireEvent.click(await yonetimSatiri("Denetim kaydı"));
    const pencere = within(await screen.findByRole("dialog", { name: "Denetim kaydı" }));
    expect(pencere.getByLabelText("Tür")).toBeTruthy();
    expect(pencere.getByText(/kayıt yok/i)).toBeTruthy();
  });
});

describe("Ayarlar: Görünüm", () => {
  it("offers the four looks, marks the chosen one and hands the new choice up", async () => {
    const secilen: Tercih[] = [];
    const k = await kur({}, undefined, { veritabani: dbKapisiSahte(), yonetici: true, dava: kirli });
    render(
      <OturumSaglayici oturum={k.o}>
        <Ayarlar tercih={{ ...VARSAYILAN, palet: "lagun" }} anahtarVar={false} onTercih={(t) => secilen.push(t)} onAnahtar={() => undefined} tablolarOkundu />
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
