// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
  ],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [
    MV_BASLIK,
    ["M-0001", "Kurgu Ltd", "Aktif", "Tüzel kişi", "0555 000 00 00", "kurgu@example.test", "1234567890", "Ayşe Yılmaz", "https://drive.google.com/drive/folders/klasor1", "Eski müşteri"],
    ["M-0002", "Başka AŞ", "Aktif", "Tüzel kişi", "", "", "", "", "", ""],
    ["M-0003", "Boş Kişi", "Aktif", "Gerçek kişi", "", "", "", "", "", ""],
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
    expect(screen.getByRole("heading", { name: "Kurgu Ltd" })).toBeTruthy();
    const chips = document.querySelector(".dh-chips") as HTMLElement;
    expect(within(chips).getByText("M-0001")).toBeTruthy();
    expect(within(chips).getByText("Şirket")).toBeTruthy();
    expect(within(chips).getByText("Aktif").className).toContain("dl2-pill");
    expect(within(chips).getByText("Ayşe Yılmaz")).toBeTruthy();
    expect((screen.getByRole("link", { name: "Klasörü Drive’da aç" }) as HTMLAnchorElement).href).toBe("https://drive.google.com/drive/folders/klasor1");
    // not connected: "Yeni" and the "⋯" command stay closed with their reason
    expect((screen.getByRole("button", { name: "Bu müvekkile yeni kayıt" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Diğer işlemler" })).toBeTruthy();
  });

  it("the cards count only this client's records: open dosya, coming hearings, open görev, open süre", () => {
    ac("M-0001");
    const kart = (ad: string) => (screen.getByText(ad).parentElement as HTMLElement).querySelector("b")?.textContent;
    expect(kart("Açık dosya")).toBe("1");
    expect(kart("Yaklaşan duruşma")).toBe("1");
    expect(kart("Açık görev")).toBe("1");
    expect(kart("Açık süre")).toBe("0");
  });

  it("the next date is said under the name", () => {
    ac("M-0001");
    expect(document.querySelector(".dy-siradaki")?.textContent).toContain("25.11.2026");
    expect(document.querySelector(".dy-siradaki")?.textContent).toContain("D-0001");
  });

  it("an unknown number says so and leads back to the list", () => {
    ac("M-9999");
    expect(screen.getByText("Kayıt bulunamadı")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Müvekkillere dön" })).toBeTruthy();
  });
});

describe("Müvekkil page: tabs", () => {
  it("Dosyalar lists this client's dosyalar in the list's own row, open ones first and closed ones apart", () => {
    ac("M-0001");
    const acikGrup = screen.getByRole("region", { name: "Açık dosyalar" });
    const satir = within(acikGrup).getByText("D-0001").closest("a") as HTMLElement;
    expect(satir.getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(satir).getByText("Derdest").className).toContain("dl2-t-");
    const kapaliGrup = screen.getByRole("region", { name: "Kapalı dosyalar" });
    expect(within(kapaliGrup).getByText("D-0002")).toBeTruthy();
    expect(screen.queryByText("D-0003")).toBeNull();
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
    const satir = screen.getByText("Cevap dilekçesi").closest(".bl-satir") as HTMLElement;
    expect(within(satir).getByText("Taslak · kaydedilmedi").className).toContain("warn");
    expect(screen.queryByText("Başka taslak")).toBeNull();
    // the client's folder is linked in its row of the sheet
    expect(screen.getByText("Müvekkil klasörü")).toBeTruthy();
  });

  it("Bilgiler shows the contact and the record, and the edit button is closed when not connected", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^Bilgiler/));
    expect(screen.getByText("0555 000 00 00")).toBeTruthy();
    expect(screen.getByText("kurgu@example.test")).toBeTruthy();
    // the panel beside the page does not repeat what the tab says
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.getByText("1234567890", { selector: "dd" })).toBeTruthy();
    expect(screen.getByText("Eski müşteri")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Düzenle" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a client with nothing shows the empty states of every tab and no panel", () => {
    ac("M-0003");
    expect(screen.getByText("Bu müvekkilin dosyası yok.")).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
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

describe("Müvekkil page: address and money", () => {
  it("the address keeps the open tab and a link to it opens that tab", () => {
    ac("M-0001");
    fireEvent.click(sekme(/^Takvim/));
    expect(location.hash).toBe("#dosyalar?m=M-0001&s=takvim");
    fireEvent.click(sekme(/^Dosyalar/));
    expect(location.hash).toBe("#dosyalar?m=M-0001");
    cleanup();
    history.replaceState(null, "", "#dosyalar?m=M-0001&s=is");
    ac("M-0001");
    expect(sekme(/^İş/).getAttribute("aria-selected")).toBe("true");
  });

  it("Mali is not offered, and no amount is shown, when the session holds no gelir data", () => {
    ac("M-0001");
    expect(screen.queryByRole("tab", { name: /^Mali/ })).toBeNull();
    expect(screen.queryByText("Tahsil edilen")).toBeNull();
    expect(screen.queryByText("Bekleyen")).toBeNull();
    history.replaceState(null, "", "#dosyalar?m=M-0001&s=mali");
    cleanup();
    ac("M-0001");
    // a tab the page does not offer falls back to the first
    expect(sekme(/^Dosyalar/).getAttribute("aria-selected")).toBe("true");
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
    expect(satirlar(t, SAHTE_DOSYA.uygulama ?? "", "GÖREVLER")[0]?.DURUM).toBe("Tamamlandı");
    expect((screen.getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }) as HTMLInputElement).checked).toBe(true);
  });

  it("Mali is offered with its two numbers, and shows an empty client's empty state", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001");
    expect(await screen.findByText("Tahsil edilen")).toBeTruthy();
    expect(screen.getByText("Bekleyen")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /^Mali/ }));
    expect(location.hash).toBe("#dosyalar?m=M-0001&s=mali");
    expect(screen.getByText("Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.")).toBeTruthy();
    const bag = screen.getByRole("link", { name: /Eşleşmemiş kayıtlarda ara: / }) as HTMLAnchorElement;
    expect(decodeURIComponent(bag.getAttribute("href") ?? "")).toMatch(/^#mali\?e=.+/);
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
    expect((await screen.findByText("Tahsil edilen")).previousElementSibling?.textContent).toBe("10.000,00 TL");
    expect(screen.getByText("Bekleyen").previousElementSibling?.textContent).toBe("20.000,00 TL");
    expect(screen.getByRole("region", { name: "Tahsilatlar" }).textContent).toContain("10.000,00 TL");
    expect(screen.getByRole("region", { name: "Tahsilatlar" }).textContent).not.toContain("5.000,00 TL");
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

  it("\"Yeni\" opens the Yeni window with this müvekkil already chosen", async () => {
    const t = await hazir();
    kabuk(t, "#dosyalar?m=M-0001&s=is");
    fireEvent.click(await screen.findByRole("button", { name: "Bu müvekkile yeni kayıt" }));
    const p = await screen.findByRole("dialog", { name: "Yeni" });
    fireEvent.click(within(p).getByRole("tab", { name: "Kayıt" }));
    fireEvent.click(within(p).getByRole("button", { name: "Not" }));
    expect(p.textContent).toContain("M-0001");
    expect(within(p).getByRole("button", { name: "değiştir" })).toBeTruthy();
  });
});
