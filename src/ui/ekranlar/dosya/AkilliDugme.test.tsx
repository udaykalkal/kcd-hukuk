// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { YeniBaglam } from "../../app/yeniBaglam";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "./Dosya";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T12:00:00Z");
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "MÜVEKKİL", "MAHKEME", "ESAS NO", "SORUMLU AVUKAT"];
const DURUSMA = ["KCD NO", "DOSYA KCD NO", "TARİH", "SAAT", "MAHKEME", "DOSYA NO"];
const SURE = ["KCD NO", "DOSYA NO", "SÜRE TÜRÜ", "SON GÜN", "GÜVENLİ SON GÜN", "DURUM"];

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
});
afterEach(cleanup);

interface Kurulum { durum?: string; durusmalar?: string[][]; sureler?: string[][] }
const acilanlar: [string | undefined, unknown][] = [];

async function sayfa(k: Kurulum = {}) {
  const okuma: OfisIzgara = {
    davalar: [DAVA, ["D-0001", "Alacak", k.durum ?? "Derdest", "C3 YAPILACAK", "", "Özer Ltd.", "Kocabaş", "İstanbul 23. İş Mahkemesi", "2025/385", "AD"]],
    icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [],
    durusmalar: [DURUSMA, ...(k.durusmalar ?? [])],
    sureler: [SURE, ...(k.sureler ?? [])],
  } as OfisIzgara;
  const t = sahteOturum({ kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  acilanlar.length = 0;
  // the filled button lives in the Özet card now: every test starts on Özet (an earlier test may have left #…&s=hazirlik)
  history.replaceState(null, "", "#dosyalar?k=D-0001");
  render(
    <OturumSaglayici oturum={t.oturum}>
      <YeniBaglam.Provider value={{ ac: (kalem, baglam) => { acilanlar.push([kalem, baglam]); } }}>
        <DosyaSayfa no="D-0001" okuma={okuma} simdi={AN} />
      </YeniBaglam.Provider>
    </OturumSaglayici>,
  );
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}
const ana = () => document.querySelector<HTMLElement>(".dyh-ana");

describe("17-U-03: the file header's one filled button", () => {
  it("a file with nothing pressing shows only the Ekle menu (tinted, the last of the header row, never called Yeni)", async () => {
    await sayfa();
    expect(screen.queryByRole("button", { name: "+ Ekle" })).toBeNull();
    const yeni = screen.getByRole("button", { name: "Ekle" });
    expect(screen.queryByRole("button", { name: /Yeni/ })).toBeNull();
    expect(document.querySelector(".dyh-araclar > :last-child .dyh-ek, .dyh-araclar > .dyh-ek:last-child")).toBe(yeni);
    expect(document.querySelectorAll(".dyh .btn.tint.dyh-ana, .dyh .btn.tint.dyh-ek")).toHaveLength(1);
    fireEvent.click(yeni);
    expect(within(screen.getByRole("menu")).getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Duruşma", "Süre", "Görev", "Toplantı", "Not", "Tahsilat", "Masraf", "Belge"]);
  });

  it("rule 1: a hearing awaiting its result: the button is 'Duruşma sonucu gir' and opens that result window", async () => {
    await sayfa({ durusmalar: [["E-0001", "D-0001", "23.11.2026", "00:30", "İstanbul 23. İş Mahkemesi", "2025/385"]] });
    expect(ana()?.textContent).toBe("Duruşma sonucu gir");
    expect(document.querySelectorAll(".dyh .btn.tint.dyh-ana, .dyh .btn.tint.dyh-ek")).toHaveLength(2); // the primary and its small menu, one filled group
    fireEvent.click(screen.getByRole("button", { name: "Duruşma sonucu gir" }));
    expect(await screen.findByRole("dialog", { name: "Duruşma sonucu" })).toBeTruthy();
  });

  it("rule 2: an open deadline within seven days: 'Cevap dilekçesi aç' opens the new-paper window on that kind for this file", async () => {
    await sayfa({ sureler: [["S-0001", "D-0001", "Cevap süresi", "27.11.2026", "27.11.2026", "Onaylandı"]] });
    expect(ana()?.textContent).toBe("Cevap dilekçesi aç");
    fireEvent.click(screen.getByRole("button", { name: "Cevap dilekçesi aç" }));
    expect(acilanlar).toEqual([["Belge", { dosya: "D-0001", belgeTuru: "Cevap dilekçesi" }]]);
  });

  it("rule 3: a hearing within three days: 'Duruşma hazırlığı' opens the Hazırlık tab", async () => {
    await sayfa({ durusmalar: [["E-0002", "D-0001", "25.11.2026", "10:00", "İstanbul 23. İş Mahkemesi", "2025/385"]] });
    expect(ana()?.textContent).toBe("Duruşma hazırlığı");
    fireEvent.click(screen.getByRole("button", { name: "Duruşma hazırlığı" }));
    expect(screen.getByRole("tab", { name: "Hazırlık" }).getAttribute("aria-selected")).toBe("true");
  });

  it("rule 4: a decided file: 'Devam dosyası aç' asks which way it goes on, then opens the new file's form with that path", async () => {
    await sayfa({ durum: "Karara çıktı" });
    expect(ana()?.textContent).toBe("Devam dosyası aç");
    fireEvent.click(ana() as HTMLElement);
    const m = screen.getByRole("menu", { name: "Devam dosyası aç" });
    expect(within(m).getAllByRole("menuitem").map((x) => x.textContent)).toEqual(["İlamlı icra takibi", "İstinaf / temyiz takibi"]);
    fireEvent.click(within(m).getByRole("menuitem", { name: "İstinaf / temyiz takibi" }));
    expect(acilanlar[0]?.[0]).toBe("Dosya");
    expect((acilanlar[0]?.[1] as { on: { tur: string } }).on.tur).toBe("dava");
  });

  it("2.21: the smart action and the add menu are in the header, so the İş tab (and every other tab) reaches them in the same clicks", async () => {
    await sayfa({ sureler: [["S-0001", "D-0001", "Cevap süresi", "27.11.2026", "27.11.2026", "Onaylandı"]] });
    for (const sekme of ["İş", "Belgeler", "Mali", "Geçmiş", "Bilgiler"]) {
      fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${sekme}`) }));
      expect(ana()?.textContent).toBe("Cevap dilekçesi aç");
    }
    fireEvent.click(screen.getByRole("tab", { name: /^İş/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cevap dilekçesi aç" }));
    expect(acilanlar[0]).toEqual(["Belge", { dosya: "D-0001", belgeTuru: "Cevap dilekçesi" }]);
    fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
    expect(within(screen.getByRole("menu")).getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Duruşma", "Süre", "Görev", "Toplantı", "Not", "Tahsilat", "Masraf", "Belge"]);
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Görev" }));
    expect(acilanlar[1]).toEqual(["Görev", { dosya: "D-0001" }]);
  });
});
