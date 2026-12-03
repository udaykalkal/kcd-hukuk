// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { Kabuk } from "./Kabuk";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#dosyalar?k=D-0001";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

function ac(t: SahteOturum) {
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

const durumHucresi = (t: SahteOturum) => t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[1]?.[3];

async function kapat(neden: string) {
  fireEvent.click(await screen.findByRole("button", { name: "İşlemler" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Dosyayı kapat" }));
  const form = await screen.findByRole("dialog", { name: "Dosyayı kapat" });
  fireEvent.change(within(form).getByLabelText("Neden"), { target: { value: neden } });
  await act(async () => {
    fireEvent.click(within(form).getByRole("button", { name: "Dosyayı kapat" }));
  });
}

describe("a form reaches its cell", () => {
  it("Kapat writes the three cells, says so, and the page shows the new status", async () => {
    const t = await hazir();
    ac(t);
    await kapat("Sulh");
    const b = await screen.findByRole("status", { name: "Komut sonucu" });
    expect(b.textContent).toContain("Kaydedildi");
    expect(b.textContent).toContain("Dosya kapandı · D-0001 · Sulh");
    expect(durumHucresi(t)).toBe("Kapandı");
    const satir = t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR");
    expect(satir[1]?.slice(4, 6)).toEqual(["23.11.2026", "Sulh"]);
    await waitFor(() => expect(screen.getAllByText("Kapandı").length).toBeGreaterThan(0));
    expect(screen.queryByRole("dialog", { name: "Dosyayı kapat" })).toBeNull();
  });

  it("an empty reason is refused in plain words and the form stays open", async () => {
    const t = await hazir();
    ac(t);
    await kapat("  ");
    // 19-SON-05: the empty reason is told under the field in words; the command is not even asked
    expect((await within(screen.getByRole("dialog", { name: "Dosyayı kapat" })).findByRole("alert")).textContent).toBe("Neden yazın");
    expect(screen.getByRole("dialog", { name: "Dosyayı kapat" })).toBeTruthy();
    expect(durumHucresi(t)).toBe("Derdest");
  });

  it("the buttons stay shut until a person is chosen", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "İşlemler" }));
    expect((await screen.findByRole("menuitem", { name: "Dosyayı kapat" })).hasAttribute("disabled")).toBe(true);
  });
});

describe("undo", () => {
  it("Geri al puts the cells back and the page follows", async () => {
    const t = await hazir();
    ac(t);
    await kapat("Sulh");
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Geri al" }));
    });
    await waitFor(() => expect(screen.getByRole("status", { name: "Komut sonucu" }).textContent).toContain("Geri alındı"));
    expect(durumHucresi(t)).toBe("Derdest");
    expect(screen.queryByRole("button", { name: "Geri al" })).toBeNull();
  });
});

describe("conflict", () => {
  it("a cell someone else edited is shown with both values and nothing is written", async () => {
    const t = await hazir();
    ac(t);
    t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 4, "İstinaf");
    await kapat("Sulh");
    const b = await screen.findByRole("alert", { name: "Komut sonucu" });
    expect(b.textContent).toContain('kayıtta "İstinaf"');
    expect(b.textContent).toContain('sizin "Kapandı"');
    expect(durumHucresi(t)).toBe("İstinaf");
    expect(t.oturum.al().bekleyen).toHaveLength(1);
  });

  it("Kayıttakini koru drops the change; Benimkini yaz writes it over", async () => {
    const t = await hazir();
    ac(t);
    t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 4, "İstinaf");
    await kapat("Sulh");
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Kayıttakini koru" }));
    });
    await waitFor(() => expect(t.oturum.al().bekleyen).toEqual([]));
    expect(durumHucresi(t)).toBe("İstinaf");
    expect(screen.queryByRole("alert", { name: "Komut sonucu" })).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: "İşlemler" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Dosyayı kapat" }));
    const form = await screen.findByRole("dialog", { name: "Dosyayı kapat" });
    fireEvent.change(within(form).getByLabelText("Neden"), { target: { value: "Sulh" } });
    t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 4, "Yargıtay");
    await act(async () => {
      fireEvent.click(within(form).getByRole("button", { name: "Dosyayı kapat" }));
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Benimkini yaz" }));
    });
    await waitFor(() => expect(durumHucresi(t)).toBe("Kapandı"));
    expect(t.oturum.al().bekleyen).toEqual([]);
  });
});

describe("no network", () => {
  it("the change goes on the waiting list, the toast says so, and the cell is untouched", async () => {
    const t = await hazir();
    ac(t);
    t.hava.yazHatasi = true;
    await kapat("Sulh");
    const b = await screen.findByRole("alert", { name: "Komut sonucu" });
    expect(b.textContent).toContain("Yazılamadı, listeye alındı");
    expect(durumHucresi(t)).toBe("Derdest");
    expect(t.oturum.al().bekleyen).toHaveLength(1);
  });
});

describe("who changed a cell", () => {
  it("a field someone else changed is marked on the page, and Tamam removes the mark", async () => {
    const t = await hazir();
    ac(t);
    t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, 2, "Başka Ltd");
    // the fields, and the mark on a changed one, are in the Bilgiler tab
    fireEvent.click(await screen.findByRole("tab", { name: "Bilgiler" }));
    await kapat("Sulh");
    const not = await screen.findByRole("note");
    expect(not.textContent).toContain("Başka biri değiştirdi");
    expect(not.textContent).toContain("önce: Kurgu Ltd");
    await act(async () => {
      fireEvent.click(within(not).getByRole("button", { name: "Tamam" }));
    });
    expect(screen.queryByRole("note")).toBeNull();
  });
});

describe("Yeni from the keyboard", () => {
  it("n opens Yeni, but not while typing", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.keyDown(document.body, { key: "n" });
    fireEvent.click(await within(await screen.findByRole("menu", { name: "Yeni" })).findByRole("menuitem", { name: "Görev" }));
    expect(await screen.findByRole("dialog", { name: "Yeni" })).toBeTruthy();
    cleanup();
    ac(t);
    const kutu = document.createElement("input");
    document.body.appendChild(kutu);
    fireEvent.keyDown(kutu, { key: "n" });
    expect(screen.queryByRole("menu", { name: "Yeni" })).toBeNull();
  });
});

describe("Süre from the dosya page", () => {
  it("the calculated süre is written to SÜRELER from the Kaydet button", async () => {
    const t = await hazir();
    ac(t);
    // the Süre block is on the first tab (Özet)
    const sure = await screen.findByRole("region", { name: "Süre" });
    // on the dosya page the calculator is folded until asked for
    fireEvent.click(within(sure).getByRole("button", { name: "Süre ekle" }));
    fireEvent.change(within(sure).getByLabelText("Kural"), { target: { value: "hmk_kesin" } });
    fireEvent.change(within(sure).getByLabelText("Tebliğ günü"), { target: { value: "2026-12-03" } });
    const n = within(sure).queryByLabelText("Belgede yazan süre");
    if (n) fireEvent.change(n, { target: { value: "14" } });
    fireEvent.click(within(sure).getByRole("button", { name: "Yeniden hesapla" }));
    await act(async () => {
      fireEvent.click(within(sure).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(t.sheets.hucreler("uygulamaKayitlariId0001", "SÜRELER")).toHaveLength(2));
    const g = t.sheets.hucreler("uygulamaKayitlariId0001", "SÜRELER");
    expect(g[1]?.[(g[0] ?? []).indexOf("DOSYA NO")]).toBe("D-0001");
    expect(g[1]?.[(g[0] ?? []).indexOf("KURAL")]).toBe("hmk_kesin");
  });
});

describe("Görev and Not from the dosya page", () => {
  it("a görev written from the İş tab reaches GÖREVLER and shows in the list", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^İş/ }));
    fireEvent.change(await screen.findByLabelText("Görev", { selector: "input" }), { target: { value: "Bilirkişi raporunu oku" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Görevi ekle" }));
    });
    await waitFor(() => expect(t.sheets.hucreler("uygulamaKayitlariId0001", "GÖREVLER")).toHaveLength(2));
    const g = t.sheets.hucreler("uygulamaKayitlariId0001", "GÖREVLER");
    expect(g[1]?.[(g[0] ?? []).indexOf("GÖREV")]).toBe("Bilirkişi raporunu oku");
    expect(await screen.findByText("Bilirkişi raporunu oku")).toBeTruthy();
  });
});
