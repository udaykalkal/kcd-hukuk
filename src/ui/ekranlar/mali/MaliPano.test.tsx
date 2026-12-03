// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  history.replaceState(null, "", "#mali");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const GELIR = SAHTE_DOSYA.gelir ?? "";
const MASRAF = SAHTE_DOSYA.masraf ?? "";
/** [tarih, ay, müvekkil, no, net, durum]: a dated row, last year's, a month-only row with no müvekkil no, and a removed one. */
const TAHSILAT: readonly (readonly string[])[] = [
  ["10.03.2026", "", "Kurgu Ltd", "M-0001", "10.000,00", "Geçerli"],
  ["05.03.2025", "", "Kurgu Ltd", "M-0001", "2.000,00", "Geçerli"],
  ["", "Şubat 2026", "Haksan", "", "17.600,00", "Geçerli"],
  ["01.11.2026", "", "Kurgu Ltd", "M-0001", "500,00", "Silindi"],
];

async function hazir(haric: readonly string[] = [], masrafBagli = false): Promise<SahteOturum> {
  const t = sahteOturum({ haric });
  if (!haric.includes(GELIR)) TAHSILAT.forEach(([tarih, ay, ad, no, net, durum], i) => {
    const s = i + 2;
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 1, `T-000${i + 1}`);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 2, tarih ?? "");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 3, ay ?? "");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 4, ad ?? "");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 5, no ?? "");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 8, net ?? "");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 19, durum ?? "");
  });
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 2, "01.02.2026");
  if (masrafBagli) for (let r = 2; r <= 12; r++) t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", r, 3, "M-0001");
  // a masraf of the same client, next to the avans of the ledger's first row (which has no müvekkil)
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 3, 1, "X-0002-k7z");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 3, 2, "12.03.2026");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 3, 3, "M-0001");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 3, 6, "Harç");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 3, 9, "1.200,00");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const kart = async (ad: RegExp) => screen.findByRole("button", { name: ad });
const donem = (id: string) => fireEvent.change(screen.getByLabelText("Dönem"), { target: { value: id } });

describe("Mali › Özet", () => {
  it("shows the cards of the chosen period and changes with it (an AY-only row counts in its month, a removed row nowhere)", async () => {
    ac(await hazir());
    expect(await kart(/^Net · \d+ kayıt.*?27\.600,00 TL/)).toBeTruthy();
    donem("gecenYil");
    expect(await kart(/^Net · \d+ kayıt.*?2\.000,00 TL/)).toBeTruthy();
    donem("tumu");
    expect(await kart(/^Net · \d+ kayıt.*?29\.600,00 TL/)).toBeTruthy();
    donem("buAy");
    expect(await kart(/^Net · \d+ kayıt.*?—/)).toBeTruthy();
    expect(location.hash).toContain("d=buAy");
  });

  it("a card opens the rows behind it, searchable, with the total and a CSV button", async () => {
    ac(await hazir());
    fireEvent.click(await kart(/Net · \d+ kayıt/));
    const p = await screen.findByRole("dialog", { name: "Tahsilat (net)" });
    expect(within(p).getByText("Şubat 2026")).toBeTruthy();
    expect(within(p).getByText("10.03.2026")).toBeTruthy();
    expect(within(p).getByRole("button", { name: "CSV indir" })).toBeTruthy();
    expect(p.textContent).toContain("Toplam: 27.600,00 TL");
    fireEvent.change(within(p).getByLabelText("Tahsilat (net): ara"), { target: { value: "haksan" } });
    expect(within(p).queryByText("10.03.2026")).toBeNull();
    expect(within(p).getByText("Şubat 2026")).toBeTruthy();
    fireEvent.click(within(p).getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog", { name: "Tahsilat (net)" })).toBeNull();
  });

  it("the Özet jumps to the Eşleşmemiş pop-up of Gelir and of Masraf instead of listing them", async () => {
    ac(await hazir());
    // 2.21: the notices are lines of the "Dosyaya bağlanmamış kayıtlar" card, said once; no separate "Uyarılar" entry
    expect(screen.queryByRole("button", { name: /^Uyarılar/ })).toBeNull();
    const g = await screen.findByRole("link", { name: /^Gelirde \d+ eşleşmemiş · tüm yıllar$/ });
    expect(g.getAttribute("href")).toContain("s=gelir");
    expect(g.getAttribute("href")).toContain("p=eslesmemis");
    const m = await screen.findByRole("link", { name: /^Masrafta \d+ eşleşmemiş · tüm yıllar$/ });
    expect(m.getAttribute("href")).toContain("s=masraf");
    expect(screen.queryByRole("region", { name: "Eşleşmemiş kayıtlar" })).toBeNull();
  });

  it("the tabs are Özet, Gelir, Masraf, Anlaşmalar, Müvekkile göre; Gelir and Masraf each have their own cards and repeat none of the Özet", async () => {
    ac(await hazir());
    expect(screen.getAllByRole("tab").map((x) => x.textContent)).toEqual(["Özet", "Gelir", "Masraf", "Anlaşmalar", "Müvekkile göre"]);
    await kart(/Net · \d+ kayıt/);
    fireEvent.click(screen.getByRole("tab", { name: "Gelir" }));
    const g = await screen.findByRole("region", { name: "Gelir kartları" });
    expect(g.textContent).toContain("Tahsilat · bu yıl27.600,00 TL");
    expect(screen.queryByRole("button", { name: /Net · \d+ kayıt/ })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Masraf" }));
    expect(screen.queryByRole("button", { name: /^Gider · / })).toBeNull();
  });

  it("a Gelir card opens the rows behind it", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const g = await screen.findByRole("region", { name: "Gelir kartları" });
    fireEvent.click(within(g).getByRole("button", { name: /Tahsilat · bu yıl/ }));
    const p = await screen.findByRole("dialog", { name: "Tahsilat · bu yıl" });
    expect(p.textContent).toContain("Haksan");
  });

  it("the month chart (Gelir) exposes its numbers as a table, with last year beside", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const k = await screen.findByRole("region", { name: "Aylara göre tahsilat" });
    expect(within(k).getByRole("img", { name: /Aylara göre tahsilat\./ })).toBeTruthy();
    fireEvent.click(within(k).getByRole("button", { name: "Tablo olarak göster" }));
    const t = within(k).getByRole("table", { name: "Aylara göre tahsilat (tablo)" });
    expect(within(t).getByText("Şub")).toBeTruthy();
    expect(t.textContent).toContain("17.600,00 TL");
    expect(t.textContent).toContain("2025");
  });

  it("a bar of the chart (Gelir) opens its month's rows", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const k = await screen.findByRole("region", { name: "Aylara göre tahsilat" });
    fireEvent.click(within(k).getByRole("button", { name: /^Şub.*17\.600,00 TL/ }));
    const p = await screen.findByRole("dialog", { name: "Tahsilat · Şubat 2026" });
    expect(p.textContent).toContain("Haksan");
  });

  it("the ten who paid most are a table with their share; the unmatched rows are the last line and open Eşleşmemiş", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const k = await screen.findByRole("region", { name: "En çok ödeyen müvekkiller" });
    const t = within(k).getByRole("table", { name: "En çok ödeyen müvekkiller" });
    const kurgu = within(t).getByText("Kurgu Ltd.").closest("tr");
    expect(kurgu?.textContent).toContain("10.000,00 TL");
    expect(kurgu?.textContent).toContain("%");
    const es = within(t).getByRole("button", { name: "Müvekkile bağlanmamış" });
    expect(es.closest("tr")?.textContent).toContain("17.600,00 TL");
    fireEvent.click(es);
    expect(await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeTruthy();
    expect(location.hash).toContain("p=eslesmemis");
  });

  it("the Masraf tab counts masraf rows only: with none unmatched there is no button and no sentence, while Gelir still has its own", async () => {
    ac(await hazir([], true));
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    expect(await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Masraf" }));
    await screen.findByRole("region", { name: "Masraf kartları" });
    expect(screen.queryByRole("button", { name: /^Eşleşmemiş/ })).toBeNull();
    expect(screen.queryByText(/Bütün satırlar bir müvekkile bağlı/)).toBeNull();
  });

  it("an empty period says what to do instead of showing zeros", async () => {
    ac(await hazir());
    donem("aralik");
    fireEvent.change(screen.getByLabelText("Başlangıç günü"), { target: { value: "2020-01-01" } });
    fireEvent.change(screen.getByLabelText("Bitiş günü"), { target: { value: "2020-01-31" } });
    expect(await screen.findByRole("button", { name: /^Net · \d+ kayıt.*?—/ })).toBeTruthy();
    expect(location.hash).toContain("bas=2020-01-01");
  });

  it("a person the Gelir file is not shared with sees no amount", async () => {
    ac(await hazir([GELIR]));
    expect(await screen.findByText("Gelir tabloları okunamadı")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Net · \d+ kayıt/ })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Müvekkile göre" }));
    expect(await screen.findByText("Gelir tabloları okunamadı")).toBeTruthy();
    expect(document.body.textContent).not.toContain("27.600,00");
  });

  it("not connected: nothing is invented", () => {
    ac(sahteOturum());
    expect(screen.getByText("Önce büro kayıtlarına bağlanın.")).toBeTruthy();
  });
});

describe("Mali › Müvekkile göre", () => {
  async function tablo() {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Müvekkile göre" }));
    return await screen.findByRole("table", { name: "Müvekkile göre" });
  }
  const adlar = (t: HTMLElement) => within(t).getAllByRole("row").slice(1, -1).map((r) => r.textContent ?? "");

  it("lists the müvekkil, the Eşleşmemiş row last and a totals row that equals the Özet card", async () => {
    const t = await tablo();
    const s = adlar(t);
    expect(s[0]).toContain("Kurgu Ltd");
    expect(s[s.length - 1]).toContain("Eşleşmemiş");
    const son = within(t).getAllByRole("row").slice(-1)[0] as HTMLElement;
    expect(son.textContent).toContain("Toplam");
    expect(son.textContent).toContain("27.600,00 TL");
    expect(within(t).getByRole("link", { name: /Eşleşmemiş — eşleştir/ }).getAttribute("href")).toBe("#mali?s=eslesmemis");
    fireEvent.click(screen.getByRole("tab", { name: "Özet" }));
    expect(await kart(/^Net · \d+ kayıt.*?27\.600,00 TL/)).toBeTruthy();
  });

  it("a müvekkil's name links to its page on the Mali tab", async () => {
    const t = await tablo();
    expect(within(t).getByRole("link", { name: "Kurgu Ltd." }).getAttribute("href")).toBe("#dosyalar?m=M-0001&s=mali");
  });

  it("the Eşleşmemiş row is a real row: the 17.600,00 TL is on it", async () => {
    const t = await tablo();
    const es = adlar(t).find((x) => x.includes("Eşleşmemiş")) ?? "";
    expect(es).toContain("17.600,00 TL");
    expect(es).toContain("500,00 TL");
  });

  it("19-UB-12: it is the shared table: a row header per row, and pressing anywhere on a client's row opens the client", async () => {
    const t = await tablo();
    expect(t.classList.contains("ayar-tablo")).toBe(true);
    const satir = within(t).getAllByRole("row").slice(1).find((r) => (r.textContent ?? "").includes("Kurgu Ltd")) as HTMLElement;
    expect(within(satir).getAllByRole("rowheader")).toHaveLength(1);
    fireEvent.click(satir.querySelectorAll("td")[0] as HTMLElement);
    expect(location.hash).toContain("m=M-0001");
  });

  it("sorts from the list bar (the shared table has no header buttons) and keeps the order in the address", async () => {
    const t = await tablo();
    fireEvent.click(screen.getByRole("button", { name: /^Sırala/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Masraf" }));
    await waitFor(() => expect(location.hash).toContain("o=masraf"));
    fireEvent.click(screen.getByRole("button", { name: /^Sırala/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /^(Müvekkil|Ad|Dosya)/ }));
    await waitFor(() => expect(location.hash).toContain("y=a")); // a name sorts upward
    expect(within(t).getAllByRole("columnheader").map((h) => h.textContent)).toContain("Masraf");
  });

  it("filters by search and by chip: borçlu keeps the client who owes, alacaklı drops it", async () => {
    const t = await tablo();
    fireEvent.click(screen.getByRole("button", { name: "Alacaklı" }));
    expect(adlar(t).some((x) => x.includes("Kurgu Ltd"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Borçlu" }));
    expect(adlar(t).some((x) => x.includes("Kurgu Ltd"))).toBe(true);
    expect(location.hash).toContain("c=borclu");
    fireEvent.click(screen.getByRole("button", { name: "Tümü" }));
    fireEvent.change(screen.getByLabelText("Tabloda ara"), { target: { value: "zzz" } });
    expect(adlar(t).some((x) => x.includes("Kurgu Ltd"))).toBe(false);
    expect(screen.getByText(/Toplam dönemin tümünü sayar/)).toBeTruthy();
  });

  it("only the owed balance is in the danger tone, with 'borçlu' beside it; other amounts are ink; the zero cells read —", async () => {
    const t = await tablo();
    const satir = within(t).getByRole("link", { name: "Kurgu Ltd." }).closest("tr") as HTMLElement;
    expect(satir.querySelectorAll(".mali-eksi")).toHaveLength(1);
    expect(satir.querySelector(".mali-eksi")?.textContent).toBe("-1.200,00 TL borçlu");
    expect(satir.textContent).toContain("—");
  });

  it("on a phone the owed balance is the only coloured figure and says 'borçlu'", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
    try {
      const t = await hazir();
      ac(t);
      fireEvent.click(await screen.findByRole("tab", { name: "Müvekkile göre" }));
      const borclu = await screen.findByText("-1.200,00 TL borçlu");
      expect(borclu.className).toContain("t-kiremit");
      expect(Array.from(document.querySelectorAll(".kapsul.t-yaprak"))).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("the Dosyaya göre and Aya göre views are the same table with other rows; a month cell opens its rows", async () => {
    await tablo();
    // the view select lives in the Filtre sheet
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    fireEvent.change(screen.getByLabelText("Görünüm"), { target: { value: "dosya" } });
    expect(await screen.findByRole("table", { name: "Dosyaya göre" })).toBeTruthy();
    expect(screen.getByText("Dosyasız")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Görünüm"), { target: { value: "ay" } });
    const ay = await screen.findByRole("table", { name: "Aya göre" });
    expect(location.hash).toContain("g=ay");
    fireEvent.click(within(ay).getAllByRole("button", { name: /17\.600,00 TL/ })[0] as HTMLElement);
    const p = await screen.findByRole("dialog", { name: "Tahsilat · Şubat 2026" });
    expect(p.textContent).toContain("Haksan");
  });

  it("the address brings the same view back", async () => {
    history.replaceState(null, "", "#mali?s=muvekkil&d=tumu&g=ay");
    ac(await hazir());
    expect(await screen.findByRole("table", { name: "Aya göre" })).toBeTruthy();
    expect((screen.getByLabelText("Dönem") as HTMLSelectElement).value).toBe("tumu");
  });
});

describe("Müvekkil page › Mali tab", () => {
  it("shows the statement from the same queries and downloads it", async () => {
    history.replaceState(null, "", "#dosyalar?m=M-0001&s=mali");
    ac(await hazir());
    await screen.findByRole("region", { name: "Tahsilatlar" });
    // the statement opens on its tables: no card row of its own
    expect(screen.queryByRole("group", { name: "Ekstre özeti" })).toBeNull();
    const masraf = screen.getByRole("region", { name: "Masraflar" });
    expect(masraf.textContent).toContain("1.200,00");
    expect(masraf.textContent).toContain("müvekkil borçlu");
    expect(screen.getByRole("region", { name: "Tahsilatlar" }).textContent).toContain("10.000,00");
    expect(screen.getByRole("region", { name: "Tahsilatlar" }).textContent).not.toContain("17.600,00");
    expect(screen.getByRole("button", { name: "Ekstre indir" })).toBeTruthy();
  });
});

describe("Mali › 2.21: each fact once, in the tab it belongs to", () => {
  it("the Özet carries none of the old figure cards, Uyarılar or Sorumluya göre; Sorumluya göre is a closed line under Müvekkile göre", async () => {
    ac(await hazir());
    await kart(/Net · \d+ kayıt/);
    expect(screen.queryByText("Sorumluya göre")).toBeNull();
    expect(screen.queryByRole("region", { name: "Tahsilat" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Müvekkile göre" }));
    const ozet = await screen.findByText("Sorumluya göre", { selector: "summary" });
    expect(ozet.closest("details")?.hasAttribute("open")).toBe(false);
    expect(document.querySelector("table[aria-label='Sorumluya göre']")).toBeTruthy();
  });
});

describe("Mali › Özet: no card that repeats another or has no value (U26)", () => {
  it("shows one tahsilat figure while brüt, KDV, stopaj and e-SMM add nothing, and no empty Taksitler group", async () => {
    ac(await hazir());
    await kart(/Net · \d+ kayıt/);
    expect(screen.queryByRole("button", { name: /Brüt/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /KDV/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Stopaj/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /e-SMM kesilmemiş/ })).toBeNull();
    expect(screen.queryByText("Taksitler")).toBeNull();
  });
});

describe("Mali › Masraf: the ledger list follows the period like the figures above it (17-K-04 R7, question L3)", () => {
  const tarihler = () => within(screen.getByRole("table", { name: "Masraf defteri tablosu" })).getAllByRole("row").slice(1).map((r) => r.querySelector("th .iki-satir-alt, td .iki-satir-alt")?.textContent);

  it("with a period set the list keeps only the rows of that period; with the whole year both rows are there", async () => {
    const t = await hazir([], true);
    location.hash = "#mali?s=masraf&d=aralik&bas=2026-03-01&bit=2026-03-31";
    ac(t);
    await screen.findByRole("region", { name: "Masraf kartları" });
    await waitFor(() => expect(tarihler()).toEqual(["12.03.2026"]));
    cleanup();
    location.hash = "#mali?s=masraf";
    ac(t);
    await screen.findByRole("region", { name: "Masraf kartları" });
    await waitFor(() => expect(tarihler()).toEqual(expect.arrayContaining(["01.02.2026", "12.03.2026"])));
  });
});

describe("Mali › Özet: the year chart", () => {
  const ay = (ad: RegExp) => screen.findByRole("button", { name: ad });

  it("shows a month's line only while a month is pointed at (nothing until asked: no '— · —' line under a resting chart)", async () => {
    ac(await hazir());
    const mart = await ay(/^Mart 2026 · tahsilat/);
    const oku = document.querySelector(".mali-ay-oku");
    expect(oku?.textContent ?? "").toBe("");
    fireEvent.focus(mart);
    expect(document.querySelector(".mali-ay-oku")?.textContent).toContain("Mar");
    fireEvent.blur(mart);
    expect(document.querySelector(".mali-ay-oku")?.textContent ?? "").toBe("");
  });

  it("draws January to the current month, no later month, and a quiet chip with a month's entries after a click; the year figures stay", async () => {
    ac(await hazir());
    const grup = await screen.findByRole("group", { name: /Oca 26: tahsilat/ });
    const adlar = within(grup).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? "");
    expect(adlar).toHaveLength(11); // Ocak … Kasım (the page's today is 23.11.2026)
    expect(adlar[10]).toContain("Kasım 2026");
    const mart = await ay(/^Mart 2026 · tahsilat/);
    expect(screen.queryByRole("region", { name: "Mart 2026: kayıtlar" })).toBeNull();
    fireEvent.click(mart);
    expect(mart.getAttribute("aria-pressed")).toBe("true");
    const liste = await screen.findByRole("region", { name: "Mart 2026: kayıtlar" });
    expect(liste.textContent).toContain("10.03.2026");
    expect(liste.textContent).toContain("12.03.2026"); // the masraf of the month is in the same list
    expect(liste.textContent).toContain("Masraf");
    expect(liste.textContent).not.toContain("Şubat 2026");
    expect(await kart(/^Net · \d+ kayıt.*?27\.600,00 TL/)).toBeTruthy(); // the heading total stays for the year
    // the same bar again clears it
    fireEvent.click(mart);
    expect(screen.queryByRole("region", { name: "Mart 2026: kayıtlar" })).toBeNull();
  });

  it("the segmented control compares with last year (legend 2026 / 2025, the year-to-date line, no masraf bars) and has a Masraf segment", async () => {
    ac(await hazir());
    await screen.findByRole("group", { name: /Oca 26: tahsilat/ });
    expect(document.querySelectorAll(".mali-ay-m").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("radio", { name: "Geçen yılla karşılaştır" }));
    const fig = await screen.findByRole("figure");
    expect(fig.querySelector(".mali-ay-anahtar")?.textContent).toBe("20262025");
    expect(fig.querySelectorAll(".mali-ay-yan .mali-ay-m")).toHaveLength(0);
    expect(screen.getByText(/2026: .* · 2025 aynı dönem: /)).toBeTruthy();
    // March 2026 has 10.000 TL; March 2025 had 2.000 TL: both years and the change are in the month's name
    const mart = await screen.findByRole("button", { name: /^Mart 2026 · 2026: .*10\.000,00 TL · 2025: .*2\.000,00 TL · \+%400$/ });
    expect(fig.querySelectorAll(".mali-ay-o").length).toBeGreaterThan(1); // legend swatch + the months last year had something in
    fireEvent.click(mart); // still filters the list below
    expect(await screen.findByRole("region", { name: "Mart 2026: kayıtlar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Masraf" }));
    expect(fig.querySelectorAll(".mali-ay-yan .mali-ay-t")).toHaveLength(0);
    expect(fig.querySelectorAll(".mali-ay-yan .mali-ay-m").length).toBeGreaterThan(0);
  });

  it("the chip's ✕ and Esc clear the month; the arrow keys move between bars", async () => {
    ac(await hazir());
    const mart = await ay(/^Mart 2026 · tahsilat/);
    fireEvent.click(mart);
    fireEvent.click(await screen.findByRole("button", { name: "Mart 2026 süzgecini kaldır" }));
    expect(screen.queryByRole("region", { name: "Mart 2026: kayıtlar" })).toBeNull();
    fireEvent.click(mart);
    await screen.findByRole("region", { name: "Mart 2026: kayıtlar" });
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Mart 2026: kayıtlar" })).toBeNull());
    mart.focus();
    fireEvent.keyDown(mart, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("aria-label")).toContain("Nisan 2026");
  });
});

describe("Mali › Özet: the card of records not tied to a file folds", () => {
  it("the title row is the toggle (keyboard button), the state is kept on this device, the link lines live inside", async () => {
    ac(await hazir());
    const baslik = await screen.findByRole("button", { name: /Dosyaya bağlanmamış kayıtlar/ });
    expect(baslik.getAttribute("aria-expanded")).toBe("true");
    const kartYeri = baslik.closest("section") as HTMLElement;
    expect(kartYeri.className).not.toContain("mali-b-kapali");
    expect(within(kartYeri).getAllByRole("link").length).toBeGreaterThan(0);
    fireEvent.click(baslik);
    const kapali = await screen.findByRole("button", { name: /Dosyaya bağlanmamış kayıtlar/ }); // folded, it sits under the chart (full width)
    expect(kapali.getAttribute("aria-expanded")).toBe("false");
    expect((kapali.closest("section") as HTMLElement).className).toContain("mali-b-kapali");
    expect(localStorage.getItem("kcd2:mali:bagsiz-kapali")).toBe("1");
    fireEvent.click(kapali);
    expect(localStorage.getItem("kcd2:mali:bagsiz-kapali")).toBe("0");
  });
  it("folding and opening keep the same title button, with the keyboard focus on it (the card is not remounted)", async () => {
    ac(await hazir());
    const baslik = await screen.findByRole("button", { name: /Dosyaya bağlanmamış kayıtlar/ });
    baslik.focus();
    fireEvent.click(baslik);
    expect(baslik.isConnected).toBe(true);
    expect(baslik.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(baslik);
    fireEvent.click(baslik);
    expect(baslik.isConnected).toBe(true);
    expect(baslik.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(baslik);
  });
  it("starts folded when it was left folded", async () => {
    localStorage.setItem("kcd2:mali:bagsiz-kapali", "1");
    ac(await hazir());
    const baslik = await screen.findByRole("button", { name: /Dosyaya bağlanmamış kayıtlar/ });
    expect(baslik.getAttribute("aria-expanded")).toBe("false");
  });
});
