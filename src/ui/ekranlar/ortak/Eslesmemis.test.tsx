// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { Eslesmemis, useOtomatikSayisi } from "./Eslesmemis";
import { useEslesmemisTurSayisi } from "./EslesmemisDugmesi";
import { calismaSifirla } from "./eslesmemisCalisma";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#mali";
});
afterEach(() => {
  cleanup();
  calismaSifirla();
  localStorage.clear();
});

const GELIR = SAHTE_DOSYA.gelir ?? "";
/** Tahsilat rows typed with a name and no müvekkil number: [name, net]. */
const SATIRLAR: readonly (readonly [string, string])[] = [
  ["Kurgu Holding", "1.000,00"],
  ["Kurgu Holding", "500,00"],
  ["Kurgu Holding", "250,00"],
  ["Modavizyon", "100,00"],
  ["Modavizyon", "200,00"],
  ["Modavizyon", "300,00"],
  ["Modavizyon", "400,00"],
  ["Aksoy", "700,00"],
  ["Aksoy", "300,00"],
];

async function hazir(hazirlik?: (t: SahteOturum) => void): Promise<SahteOturum> {
  const t = sahteOturum();
  hazirlik?.(t);
  SATIRLAR.forEach(([ad, net], i) => {
    const s = i + 2;
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 1, `T-${String(i + 1).padStart(4, "0")}`);
    // rows are dated on or after the clean start (an undated row counts as old and is not nagged about)
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 2, "01.12.2026");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 4, ad);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 8, net);
    if (ad === "Modavizyon") t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 6, "dosyası yok");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 19, "Tahsil edildi");
  });
  // a third müvekkil whose name holds the typed "Aksoy": the program suggests it and ties nothing
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 3, 1, "M-0002");
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 3, 2, "Mimar Aksoy Mimarlık Ltd");
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 3, 3, "Aktif");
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
/** Gelir tab, then the Eşleşmemiş button with its count: the pop-up holds the list of that tab. */
const eslesmemisAc = async (sekme: "Gelir" | "Masraf" = "Gelir") => {
  fireEvent.click(await screen.findByRole("tab", { name: sekme }));
  fireEvent.click(await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ }));
  await screen.findByRole("dialog", { name: sekme === "Gelir" ? "Eşleşmemiş gelir" : "Eşleşmemiş masraf" });
};
const satirlar = (t: SahteOturum) => t.sheets.hucreler(GELIR, "KCD Tahsilatlar");
const grup = (ad: string) => screen.getByText(ad, { selector: "strong" }).closest("li") as HTMLElement;

describe("Mali › Eşleşmemiş", () => {
  it("shows names in their display form: group title, window subtitle, müvekkil options and the dosya options", async () => {
    const t = await hazir((x) => {
      x.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 11, 1, "T-0010");
      x.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 11, 2, "01.12.2026");
      x.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 11, 4, "ZEYBEK LİMİTED ŞİRKETİ");
      x.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 11, 8, "10,00");
      x.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 11, 19, "Tahsil edildi");
    });
    t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 4, 1, "M-0003");
    t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 4, 2, "ÖRNEK İNŞAAT LİMİTED ŞİRKETİ");
    t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 4, 3, "Aktif");
    await t.oturum.baglan();
    ac(t);
    await eslesmemisAc();
    const gorunen = gorunenTaraf("ZEYBEK LİMİTED ŞİRKETİ");
    expect(gorunen).not.toBe("ZEYBEK LİMİTED ŞİRKETİ");
    const g = grup(gorunen);
    expect(screen.queryByText("ZEYBEK LİMİTED ŞİRKETİ")).toBeNull();
    fireEvent.click(within(g).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    expect(p.textContent).toContain(gorunen);
    expect(p.textContent).not.toContain("ZEYBEK LİMİTED");
    const secenekler = Array.from(p.querySelectorAll("#eb-muv option")).map((o) => o.textContent ?? "");
    expect(secenekler).toContain(`${gorunenTaraf("ÖRNEK İNŞAAT LİMİTED ŞİRKETİ")} · M-0003`);
    expect(secenekler.some((x) => x.includes("ÖRNEK İNŞAAT"))).toBe(false);
  });

  it("lists the rows by typed name with the count badge and the totals", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const dugme = await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ });
    // the nine typed tahsilat rows; the made-up office's nameless masraf row belongs to the Masraf tab
    expect(dugme.textContent).toContain("9");
    expect(dugme.getAttribute("title")).toMatch(/^9 tahsilat · .*TL \(tüm yıllar\) — müvekkile bağlanmayı bekliyor$/);
    fireEvent.click(dugme);
    expect((await screen.findByText("eşleşmemiş kayıt")).parentElement?.textContent).toContain("9");
    expect(grup("Modavizyon").textContent).toContain("4 tahsilat");
    expect(grup("Modavizyon").textContent).toContain("1.000,00 TL");
    expect(grup("Kurgu Holding").textContent).toContain("1.750,00 TL");
  });

  it("clean start: the badge counts only rows dated on or after the start date; the older ones wait behind 'Eski kayıtlar' and stay in the list", async () => {
    const baslangicYaz = (x: SahteOturum, v: string) => {
      const a = x.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
      x.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", a.findIndex((r) => r[0] === "temizBaslangic") + 1, 2, v);
    };
    // two of the nine rows are older than the start date
    const t = await hazir((x) => baslangicYaz(x, '"2026-11-26"'));
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 2, 2, "25.11.2026");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", 3, 2, "01.03.2025");
    await t.oturum.baglan();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const dugme = await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ });
    expect(dugme.textContent).toContain("7");
    expect(dugme.getAttribute("title")).toMatch(/^9 tahsilat/);
    cleanup();
    // every row older: no warning button, one quiet "Eski kayıtlar" button that opens the same list
    const t2 = await hazir((x) => baslangicYaz(x, '"2027-01-01"'));
    ac(t2);
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const eski = await screen.findByRole("button", { name: "Eski kayıtlar · 9" });
    expect(screen.queryByRole("button", { name: /^Eşleşmemiş \d+/ })).toBeNull();
    fireEvent.click(eski);
    expect(await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeTruthy();
    expect(grup("Modavizyon").textContent).toContain("4 tahsilat");
  });

  it("the button is on the tab of its kind: Masraf opens only masraf rows, and the Gelir list is not in it", async () => {
    // the made-up office's nameless masraf row gets a date after the clean start, so it is nagged about like a new one
    const t = await hazir((x) => x.sheets.elleYaz(SAHTE_DOSYA.masraf ?? "", "MASRAF DEFTERİ", 2, 2, "01.12.2026"));
    ac(t);
    await eslesmemisAc("Masraf");
    expect(screen.queryByText("Modavizyon", { selector: "strong" })).toBeNull();
    expect((screen.getByText("eşleşmemiş kayıt").parentElement?.textContent ?? "")).toContain("1");
    expect(screen.getByRole("button", { name: /Masraf \(1\)/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tahsilat \(/ })).toBeNull();
  });

  it("with nothing waiting nothing is drawn: no button and no sentence", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    await screen.findByRole("tab", { name: "Gelir", selected: true });
    expect(screen.queryByText(/bir müvekkile bağlı/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Eşleşmemiş \d+/ })).toBeNull();
  });

  it("a tie inside the pop-up lowers the badge without closing it; the pop-up lives in the address and Close removes it", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    expect(location.hash).toContain("p=eslesmemis");
    fireEvent.click(within(grup("Kurgu Holding")).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4]).toBe("M-0001"));
    expect(screen.getByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Eşleşmemiş \d+/ }).textContent).toContain("6"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Eşleşmemiş gelir" })).getByRole("button", { name: "Pencereyi kapat" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeNull());
    await waitFor(() => expect(location.hash).not.toContain("p=eslesmemis"));
  });

  it("the Dosyalar list has its own button for dosyas with no müvekkil", async () => {
    const t = await hazir((x) => { x.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 2, "Yazılı Bilinmeyen Ltd"); x.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 3, ""); x.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 10, "01.12.2026"); });
    location.hash = "#dosyalar";
    ac(t);
    // the button sits in the Filtre sheet of the list
    fireEvent.click(await screen.findByRole("button", { name: /^Filtre/ }));
    const dugme = await screen.findByRole("button", { name: /^Müvekkilsiz dosya \d+$/ });
    fireEvent.click(dugme);
    expect(await screen.findByRole("dialog", { name: "Müvekkilsiz dosya" })).toBeTruthy();
  });

  it("ties a group of three to a müvekkil and a dosya, writes the three rows and the group leaves; Geri al brings it back", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Kurgu Holding")).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    expect(p.textContent).toContain("3 tahsilat");
    // the same structure as the "Yeni müvekkil" window: a padded body and a footer that holds the buttons
    expect(p.querySelector(".pencere-g .pencere-form")).not.toBeNull();
    expect(p.querySelector("footer.pencere-a")?.textContent).toBe("VazgeçBağla");
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    const dosya = within(p).getByLabelText("Dosya") as HTMLSelectElement;
    expect((dosya.options[0] as HTMLOptionElement).text).toBe("Dosya seçmeden");
    fireEvent.change(dosya, { target: { value: "D-0001" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4]).toBe("M-0001"));
    expect([1, 2, 3].map((i) => satirlar(t)[i]?.[4])).toEqual(["M-0001", "M-0001", "M-0001"]);
    expect(satirlar(t)[1]?.[5]).toBe("D-0001");
    expect(await screen.findByText(/3 tahsilat → M-0001 · D-0001/)).toBeTruthy();
    expect(satirlar(t)[1]?.[3]).toBe("Kurgu Holding");
    expect(satirlar(t)[4]?.[4] ?? "").toBe("");
    await waitFor(() => expect(screen.queryByText("Kurgu Holding", { selector: "strong" })).toBeNull());
    fireEvent.click(await screen.findByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4] ?? "").toBe(""));
    expect(await screen.findByText("Kurgu Holding", { selector: "strong" })).toBeTruthy();
  });

  it("ties without a dosya when none is chosen", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Kurgu Holding")).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4]).toBe("M-0001"));
    expect(satirlar(t)[1]?.[5] ?? "").toBe("");
  });

  it("creates a new müvekkil from the group's name and ties its four rows in the same go", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Modavizyon")).getByRole("button", { name: "Yeni müvekkil" }));
    const p = await screen.findByRole("dialog", { name: /Yeni müvekkil oluştur/ });
    expect((within(p).getByLabelText("Ad / unvan") as HTMLInputElement).value).toBe("Modavizyon");
    fireEvent.click(within(p).getByRole("button", { name: "Müvekkili kaydet" }));
    await waitFor(() => expect(satirlar(t)[4]?.[4]).toMatch(/^M-/));
    const no = satirlar(t)[4]?.[4];
    expect([4, 5, 6, 7].map((i) => satirlar(t)[i]?.[4])).toEqual([no, no, no, no]);
    await waitFor(() => expect(screen.queryByText("Modavizyon", { selector: "strong" })).toBeNull());
  });

  it("accepting a suggestion opens the same window pre-filled and writes nothing until Bağla is pressed", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    expect(grup("Aksoy").textContent).toContain("Aksoy Mimarlık Ltd");
    fireEvent.click(within(grup("Aksoy")).getByRole("button", { name: "Öneriyi kabul et" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    expect(p.textContent).toContain("2 tahsilat · 1.000,00 TL → Mimar Aksoy Mimarlık Ltd. (M-0002)");
    expect(p.textContent).toContain("adın bir bölümü");
    expect((within(p).getByLabelText("Müvekkil") as HTMLSelectElement).value).toBe("M-0002");
    expect((within(p).getByLabelText("Dosya") as HTMLSelectElement).value).toBe("");
    expect(satirlar(t)[8]?.[4] ?? "").toBe("");
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(satirlar(t)[8]?.[4]).toBe("M-0002"));
    expect(satirlar(t)[9]?.[4]).toBe("M-0002");
    await waitFor(() => expect(screen.queryByText("Aksoy", { selector: "strong" })).toBeNull());
  });

  it("one row of a group can be tied alone from the opened rows", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Aksoy")).getByRole("button", { name: "Kayıtları göster" }));
    fireEvent.click(within(grup("Aksoy")).getAllByRole("button", { name: "Bağla" })[0] as HTMLElement);
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    expect(p.textContent).toContain("1 tahsilat");
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0002" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(satirlar(t)[8]?.[4]).toBe("M-0002"));
    expect(satirlar(t)[9]?.[4] ?? "").toBe("");
  });

  it("shows three cards, one search box, the kind chips with counts and a sort", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    expect(screen.getByText("eşleşmemiş kayıt").parentElement?.textContent).toContain("9");
    expect(screen.getByText("ad").parentElement?.textContent).toMatch(/\d/);
    expect(within(screen.getByRole("dialog", { name: "Eşleşmemiş gelir" })).getAllByText("Tutarlar bu ekranda kalır, modele gitmez.")).toHaveLength(1);
    // the dated rows also fill the Gelir table behind the pop-up, which has its own search box: the pop-up holds exactly one
    expect(within(screen.getByRole("dialog", { name: "Eşleşmemiş gelir" })).getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Tahsilat \(9\)/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Masraf \(/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Sırala"), { target: { value: "ad" } });
    const adlar = screen.getAllByRole("listitem").map((l) => l.querySelector("strong")?.textContent).filter(Boolean);
    expect(adlar).toEqual([...adlar].sort((a, b) => (a ?? "").localeCompare(b ?? "", "tr")));
  });

  it("the old links open the Gelir tab with the pop-up open, the name from the Müvekkil page filling the search", async () => {
    const t = await hazir();
    location.hash = "#mali?e=Modavizyon";
    ac(t);
    expect(await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeTruthy();
    expect(await screen.findByText("Modavizyon", { selector: "strong" })).toBeTruthy();
    expect(screen.queryByText("Aksoy", { selector: "strong" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Gelir" }).getAttribute("aria-selected")).toBe("true");
  });

  it("#mali?s=eslesmemis does the same without a name", async () => {
    const t = await hazir();
    location.hash = "#mali?s=eslesmemis";
    ac(t);
    expect(await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeTruthy();
    expect(await screen.findByText("Aksoy", { selector: "strong" })).toBeTruthy();
  });

  it("a group of 45 rows goes in parts with the status line, and the run's undo is offered", async () => {
    const t = sahteOturum({ hizliBekle: true });
    for (let i = 0; i < 45; i++) {
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 1, `T-${String(i + 1).padStart(4, "0")}`);
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 2, "01.12.2026");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 4, "Toplu Ad");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 8, "10,00");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 19, "Tahsil edildi");
    }
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Toplu Ad")).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    expect(p.textContent).toContain("45 tahsilat");
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    expect(await screen.findByRole("button", { name: "Son bağlamayı geri al" }, { timeout: 20000 })).toBeTruthy();
    expect(screen.getByText(/Kaydedildi: 45 tahsilat bağlandı/)).toBeTruthy();
    expect(satirlar(t).slice(1, 46).filter((r) => r[4] === "M-0001")).toHaveLength(45);
    // the undo of all parts, in reverse, is tested in servis/eslesmemisKos.test.ts (it waits for the request budget on the clock)
  }, 40000);

  it("closing the pop-up in the middle of a long tie does not stop it: the badge keeps counting down, the tab warns before closing, the window shows the run again", async () => {
    const t = sahteOturum({ hizliBekle: true });
    for (let i = 0; i < 45; i++) {
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 1, `T-${String(i + 1).padStart(4, "0")}`);
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 2, "01.12.2026");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 4, "Toplu Ad");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 8, "10,00");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 19, "Tahsil edildi");
    }
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    await eslesmemisAc();
    // the first write waits at a gate, so the run is surely still going when the window is closed
    let ac1: () => void = () => undefined;
    const kapi = new Promise<void>((coz) => (ac1 = coz));
    const asil = t.sheets.yazCok.bind(t.sheets);
    t.sheets.yazCok = (async (...a: Parameters<typeof asil>) => {
      await kapi;
      return asil(...a);
    }) as typeof t.sheets.yazCok;
    fireEvent.click(within(grup("Toplu Ad")).getByRole("button", { name: "Müvekkile bağla" }));
    const p = await screen.findByRole("dialog", { name: /Müvekkile bağla/ });
    fireEvent.change(within(p).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.click(within(p).getByRole("button", { name: "Bağla" }));
    await screen.findByText(/Bağlanıyor · \d+ \/ 45/);
    // close the list window while the parts are still going
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Eşleşmemiş gelir" })).toBeNull());
    const olay = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(olay);
    expect(olay.defaultPrevented).toBe(true);
    expect(screen.getByText(/Bağlanıyor · \d+ \/ 45/)).toBeTruthy();
    ac1();
    // the run goes on to the end without the window
    await waitFor(() => expect(satirlar(t).slice(1, 46).filter((r) => r[4] === "M-0001")).toHaveLength(45), { timeout: 20000 });
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Eşleşmemiş \d+/ })).toBeNull(), { timeout: 20000 });
    const son = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(son);
    expect(son.defaultPrevented).toBe(false);
  }, 60000);

  it("shows what the sheet says under each opened row, under the group name, and the search finds it", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    // in words first ("Tahsilatlar, 93. kayıt"), no link out of the program; the cell words are in a fold
    expect(grup("Modavizyon").textContent).toMatch(/Tahsilatlar, \d+\. kayıt/);
    expect(within(grup("Modavizyon")).queryByRole("link")).toBeNull();
    expect(grup("Modavizyon").textContent).toContain("Kayıtta yazanMüvekkil: Modavizyon · Dosya: dosyası yok");
    expect(grup("Modavizyon").querySelector("details")).not.toBeNull();
    fireEvent.click(within(grup("Modavizyon")).getByRole("button", { name: "Kayıtları göster" }));
    expect(within(grup("Modavizyon")).getAllByText(/Müvekkil: .*Kaynak: KCD Tahsilatlar satır \d+/)).toHaveLength(4);
    fireEvent.change(within(screen.getByRole("dialog", { name: "Eşleşmemiş gelir" })).getByRole("searchbox"), { target: { value: "dosyası yok" } });
    expect(screen.queryByText("Aksoy", { selector: "strong" })).toBeNull();
    expect(screen.getByText("Modavizyon", { selector: "strong" })).toBeTruthy();
  });

  it("shows the rows of a group on request", async () => {
    const t = await hazir();
    ac(t);
    await eslesmemisAc();
    fireEvent.click(within(grup("Modavizyon")).getByRole("button", { name: "Kayıtları göster" }));
    expect(within(grup("Modavizyon")).getAllByRole("row")).toHaveLength(5);
  });

  it("a reader without rights sees the list but no action", async () => {
    const t = await hazir();
    render(<OturumSaglayici oturum={t.oturum}><Eslesmemis yazabilir={false} /></OturumSaglayici>);
    expect(await screen.findByText("Modavizyon", { selector: "strong" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Müvekkile bağla" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yeni müvekkil" })).toBeNull();
  });
});

describe("16-U-02 · a count that depends on a prop follows the prop (same store)", () => {
  it("useEslesmemisTurSayisi: the kind changes, the store does not, the number changes", async () => {
    const t = await hazir();
    const sarmal = ({ children }: { children: React.ReactNode }) => <OturumSaglayici oturum={t.oturum}>{children}</OturumSaglayici>;
    const { result, rerender } = renderHook(({ tur }: { tur: "tahsilat" | "masraf" }) => useEslesmemisTurSayisi(tur), { wrapper: sarmal, initialProps: { tur: "tahsilat" } });
    expect(result.current).toBeGreaterThan(0);
    rerender({ tur: "masraf" });
    expect(result.current).toBe(0);
    rerender({ tur: "tahsilat" });
    expect(result.current).toBeGreaterThan(0);
  });

  it("useOtomatikSayisi: with and without a kind give their own numbers from the same store", async () => {
    const t = await hazir();
    const sarmal = ({ children }: { children: React.ReactNode }) => <OturumSaglayici oturum={t.oturum}>{children}</OturumSaglayici>;
    const { result, rerender } = renderHook(({ tur }: { tur?: "tahsilat" | "masraf" }) => useOtomatikSayisi(tur), { wrapper: sarmal, initialProps: {} as { tur?: "tahsilat" | "masraf" } });
    const tumu = result.current;
    rerender({ tur: "masraf" });
    expect(result.current).toBe(0);
    rerender({});
    expect(result.current).toBe(tumu);
  });
});
