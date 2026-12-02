// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { GecmisSatiri } from "../../../alan/dosya/sorgular";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { Kabuk } from "../../app/Kabuk";
import { GecmisListesi } from "./DosyaGecmis";

afterEach(cleanup);

const HEPSI: GecmisSatiri[] = [
  { tarih: "2026-11-20", tur: "durusma", baslik: "Duruşma · Ankara 3. Asliye Hukuk", ayrinti: "10:30", durum: "Bekliyor" },
  { tarih: "2026-11-18", tur: "sure", baslik: "Süre açıldı: Cevap", ayrinti: "Son gün 02.12.2026", durum: "Açık" },
  { tarih: "2026-11-17", tur: "teblig", baslik: "Tebliğ: Dava dilekçesi", ayrinti: "Posta" },
  { tarih: "2026-11-15", tur: "gorev", baslik: "Cevap dilekçesini yaz", durum: "Tamamlandı" },
  { tarih: "2026-11-12", tur: "belge", baslik: "İhtarname", ayrinti: "Ödeme · E-posta", durum: "Gönderildi" },
  { tarih: "2026-11-10", tur: "not", baslik: "Müvekkille görüşüldü", ayrinti: "Ayşe Yılmaz" },
  { tarih: "2026-11-05", tur: "odeme", baslik: "Harç", ayrinti: "Gider 1.000,00" },
  { tarih: "", tur: "not", baslik: "Günü okunamayan not" },
];

const basliklar = () => within(screen.getByRole("list")).getAllByRole("listitem").map((l) => l.textContent ?? "");

describe("DosyaGecmis · the Geçmiş tab (16-U-03)", () => {
  it("shows one of each kind, newest first, with the day as 20.11.2026", () => {
    render(<GecmisListesi satirlar={HEPSI} />);
    const l = basliklar();
    expect(l).toHaveLength(8);
    expect(l[0]).toContain("Duruşma · Ankara 3. Asliye Hukuk");
    expect(l[0]).toContain("20.11.2026");
    expect(l[0]).toContain("Bekliyor");
    expect(l[6]).toContain("Harç");
    expect(l[7]).toContain("Günü okunamayan not");
  });

  it("filters by Tümü · Duruşma · Süre · Görev · Belge · Not", () => {
    render(<GecmisListesi satirlar={HEPSI} />);
    // 19-F1-05 (point 9): one "Filtre" entry; the kinds live in its menu
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Filtre ▾"]);
    const sec = (ad: string) => { fireEvent.click(screen.getByRole("button", { name: /^Filtre/ })); fireEvent.click(screen.getByRole("menuitem", { name: ad })); };
    sec("Duruşma");
    expect(basliklar()).toHaveLength(1);
    sec("Süre");
    expect(basliklar().map((t) => t.includes("Süre açıldı") || t.includes("Tebliğ"))).toEqual([true, true]);
    sec("Not");
    expect(basliklar()).toHaveLength(2);
    sec("Tümü");
    expect(basliklar()).toHaveLength(8);
  });

  it("an empty file says so in one plain line; an empty filter says which kind has nothing", () => {
    const { rerender } = render(<GecmisListesi satirlar={[]} />);
    expect(screen.getByText("Bu dosyada henüz kayıtlı bir hareket yok.")).toBeTruthy();
    rerender(<GecmisListesi satirlar={[HEPSI[0]!]} />);
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Görev" }));
    expect(screen.getByText("Bu dosyada görev kaydı yok.")).toBeTruthy();
  });
});

describe("the Geçmiş tab of a real file", () => {
  it("draws the file's own history from the office picture", async () => {
    localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Cevabı yaz", dosya: "D-0001", son: "2026-11-25" });
    location.hash = "#dosyalar?k=D-0001";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    fireEvent.click(await screen.findByRole("tab", { name: "Geçmiş" }));
    expect(await screen.findByText("Cevabı yaz")).toBeTruthy();
    expect(screen.queryByText("Bu dosyada henüz kayıtlı bir hareket yok.")).toBeNull();
  });
});
