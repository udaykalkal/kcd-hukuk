// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { taslakMetinden, taslaklariTemizle } from "../belge/taslakDurum";
import { MuvekkilSayfa } from "./Muvekkil";

const SIMDI = new Date("2026-11-23T07:00:00Z");
const DAVA_BASLIK = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "SORUMLU AVUKAT", "MAHKEME", "ESAS NO", "DURUŞMA TARİHİ", "DAVA KONUSU", "BÜRO"];
const MV_BASLIK = ["KCD NO", "AD / UNVAN", "DURUM", "TÜR", "TELEFON", "E-POSTA", "VERGİ NO", "SORUMLU AVUKAT", "KCD KLASÖRÜ", "NOTLAR"];

/** Two clients: M-0001 has an open and a closed dosya of its own, M-0002 has one dosya and M-0003 nothing at all. */
const okuma: OfisIzgara = {
  davalar: [
    DAVA_BASLIK,
    ["D-0001", "Kurgu Ltd", "M-0001", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "25.11.2026", "Alacak", "KCD"],
    ["D-0002", "Kurgu Ltd", "M-0001", "Kapandı", "Ayşe Yılmaz", "İzmir 1. Asliye Hukuk", "2024/9", "", "Tazminat", "KCD"],
    ["D-0003", "Başka AŞ", "M-0002", "Derdest", "Ayşe Yılmaz", "Bursa 2. İş Mahkemesi", "2026/77", "26.11.2026", "İşçilik alacağı", "KCD"],
    ["D-0004", "Zincir AŞ", "M-0004", "İstinaf", "Ayşe Yılmaz", "Ankara BAM 5. HD", "2025/10", "", "Alacak", "KCD"],
    ["D-0005", "Zincir AŞ", "M-0004", "Karara çıktı", "Ayşe Yılmaz", "Ankara 1. Asliye Hukuk", "2025/20", "", "Tazminat", "KCD"],
    ["D-0006", "Zincir AŞ", "M-0004", "Derdest", "Ayşe Yılmaz", "Ankara 2. Asliye Hukuk", "2026/30", "", "Itiraz", "KCD"],
    ["D-0007", "Zincir AŞ", "M-0004", "Kapandı", "Ayşe Yılmaz", "Ankara 4. Asliye Hukuk", "2020/40", "", "Alacak", "KCD"],
    ["D-0008", "Zincir AŞ", "M-0004", "Yargıtay", "Ayşe Yılmaz", "Yargıtay 3. HD", "2024/50", "", "Alacak", "KCD"],
  ],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [
    MV_BASLIK,
    ["M-0001", "Kurgu Ltd", "Aktif", "Tüzel kişi", "0555 000 00 00", "kurgu@example.test", "1234567890", "Ayşe Yılmaz", "https://drive.google.com/drive/folders/klasor1", "Eski müşteri"],
    ["M-0002", "Başka AŞ", "Aktif", "Tüzel kişi", "", "", "", "", "", ""],
    ["M-0003", "Boş Kişi", "Aktif", "Gerçek kişi", "", "", "", "", "", ""],
    ["M-0004", "Zincir AŞ", "Aktif", "Tüzel kişi", "", "", "", "", "", ""],
    ["M-0009", "Eski Kayıt", "Birleştirildi", "Gerçek kişi", "", "", "", "", "", "→ M-0001 ile birleştirildi"],
  ],
  durusmalar: [
    ["KCD NO", "TARİH", "SAAT", "MAHKEME", "DOSYA NO", "DOSYA KCD NO"],
    ["U-0001", "25.11.2026", "10:30", "Ankara 3. Asliye Hukuk", "2026/11", "D-0001"],
    ["U-0002", "10.11.2026", "09:00", "Ankara 3. Asliye Hukuk", "2026/11", "D-0001"],
    ["U-0003", "26.11.2026", "11:00", "Bursa 2. İş Mahkemesi", "2026/77", "D-0003"],
  ],
  gorevler: [
    ["KCD NO", "DURUM", "SON TARİH", "GÖREV", "DOSYA NO", "MÜVEKKİL NO", "TÜR"],
    ["G-0001", "Açık", "2026-11-24", "Cevap dilekçesini yaz", "D-0001", "M-0001", ""],
    ["G-0002", "Açık", "2026-11-25", "Başka işi yap", "D-0003", "M-0002", ""],
  ],
  notlar: [
    ["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT"],
    ["N-0001", "2026-11-20", "AY", "M-0001", "Kurgu Ltd", "Müvekkil sabah aranmalı"],
    ["N-0002", "2026-11-20", "AY", "M-0002", "Başka AŞ", "Başka müvekkilin notu"],
  ],
};

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  history.replaceState(null, "", "#dosyalar");
});
afterEach(() => {
  cleanup();
  taslaklariTemizle();
  localStorage.clear();
});

function ac(no: string, o: OfisIzgara = okuma) {
  return render(
    <OturumSaglayici oturum={sahteOturum().oturum}>
      <MuvekkilSayfa no={no} okuma={o} simdi={SIMDI} />
    </OturumSaglayici>,
  );
}
const sekme = (ad: RegExp) => screen.getByRole("tab", { name: ad });

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const kabuk = (t: SahteOturum, hash: string) => {
  location.hash = hash;
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={SIMDI} />
    </OturumSaglayici>,
  );
};
const satirlar = (t: SahteOturum, dosya: string, sekmeAdi: string, kimlik = "KCD NO"): Record<string, string>[] => {
  const g = t.sheets.hucreler(dosya, sekmeAdi) as string[][];
  const b = g.findIndex((r) => r.includes(kimlik));
  return g.slice(b + 1).map((r) => Object.fromEntries((g[b] ?? []).map((h, i) => [h, r[i] ?? ""])));
};

describe("Müvekkil page: header and numbers", () => {
  it("the header names the client and carries its chips and actions", () => {
    ac("M-0001");
    expect(screen.getByRole("heading", { name: "Kurgu Ltd." })).toBeTruthy();
    const chips = document.querySelector(".dyh-numara") as HTMLElement;
    expect(chips.textContent).toContain("M-0001 · Şirket");
    // owner 26.11: the normal state shows no chip
    expect(within(chips).queryByText("Aktif")).toBeNull();
    expect(within(chips).getByText("Ayşe Yılmaz")).toBeTruthy();
    // 2.21: the initials mark in the client's tint; the folder is a line of the ⋯ menu
    expect(chips.querySelector(".bas-harfler")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Diğer işlemler" }));
    expect((screen.getByRole("menuitem", { name: "Drive klasörü" }) as HTMLAnchorElement).href).toBe("https://drive.google.com/drive/folders/klasor1");
    fireEvent.keyDown(document, { key: "Escape" });
    // 19-UA-09: the page has no "Yeni ▾" of its own: the shell's one "+ Yeni" does it
    expect(screen.queryByRole("button", { name: "Bu müvekkile yeni kayıt" })).toBeNull();
    expect(screen.getByRole("button", { name: "Diğer işlemler" })).toBeTruthy();
  });

  it("19-UA-07: in the client's menu the removing line is the last one, after a divider, and drawn red", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001");
    fireEvent.click(await screen.findByRole("button", { name: "Diğer işlemler" }));
    const menu = screen.getByRole("menu");
    const satirlar = Array.from(menu.querySelectorAll(".mi, [role=separator]")) as HTMLElement[];
    const son = satirlar[satirlar.length - 1] as HTMLElement;
    expect(son.textContent).toBe("Yanlış açılan müvekkili kaldır");
    expect(son.className).toContain("danger");
    expect((satirlar[satirlar.length - 2] as HTMLElement).getAttribute("role")).toBe("separator");
  });

  it("the phone and the e-mail are copyable text in the header, and \"Ara\" and \"E-posta yaz\" show them as words", async () => {
    const yaz = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText: yaz }, configurable: true });
    ac("M-0001");
    const grup = screen.getByRole("group", { name: "İletişim" });
    await act(async () => {
      fireEvent.click(within(grup).getByRole("button", { name: /Tel 0555 000 00 00/ }));
    });
    expect(yaz).toHaveBeenCalledWith("0555 000 00 00");
    expect(within(grup).getByText("Kopyalandı")).toBeTruthy();
    expect(within(grup).getByRole("button", { name: /E-posta kurgu@example.test/ })).toBeTruthy();
    // nothing is promised by a link that may not open: the number is written out
    expect(within(grup).queryByText(/Aramak için/)).toBeNull();
    fireEvent.click(within(grup).getByRole("button", { name: "Ara" }));
    expect(within(grup).getByText(/Aramak için:/).textContent).toContain("0555 000 00 00");
    fireEvent.click(within(grup).getByRole("button", { name: "E-posta yaz" }));
    expect(within(grup).getByText(/Yazmak için:/).textContent).toContain("kurgu@example.test");
    expect(within(grup).queryByText(/Aramak için/)).toBeNull();
  });

  it("a client with no phone and no e-mail draws no contact line and no buttons", () => {
    ac("M-0002");
    expect(screen.queryByRole("group", { name: "İletişim" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ara" })).toBeNull();
    expect(screen.queryByRole("button", { name: "E-posta yaz" })).toBeNull();
  });

  it("one row of equal cards: without the money file only the three that have a value are drawn", () => {
    ac("M-0001");
    const serit = screen.getByRole("group", { name: "Özet" });
    const kartlar = within(serit).getAllByRole("button");
    expect(kartlar.map((k) => k.querySelector(".muv-kart-ad")?.textContent)).toEqual(["Süren dosya", "Yaklaşan duruşma", "Açık iş"]);
    expect(kartlar.map((k) => k.querySelector(".muv-kart-sayi")?.textContent)).toEqual(["1", "1", "1"]);
    expect(screen.queryByText("Tahsilat bu yıl")).toBeNull();
    expect(screen.queryByText("Masraf bakiyesi")).toBeNull();
  });

  it("a card opens the tab it counts", () => {
    ac("M-0001");
    fireEvent.click(within(screen.getByRole("group", { name: "Özet" })).getByRole("button", { name: /Yaklaşan duruşma/ }));
    expect(sekme(/^Takvim/).getAttribute("aria-selected")).toBe("true");
  });

  it("19-F1-05 (point 9): the next date is said once, in Yaklaşanlar and the Yaklaşan duruşma tile; no strip repeats it under the name", () => {
    ac("M-0001");
    expect(document.querySelector(".dyh-siradaki")).toBeNull();
    expect(document.querySelector('ul[aria-label="Yaklaşanlar"]')?.textContent).toContain("25.11.2026");
  });

  it("an unknown number says so and leads back to the list", () => {
    ac("M-9999");
    expect(screen.getByText("Kayıt bulunamadı")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Müvekkillere dön" })).toBeTruthy();
  });
});

/** The rows of one group of the client's dosya table (the heading row names the group); null when the group is not drawn. */
const grupSatirlari = (ad: string): HTMLElement[] | null => {
  const tr = [...document.querySelectorAll<HTMLElement>("tbody tr")];
  const i = tr.findIndex((r) => r.classList.contains("tablo-grup") && (r.textContent ?? "").startsWith(ad));
  if (i < 0) return null;
  const rows: HTMLElement[] = [];
  for (let j = i + 1; j < tr.length && !(tr[j] as HTMLElement).classList.contains("tablo-grup"); j++) rows.push(tr[j] as HTMLElement);
  return rows;
};
describe("Müvekkil page: tabs", () => {
  it("Dosyalar lists this client's dosyalar in the list's own row; a closed one is not under \"Süren\"", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^Dosyalar/));
    // 2.21: one table (the Dosyalar table) in three groups
    const suren = grupSatirlari("Süren dosyalar") as HTMLElement[];
    const satir = suren.map((r) => r.querySelector('a[href="#dosyalar?k=D-0001"]')).find(Boolean) as HTMLElement;
    expect(satir.getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(satir.closest("tr")?.querySelector(".kutucuk")).toBeTruthy();
    expect(satir.textContent).not.toContain("D-0001");
    expect((grupSatirlari("Kapanan") ?? []).some((r) => r.querySelector('a[href="#dosyalar?k=D-0002"]'))).toBe(true);
    expect(grupSatirlari("Kanun yolunda")).toBeNull();
    expect(document.querySelector('a[href="#dosyalar?k=D-0003"]')).toBeNull();
  });

  it("\"Süren\" holds only a dosya still being fought: İstinaf and Yargıtay are Kanun yolunda, Karara çıktı and Kapandı are Kapanan, never under \"Açık\"", () => {
    ac("M-0004");
    expect(screen.queryByRole("region", { name: /Açık/ })).toBeNull();
    fireEvent.click(sekme(/^Dosyalar/));
    const var_ = (ad: string, no: string) => (grupSatirlari(ad) ?? []).some((r) => r.querySelector(`a[href="#dosyalar?k=${no}"]`) !== null);
    expect(var_("Süren dosyalar", "D-0006")).toBe(true);
    expect(grupSatirlari("Süren dosyalar")).toHaveLength(1);
    expect(var_("Kanun yolunda", "D-0004")).toBe(true);
    expect(var_("Kanun yolunda", "D-0008")).toBe(true);
    expect(var_("Kapanan", "D-0005")).toBe(true);
    expect(var_("Kapanan", "D-0007")).toBe(true);
    // the strip counts the same: one running, and the rest named under it
    const kart = within(screen.getByRole("group", { name: "Özet" })).getByRole("button", { name: /Süren dosya/ });
    expect(kart.querySelector(".muv-kart-sayi")?.textContent).toBe("1");
    expect(kart.querySelector(".muv-kart-alt")?.textContent).toBe("toplam 5 dosya · 2 kanun yolunda · 2 kapanan");
  });

  it("İş shows this client's görev and not, and not another client's", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^İş/));
    expect(screen.getByText("Cevap dilekçesini yaz")).toBeTruthy();
    expect(screen.getByText("Müvekkil sabah aranmalı")).toBeTruthy();
    expect(screen.queryByText("Başka işi yap")).toBeNull();
    expect(screen.queryByText("Başka müvekkilin notu")).toBeNull();
    expect(screen.getByRole("button", { name: "Görev ekle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Not ekle" })).toBeTruthy();
  });

  it("Takvim lists the coming hearing of its dosya and no past one, no other client's", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^Takvim/));
    const liste = screen.getByRole("list", { name: "Yaklaşan duruşma ve süreler" });
    expect(within(liste).getAllByRole("listitem")).toHaveLength(1);
    expect(liste.textContent).toContain("25.11.2026 10:30");
    expect(liste.textContent).toContain("Ankara 3. Asliye Hukuk");
    expect(liste.textContent).not.toContain("Bursa");
  });

  it("Belgeler lists the unsaved drafts of its dosyalar with the warn chip, and no one else's", () => {
    taslakMetinden("Cevap dilekçesi", "Sayın Mahkeme\n\nCevap metni", "2026-11-23T07:00:00Z", "AY", "D-0001");
    taslakMetinden("Başka taslak", "Metin", "2026-11-23T07:00:00Z", "AY", "D-0003");
    ac("M-0001");
    fireEvent.click(sekme(/^Belgeler/));
    const satir = screen.getByText("Cevap dilekçesi").closest("li.ls") as HTMLElement;
    const kapsul = within(satir).getByText("Taslak · kaydedilmedi");
    expect(kapsul.className).toContain("kapsul");
    expect(kapsul.className).toContain("t-kum");
    expect(screen.queryByText("Başka taslak")).toBeNull();
    // the client's folder is linked in its row of the sheet
    expect(screen.getByText("Müvekkil klasörü")).toBeTruthy();
  });

  it("Bilgiler shows the contact and the record, and the edit button is closed when not connected", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^Bilgiler/));
    expect(screen.getByText("0555 000 00 00", { selector: ".form-denetim span" })).toBeTruthy();
    expect(screen.getByText("kurgu@example.test", { selector: ".form-denetim span" })).toBeTruthy();
    expect(screen.getByText("1234567890", { selector: ".form-denetim span" })).toBeTruthy();
    expect(screen.getByText("Eski müşteri")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Düzenle" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a client with nothing shows the empty states of every tab and no panel", () => {
    ac("M-0003");
    // 19-UA-06: one line, not five zero tiles and three empty cards
    expect(screen.getByText("Bu müvekkilin açık işi yok.")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Özet" })).toBeNull();
    fireEvent.click(sekme(/^Dosyalar/));
    expect(screen.getByText("Bu müvekkilin dosyası yok.")).toBeTruthy();
    // 2.21.1: creating lives in the side menu's Yeni only (it offers a file for this client first)
    expect(screen.queryByRole("button", { name: "Yeni dosya" })).toBeNull();
    fireEvent.click(sekme(/^İş/));
    expect(screen.getByText("Bu müvekkilin görevi ya da toplantısı yok.")).toBeTruthy();
    expect(screen.getByText("Bu müvekkilin notu yok.")).toBeTruthy();
    fireEvent.click(sekme(/^Takvim/));
    expect(screen.getByText("Yaklaşan duruşma ya da süre yok.")).toBeTruthy();
    fireEvent.click(sekme(/^Belgeler/));
    expect(screen.getByText("Bu müvekkilin dosyalarında kayıtlı belge yok.")).toBeTruthy();
    expect(screen.getByText(/Bu müvekkile Drive klasörü bağlanmamış/)).toBeTruthy();
  });
});

describe("Müvekkil page: Genel and no side panel", () => {
  it("opens on Genel: what is coming, the last things that happened and the running dosyalar, with no panel beside the page", () => {
    ac("M-0001");
    expect(sekme(/^Genel/).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("complementary")).toBeNull();
    const yak = screen.getByRole("list", { name: "Yaklaşanlar" });
    expect(yak.textContent).toContain("Duruşma");
    expect(yak.textContent).toContain("Cevap dilekçesini yaz");
    expect(screen.getByRole("list", { name: "Son hareketler" }).textContent).toContain("Müvekkil sabah aranmalı");
    // the narrow card: the other side (here the subject, no other side is written), then court · esas, then the next date; never the record number, and no "Derdest" chip
    const suren = within(screen.getByRole("list", { name: "Süren dosyalar" }));
    const satir = suren.getByText("Alacak").closest("a") as HTMLElement;
    expect(satir.getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(satir.textContent).toContain("Ank. 3. Asliye Hukuk · 2026/11 E.");
    expect(satir.textContent).toContain("25.11.2026");
    expect(satir.textContent).not.toContain("D-0001");
    expect(satir.textContent).not.toContain("Derdest");
    // a closed dosya is not offered as a running one
    expect(screen.queryByText("D-0002")).toBeNull();
    // Sorumlu and Büro are chips in the header, said once; there is no panel repeating them
    expect(screen.queryByText("Müvekkil paneli")).toBeNull();
  });

  it("no tab draws a side panel", () => {
    ac("M-0001");
    for (const ad of [/^Genel/, /^Dosyalar/, /^İş/, /^Takvim/, /^Belgeler/, /^Bilgiler/]) {
      fireEvent.click(sekme(ad));
      expect(screen.queryByRole("complementary")).toBeNull();
    }
  });

  it("a merged client's number opens a page that says where it went and offers no actions", () => {
    ac("M-0009");
    expect(screen.getByRole("heading", { name: "Eski Kayıt" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("M-0001 ile birleştirildi");
    expect((screen.getByRole("link", { name: "M-0001" }) as HTMLAnchorElement).getAttribute("href")).toBe("#dosyalar?m=M-0001");
    expect(screen.queryByRole("button", { name: "Bu müvekkile yeni kayıt" })).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});

describe("Müvekkil page: address and money", () => {
  it("the address keeps the open tab and a link to it opens that tab", () => {
    ac("M-0001");
    expect(sekme(/^Genel/).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(sekme(/^Takvim/));
    expect(location.hash).toBe("#dosyalar?m=M-0001&s=takvim");
    fireEvent.click(sekme(/^Genel/));
    expect(location.hash).toBe("#dosyalar?m=M-0001");
    cleanup();
    history.replaceState(null, "", "#dosyalar?m=M-0001&s=is");
    ac("M-0001");
    expect(sekme(/^İş/).getAttribute("aria-selected")).toBe("true");
  });

  it("Mali is not offered, and no amount is shown, when the session holds no gelir data", () => {
    ac("M-0001");
    expect(screen.queryByRole("tab", { name: /^Mali/ })).toBeNull();
    expect(screen.queryByText("Tahsilat bu yıl")).toBeNull();
    history.replaceState(null, "", "#dosyalar?m=M-0001&s=mali");
    cleanup();
    ac("M-0001");
    // a tab the page does not offer falls back to the first
    expect(sekme(/^Genel/).getAttribute("aria-selected")).toBe("true");
  });
});

describe("Müvekkil page on a connected session", () => {
  it("a görev is ticked from the İş tab and the sheet says Tamamlandı", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    kabuk(t, "#dosyalar?m=M-0001&s=is");
    const kutu = await screen.findByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" });
    await act(async () => {
      fireEvent.click(kutu);
    });
    await waitFor(() => expect(satirlar(t, SAHTE_DOSYA.uygulama ?? "", "GÖREVLER")[0]?.DURUM).toBe("Tamamlandı"));
    expect((screen.getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }) as HTMLInputElement).checked).toBe(true);
  });

  it("with the money file the strip has five equal cards in one row, and Mali opens on the statement with no card row", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001");
    expect(await screen.findByText("Tahsilat bu yıl")).toBeTruthy();
    const serit = screen.getByRole("group", { name: "Özet" });
    expect(within(serit).getAllByRole("button").map((k) => k.querySelector(".muv-kart-ad")?.textContent)).toEqual(["Süren dosya", "Yaklaşan duruşma", "Açık iş", "Tahsilat bu yıl", "Masraf bakiyesi"]);
    fireEvent.click(screen.getByRole("tab", { name: /^Mali/ }));
    expect(location.hash).toBe("#dosyalar?m=M-0001&s=mali&d=buYil");
    // an empty client: one sentence, three ways to add, no card row, no table and no stray green link
    expect(screen.getByText("Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Eşleşmemiş kayıtlarda ara/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "Ekstre özeti" })).toBeNull();
    expect(screen.getByRole("button", { name: "Tahsilat ekle" })).toBeTruthy();
  });

  it("Mali counts paid and still-waiting money from the same ledger Mali uses, for this client only", async () => {
    const t = await hazir();
    const a = await t.oturum.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0001", tutar: 3000000, tur: "dosya", taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }, { vade: "2027-02-01", tutar: 1000000 }] });
    const ano = /A-\d+[\w-]*/.exec(a.etkinlik ?? "")?.[0] ?? "";
    t.ileri(120_000);
    await t.oturum.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0001", tarih: "2026-11-20", net: 1000000, anlasma: ano, taksit: "1" });
    t.ileri(120_000);
    await t.oturum.komut("tahsilatKaydet", { komutId: "t2", muvekkil: "M-0002", tarih: "2026-11-21", net: 500000 });
    kabuk(t, "#dosyalar?m=M-0001&s=mali");
    const kart = await screen.findByRole("button", { name: /Tahsilat bu yıl/ });
    expect(kart.querySelector(".muv-kart-sayi")?.textContent).toContain("10.000,00");
    const tahsilat = screen.getByRole("region", { name: "Tahsilatlar" });
    expect(tahsilat.textContent).toContain("10.000,00");
    expect(tahsilat.textContent).not.toContain("5.000,00");
    expect(screen.getByRole("region", { name: "Anlaşmalar" }).textContent).toContain("1 / 3 taksit");
  });

  it("the contact is edited in a window and the sheet row changes", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001&s=bilgiler");
    fireEvent.click(await screen.findByRole("button", { name: "Düzenle" }));
    const p = await screen.findByRole("dialog", { name: "Müvekkil bilgilerini düzenle" });
    fireEvent.change(within(p).getByLabelText("Telefon"), { target: { value: "0532 111 22 33" } });
    await act(async () => {
      fireEvent.click(within(p).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(satirlar(t, SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER")[0]?.TELEFON).toContain("532"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Müvekkil bilgilerini düzenle" })).toBeNull());
  });

  it("the Vekâletname tab (after Bilgiler) holds the powers of attorney; \"Vekâletname ekle\" is in its card head and saves one", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001&s=vekaletname");
    const tablar = screen.getAllByRole("tab").map((x) => x.textContent ?? "");
    expect(tablar.findIndex((x) => x.startsWith("Vekâletname"))).toBe(tablar.findIndex((x) => x.startsWith("Bilgiler")) + 1);
    expect(sekme(/^Vekâletname/).getAttribute("aria-selected")).toBe("true");
    const kart = await screen.findByRole("region", { name: "Vekaletname" });
    expect(within(kart).getByText("Kayıtlı vekâletname yok.")).toBeTruthy();
    // the page header does not carry it: the button is inside the card
    fireEvent.click(within(kart).getByRole("button", { name: "Vekâletname ekle" }));
    const p = await screen.findByRole("dialog", { name: "Vekâletname" });
    fireEvent.change(within(p).getByLabelText("Tarih"), { target: { value: "2026-01-10" } });
    fireEvent.change(within(p).getByLabelText("Son gün (süreli ise)"), { target: { value: "2026-12-20" } });
    await act(async () => {
      fireEvent.click(within(p).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Vekâletname" })).toBeNull());
  });

  it("the Bilgiler tab no longer carries the power of attorney card", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001&s=bilgiler");
    expect(screen.queryByRole("region", { name: "Vekaletname" })).toBeNull();
  });

  it("\"Yeni\" opens the Yeni window with this müvekkil already chosen", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001&s=is");
    // 19-UA-09: the page's one "+ Yeni" (the shell's) knows the client; the kinds are in its window, none is chosen for the lawyer
    expect(screen.queryByRole("button", { name: "Bu müvekkile yeni kayıt" })).toBeNull();
    fireEvent.click((await screen.findAllByRole("button", { name: "Yeni" }))[0] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Not" }));
    const p = await screen.findByRole("dialog", { name: "Yeni" });
    expect(p.textContent).toContain("M-0001");
    expect(within(p).getByRole("button", { name: "Değiştir" })).toBeTruthy();
  });
});

describe("2.21: the client page's tabs are the shared underlined Sekmeler", () => {
  it("one tab row of the shared control (no arrow buttons of the old row), and the arrow keys move the choice", () => {
    ac("M-0001");
    const satir = screen.getByRole("tablist", { name: "Müvekkil sekmeleri" });
    expect(satir.className).toContain("sekmeler");
    expect(document.querySelector(".sekme-ok")).toBeNull();
    expect(sekme(/^Genel/).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(satir, { key: "ArrowRight" });
    expect(sekme(/^Dosyalar/).getAttribute("aria-selected")).toBe("true");
  });
});
