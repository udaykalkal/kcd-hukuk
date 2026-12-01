// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MaliGirdi, MasrafGirdi, TahsilatGirdi } from "../../../alan/mali/tip";
import { maliOzetleri } from "./MuvekkilMaliVeri";
import { Serit } from "./MuvekkilSerit";
import type { MuvekkilOzeti } from "./MuvekkilVeri";

const BUGUN = "2026-11-23";
const DOSYA = (n: string) => ({ tur: "dava" as const, satir: { kayit: n }, kapali: false, grup: "suren" as const });
const OZET: MuvekkilOzeti = { dosyalar: [DOSYA("D-1"), DOSYA("D-2"), DOSYA("D-3")], surenDosya: 2, kanunYolunda: 1, kapanan: 0, gorevler: [], acikGorev: 3, notlar: [], takvim: [], yaklasanDurusma: 0, acikSure: 1 };
const T = (no: string, tarih: string, net: number): TahsilatGirdi => ({ kayitNo: no, tarih, ay: "", muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo: "", net, brut: net, kdv: 0, stopaj: 0, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "", });
const X = (no: string, ek: Partial<MasrafGirdi>): MasrafGirdi => ({ kayitNo: no, tarih: "2026-03-03", muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo: "", nevi: "Harç", aciklama: "", gelir: null, gider: null, durum: "Geçerli", tahsil: "", sorumlu: "", ...ek });
const girdi = (masraflar: MasrafGirdi[], tahsilatlar: TahsilatGirdi[] = []): MaliGirdi => ({ tahsilatlar, anlasmalar: [], taksitler: [], masraflar, muvekkiller: [{ no: "M-0001", ad: "Kurgu Ltd", buro: [], sorumlu: "" }], dosyalar: [] });

afterEach(cleanup);
const kartlar = () => within(screen.getByRole("group", { name: "Özet" })).getAllByRole("button");
const ad = (k: HTMLElement) => k.querySelector(".muv-kart-ad")?.textContent;

describe("Müvekkil › the strip", () => {
  it("draws only the cards that have a value: three without the money, four without the masraf ledger, five with both", () => {
    render(<Serit ozet={OZET} mali={null} masraf={false} onSec={() => undefined} />);
    expect(kartlar().map(ad)).toEqual(["Süren dosya", "Yaklaşan duruşma", "Açık iş"]);
    cleanup();
    const o = maliOzetleri(girdi([]), "M-0001", BUGUN);
    render(<Serit ozet={OZET} mali={o} masraf={false} onSec={() => undefined} />);
    expect(kartlar().map(ad)).toEqual(["Süren dosya", "Yaklaşan duruşma", "Açık iş", "Tahsilat bu yıl"]);
    cleanup();
    render(<Serit ozet={OZET} mali={o} masraf onSec={() => undefined} />);
    expect(kartlar().map(ad)).toEqual(["Süren dosya", "Yaklaşan duruşma", "Açık iş", "Tahsilat bu yıl", "Masraf bakiyesi"]);
  });

  it("names what the dosya count leaves out, and what the other cards count", () => {
    render(<Serit ozet={OZET} mali={null} masraf={false} onSec={() => undefined} />);
    expect(kartlar().map((k) => k.querySelector(".muv-kart-alt")?.textContent?.trim())).toEqual(["toplam 3 dosya · 1 kanun yolunda", "Yaklaşan yok", "1 süre · 3 görev"]);
  });

  it("a card with a zero value still reads 0,00 TL; the year's tahsilat is this year's only", () => {
    const o = maliOzetleri(girdi([X("X-0001", { gelir: 1000 })], [T("T-0001", "2025-05-05", 70000)]), "M-0001", BUGUN);
    render(<Serit ozet={OZET} mali={o} masraf onSec={() => undefined} />);
    const yil = kartlar().find((k) => ad(k) === "Tahsilat bu yıl") as HTMLElement;
    expect(yil.querySelector(".muv-kart-sayi")?.textContent).toBe("0,00TL");
    expect(yil.querySelector(".muv-kart-alt")?.textContent).toContain("toplam 700,00 TL");
  });

  it("two currencies: the lira is the large figure, the other goes to the small line", () => {
    const usd: TahsilatGirdi = { ...T("T-0002", "2026-03-03", 100000), paraBirimi: "USD", doviz: 100000 };
    const o = maliOzetleri(girdi([X("X-0001", { gelir: 1000 })], [T("T-0001", "2026-01-05", 1700000), usd]), "M-0001", BUGUN);
    render(<Serit ozet={OZET} mali={o} masraf onSec={() => undefined} />);
    const yil = kartlar().find((k) => ad(k) === "Tahsilat bu yıl") as HTMLElement;
    expect(yil.querySelector(".muv-kart-sayi")?.textContent).toBe("17.000,00TL");
    expect(yil.querySelector(".muv-kart-alt")?.textContent).toBe("ayrıca 1.000,00 USD");
  });

  it("a balance owed says \"müvekkil borçlu\" in words and takes the Kiremit; a positive balance stays in ink", () => {
    const borclu = maliOzetleri(girdi([X("X-0001", { gider: 124000 })]), "M-0001", BUGUN);
    render(<Serit ozet={OZET} mali={borclu} masraf onSec={() => undefined} />);
    const kart = kartlar().find((k) => ad(k) === "Masraf bakiyesi") as HTMLElement;
    expect(kart.querySelector(".muv-kart-alt")?.textContent).toBe("müvekkil borçlu");
    expect(kart.className).toContain("muv-kart-bad");
    expect(kart.querySelector(".muv-kart-sayi")?.textContent).toContain("1.240,00");
    cleanup();
    const alacakli = maliOzetleri(girdi([X("X-0001", { gelir: 124000 })]), "M-0001", BUGUN);
    render(<Serit ozet={OZET} mali={alacakli} masraf onSec={() => undefined} />);
    const iyi = kartlar().find((k) => ad(k) === "Masraf bakiyesi") as HTMLElement;
    expect(iyi.className).not.toContain("muv-kart-bad");
    expect(iyi.querySelector(".muv-kart-alt")?.textContent).toBe("avans fazlası");
  });

  it("every card is a button that opens its tab", () => {
    const aç = vi.fn();
    render(<Serit ozet={OZET} mali={maliOzetleri(girdi([]), "M-0001", BUGUN)} masraf onSec={aç} />);
    for (const k of kartlar()) fireEvent.click(k);
    expect(aç.mock.calls.map((c) => c[0])).toEqual(["dosyalar", "takvim", "is", "mali", "mali"]);
  });
});

describe("19-UA-08 the count of the dosyalar is said one way", () => {
  it("the card counts the running ones and names the total, which is the number on the Dosyalar tab", () => {
    render(<Serit ozet={OZET} mali={null} masraf={false} onSec={() => undefined} />);
    expect(screen.getByRole("button", { name: /Süren dosya/ }).textContent).toContain("toplam 3 dosya");
    expect(OZET.dosyalar.length).toBe(3);
  });
});
