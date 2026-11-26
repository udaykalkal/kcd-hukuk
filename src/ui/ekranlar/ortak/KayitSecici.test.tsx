// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { adaylar, KayitSecici, type Secim } from "./KayitSecici";

afterEach(cleanup);

const DAVA = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "MAHKEME", "ESAS NO", "KARŞI TARAF", "DAVA KONUSU", "SORUMLU AVUKAT", "DURUŞMA TARİHİ"];
const OFIS: OfisIzgara = {
  davalar: [
    DAVA,
    ["D-0101", "Şükrü Çelik", "M-0010", "Derdest", "İstanbul 3. İş Mahkemesi", "2026/45", "Işık Yapı A.Ş.", "İşçilik alacağı", "Ayşe", "30.11.2026 10:30"],
    ["D-0102", "Şükrü Çelik", "M-0010", "Kapandı", "Ankara 2. Asliye Hukuk", "2024/9", "", "Tapu iptali", "Ayşe", ""],
    ["D-0103", "Mavi Gıda", "M-0011", "Derdest", "İzmir 1. Asliye Ticaret", "2026/77", "Kırmızı Ltd.", "Alacak", "Ayşe", ""],
  ],
  icra: [],
  sorusturma: [],
  arabuluculuk: [],
  muvekkiller: [
    ["KCD NO", "AD / UNVAN", "DURUM"],
    ["M-0010", "Şükrü Çelik", "Aktif"],
    ["M-0011", "Mavi Gıda", "Aktif"],
    ["M-0012", "Eski Müvekkil", "Pasif"],
  ],
  durusmalar: [],
};
const ikisi = { dosya: true, muvekkil: true };

describe("KayitSecici: what is offered", () => {
  it("finds a dosya by the client's name, the other side, the court, the esas, the number or the subject, Turkish letters folded", () => {
    expect(adaylar(OFIS, "sukru", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["D-0102", "D-0101", "M-0010"]);
    expect(adaylar(OFIS, "ışık", { dosya: true, muvekkil: false }, "2026-11-24").map((a) => a.no)).toEqual(["D-0101"]);
    expect(adaylar(OFIS, "izmir", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["D-0103"]);
    expect(adaylar(OFIS, "2026/77", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["D-0103"]);
    expect(adaylar(OFIS, "d-0102", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["D-0102"]);
    expect(adaylar(OFIS, "tapu", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["D-0102"]);
  });

  it("lists nothing until something is typed, ranks as the ⌘K search does, finds a passive client too and stops at five a group", () => {
    expect(adaylar(OFIS, "  ", ikisi, "2026-11-24")).toEqual([]);
    expect(adaylar(OFIS, "çelik", { dosya: true, muvekkil: false }, "2026-11-24").map((a) => a.no)).toEqual(["D-0102", "D-0101"]);
    expect(adaylar(OFIS, "eski", ikisi, "2026-11-24").map((a) => a.no)).toEqual(["M-0012"]);
    const cok: OfisIzgara = { ...OFIS, davalar: [DAVA, ...Array.from({ length: 12 }, (_, i) => [`D-${200 + i}`, "Toplu Müvekkil", "M-0020", "Derdest", "", "", "", "", "", ""])] };
    expect(adaylar(cok, "toplu", { dosya: true, muvekkil: false }, "2026-11-24")).toHaveLength(5);
  });

  it("offers dosyalar only, müvekkiller only or both, as the form asks", () => {
    expect(adaylar(OFIS, "mavi", { dosya: true, muvekkil: false }, "2026-11-24").map((a) => a.tur)).toEqual(["dosya"]);
    expect(adaylar(OFIS, "mavi", { dosya: false, muvekkil: true }, "2026-11-24").map((a) => a.tur)).toEqual(["muvekkil"]);
    expect(adaylar(OFIS, "mavi", ikisi, "2026-11-24").map((a) => a.tur)).toEqual(["dosya", "muvekkil"]);
  });

  it("writes two lines for each: the title, then court · esas · number (or number and open dosyalar for a client)", () => {
    const [d, m] = adaylar(OFIS, "mavi", ikisi, "2026-11-24");
    expect(d).toMatchObject({ baslik: "Mavi Gıda – Kırmızı Ltd. · Alacak", alt: "İzmir 1. Asliye Ticaret · 2026/77 E. · D-0103" });
    expect(m).toMatchObject({ baslik: "Mavi Gıda", alt: "M-0011 · 1 açık dosya" });
  });
});

function Kutu({ dosya = true, muvekkil = true, ilk = null }: { dosya?: boolean; muvekkil?: boolean; ilk?: Secim | null }) {
  const [s, setS] = useState<Secim | null>(ilk);
  return <KayitSecici dosya={dosya} muvekkil={muvekkil} deger={s} onSec={setS} bugun="2026-11-24" />;
}

/** The sheet as a person typed it: capitals in the cells of one dosya row. */
function buyukYaz(t: SahteOturum, no: string, alanlar: Record<string, string>): void {
  const dosya = SAHTE_DOSYA.dosya ?? "";
  const hucreler = t.sheets.hucreler(dosya, "DAVALAR");
  const baslik = hucreler[0] ?? [];
  const satir = hucreler.findIndex((r) => r[0] === no) + 1;
  for (const [ad, deger] of Object.entries(alanlar)) t.sheets.elleYaz(dosya, "DAVALAR", satir, baslik.indexOf(ad) + 1, deger);
}

async function ac(ui: React.ReactElement, duzen?: (t: SahteOturum) => void) {
  const t = sahteOturum();
  duzen?.(t);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  return render(<OturumSaglayici oturum={t.oturum}>{ui}</OturumSaglayici>);
}

describe("KayitSecici: the box", () => {
  it("is a combobox with a listbox of options; the arrow keys and Enter choose, and the card replaces the box", async () => {
    await ac(<Kutu />);
    const kutu = screen.getByRole("combobox", { name: "Neyle ilgili?" });
    expect(kutu.getAttribute("aria-expanded")).toBe("false");
    fireEvent.change(kutu, { target: { value: "kurgu" } });
    expect(kutu.getAttribute("aria-expanded")).toBe("true");
    const secenekler = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(secenekler.length).toBeGreaterThan(1);
    expect(secenekler[0]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(kutu, { key: "ArrowDown" });
    expect(within(screen.getByRole("listbox")).getAllByRole("option")[1]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(kutu, { key: "ArrowUp" });
    fireEvent.keyDown(kutu, { key: "Enter" });
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("button", { name: "Değiştir" })).toBeTruthy();
  });

  it("Escape closes only the list; a click on an option chooses it; Değiştir brings the box back", async () => {
    await ac(<Kutu />);
    const kutu = screen.getByRole("combobox");
    fireEvent.change(kutu, { target: { value: "D-0001" } });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(kutu, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(kutu, { target: { value: "D-0001 " } });
    fireEvent.click(within(screen.getByRole("listbox")).getAllByRole("option")[0] as HTMLElement);
    expect(screen.getByText("D-0001")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    expect(screen.getByRole("combobox")).toBeTruthy();
  });

  it("the card of a dosya shows the client, the status and the number; a number the sheets do not hold still shows", async () => {
    await ac(<Kutu ilk={{ tur: "dosya", no: "D-0001" }} />);
    const kart = screen.getByRole("region", { name: "Neyle ilgili?" });
    expect(within(kart).getByText("Kurgu Ltd.")).toBeTruthy();
    expect(within(kart).getByText("Derdest")).toBeTruthy();
    expect(within(kart).getByText("Sonraki duruşma")).toBeTruthy();
    cleanup();
    await ac(<Kutu ilk={{ tur: "dosya", no: "D-9999" }} />);
    expect(screen.getByText("D-9999", { selector: "p" })).toBeTruthy();
  });

  it("the card of a dosya shows the client, the court and the esas in display form, not as typed", async () => {
    await ac(<Kutu ilk={{ tur: "dosya", no: "D-0001" }} />, (t) => buyukYaz(t, "D-0001", { "MÜVEKKİL": "ASENA DOĞAN KALKAL", MAHKEME: "İSTANBUL 3. İŞ MAHKEMESİ", "ESAS NO": "2018/590 ESAS" }));
    const kart = screen.getByRole("region", { name: "Neyle ilgili?" });
    expect(within(kart).getByText("Asena Doğan Kalkal")).toBeTruthy();
    expect(within(kart).getByText("İstanbul 3. İş Mahkemesi · 2018/590 E.")).toBeTruthy();
  });

  it("the card of a müvekkil lists its open dosyalar and nothing about money", async () => {
    await ac(<Kutu ilk={{ tur: "muvekkil", no: "M-0001" }} />);
    const kart = screen.getByRole("region", { name: "Neyle ilgili?" });
    expect(within(kart).getByText("Açık dosyalar")).toBeTruthy();
    expect(within(kart).getByText("D-0001")).toBeTruthy();
    expect(within(kart).queryByText("D-0002")).toBeNull();
    expect(kart.textContent).not.toMatch(/TL|alacak/i);
  });
});
