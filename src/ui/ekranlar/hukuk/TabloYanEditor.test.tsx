// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { TabloYanEditor } from "./TabloYanEditor";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(yonetici = true): Promise<SahteOturum> {
  const t = sahteOturum({ anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const satirlar = (t: SahteOturum, tablo: string): { a: string; b: number }[] => {
  const r = (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1).find((x) => x[0] === `resmiTablo.${tablo}`);
  return r ? (JSON.parse(String(r[1])).satirlar as { a: string; b: number }[]) : [];
};
function ac(t: SahteOturum, tablo: string, gun = "2026-12-02", ozellik: { onKapat?: () => void; onKaydedildi?: () => void } = {}) {
  const onKapat = ozellik.onKapat ?? (() => undefined);
  const onKaydedildi = ozellik.onKaydedildi ?? (() => undefined);
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <ToastSaglayici>
        <TabloYanEditor tablo={tablo} gun={gun} acik onKapat={onKapat} onKaydedildi={onKaydedildi} />
      </ToastSaglayici>
    </OturumSaglayici>,
  );
}
const yaz = async (t: SahteOturum, tablo: string, satir: { a: string; b: string }[]) => {
  const { unmount } = ac(t, tablo);
  unmount();
  for (const s of satir) await t.oturum.komut("resmiTabloSatirEkle", { komutId: `k-${tablo}-${s.a}`, tablo, ...s } as never);
};

describe("20-UB-05: TabloYanEditor", () => {
  it("anyone but the administrator gets nothing drawn", async () => {
    const t = await hazir(false);
    ac(t, "yasal-faiz");
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rate by day: the new period is added beside the old rows; ‰ shows the exact % and saves it; the row in force is marked", async () => {
    const t = await hazir();
    await yaz(t, "yasal-faiz", [{ a: "01.01.2026", b: "24" }]);
    const onKaydedildi = vi.fn();
    ac(t, "yasal-faiz", "2026-12-02", { onKaydedildi });
    const dlg = await screen.findByRole("dialog", { name: "Yasal faiz" });
    expect(within(dlg).getByText(/bu hesapta geçerli/)).toBeTruthy();
    const f = within(dlg).getByRole("form", { name: "Yeni dönem ekle" });
    fireEvent.change(within(f).getByLabelText("Yürürlük günü"), { target: { value: "01.01.2027" } });
    fireEvent.click(within(f).getByRole("radio", { name: "‰" }));
    fireEvent.change(within(f).getByLabelText(/^Oran/), { target: { value: "68,31" } });
    expect(within(f).getByText("= %6,831 olarak kaydedilecek")).toBeTruthy();
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirlar(t, "yasal-faiz")).toHaveLength(2));
    expect(satirlar(t, "yasal-faiz").map((s) => s.a)).toEqual(["2026-01-01", "2027-01-01"]);
    expect(satirlar(t, "yasal-faiz")[1]!.b).toBe(6831); // exactly %6,831 (thousandths)
    expect(onKaydedildi).toHaveBeenCalled();
  });

  it("yearly table: the 2027 row is added beside the undated 2026 figure, which is untouched", async () => {
    const t = await hazir();
    await yaz(t, "kdv-oranlari", [{ a: "Genel KDV oranı", b: "20" }]);
    ac(t, "kdv-oranlari");
    const dlg = await screen.findByRole("dialog", { name: "KDV oranları" });
    const f = within(dlg).getByRole("form", { name: "Yeni yıl ekle" });
    expect((within(f).getByLabelText("Yıl") as HTMLInputElement).value).toBe("2027");
    fireEvent.change(within(f).getByLabelText("Değer"), { target: { value: "Genel KDV oranı" } });
    fireEvent.change(within(f).getByLabelText(/^Oran/), { target: { value: "22" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirlar(t, "kdv-oranlari")).toHaveLength(2));
    expect(satirlar(t, "kdv-oranlari").map((s) => s.a).sort()).toEqual(["2027 · Genel KDV oranı", "Genel KDV oranı"]);
    expect(satirlar(t, "kdv-oranlari").find((s) => s.a === "Genel KDV oranı")!.b).toBe(20000);
  });

  it("dated tariff: a period row of a value is added beside the old one", async () => {
    const t = await hazir();
    ac(t, "aaut-maktu");
    const f = await screen.findByRole("form", { name: "Yeni dönem ekle" });
    fireEvent.change(within(f).getByLabelText("Başlangıç"), { target: { value: "2027-01-01" } });
    fireEvent.change(within(f).getByLabelText("Bitiş"), { target: { value: "2027-12-31" } });
    const ad = (within(f).getByLabelText("Değer") as HTMLSelectElement).options[0]!.value;
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "24.000,00" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirlar(t, "aaut-maktu")).toHaveLength(1));
    expect(satirlar(t, "aaut-maktu")[0]!.a).toBe(`2027-01-01 – 2027-12-31 · ${ad}`);
  });

  it("period table (asgari ücret): a period with its basis; and expert fee (bilirkişi): category, period and basis", async () => {
    const t = await hazir();
    const { unmount } = ac(t, "asgari-ucret");
    let f = await screen.findByRole("form", { name: "Yeni dönem ekle" });
    fireEvent.change(within(f).getByLabelText("Başlangıç"), { target: { value: "2027-01-01" } });
    fireEvent.change(within(f).getByLabelText("Bitiş"), { target: { value: "2027-06-30" } });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "33.000,00" } });
    fireEvent.change(within(f).getByLabelText("Dayanak"), { target: { value: "Asgari Ücret Tespit Komisyonu kararı" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirlar(t, "asgari-ucret").map((s) => s.a)).toEqual(["2027-01-01 – 2027-06-30"]));
    unmount();
    ac(t, "bilirkisi");
    f = await screen.findByRole("form", { name: "Yeni dönem ekle" });
    expect(within(f).getByLabelText("Tarife kategorisi")).toBeTruthy();
    expect(within(f).getByLabelText("Dayanak")).toBeTruthy();
  });

  it("bracket tariff: a whole tariff is pasted, the old → new preview is shown, ONE save writes all of it", async () => {
    const t = await hazir();
    ac(t, "aaut-dilim");
    fireEvent.click(await screen.findByRole("button", { name: "Tarifenin tamamını yapıştır" }));
    const k = await screen.findByRole("region", { name: "Toplu yapıştır" });
    fireEvent.change(within(k).getByLabelText("Başlangıç"), { target: { value: "2027-01-01" } });
    fireEvent.change(within(k).getByLabelText("Bitiş"), { target: { value: "2027-12-31" } });
    const dilimAdi = (RESMI_DILIMLER(t) ?? []).slice(0, 2);
    fireEvent.change(within(k).getByLabelText(/^Satırlar/), { target: { value: dilimAdi.map((ad, i) => `${ad}\t${(i + 1) * 1000},00`).join("\n") } });
    expect(within(k).getByRole("table", { name: "Önizleme" })).toBeTruthy();
    expect(within(k).getAllByText("yok").length).toBe(2); // both are new rows
    expect(satirlar(t, "aaut-dilim")).toHaveLength(0); // the preview wrote nothing
    fireEvent.click(within(k).getByRole("button", { name: "2 satırı kaydet" }));
    await waitFor(() => expect(satirlar(t, "aaut-dilim")).toHaveLength(2));
    expect(satirlar(t, "aaut-dilim")[0]!.a).toBe(`2027-01-01 – 2027-12-31 · ${dilimAdi[0]}`);
  });

  it("a bad line in the paste writes nothing at all and names the problem", async () => {
    const t = await hazir();
    ac(t, "kdv-oranlari");
    fireEvent.click(await screen.findByRole("button", { name: "Tarifenin tamamını yapıştır" }));
    const k = await screen.findByRole("region", { name: "Toplu yapıştır" });
    fireEvent.change(within(k).getByLabelText(/^Satırlar/), { target: { value: "Genel KDV oranı\t22\nVar olmayan değer\t5" } });
    fireEvent.click(within(k).getByRole("button", { name: "2 satırı kaydet" }));
    expect(await within(k).findByRole("alert")).toBeTruthy();
    expect(satirlar(t, "kdv-oranlari")).toHaveLength(0);
  });

  it("a correction in place changes one figure and nothing else", async () => {
    const t = await hazir();
    await yaz(t, "yasal-faiz", [{ a: "01.01.2026", b: "24" }, { a: "01.07.2026", b: "37" }]);
    ac(t, "yasal-faiz");
    fireEvent.click(await screen.findByRole("button", { name: "01.07.2026 düzelt" }));
    const f = await screen.findByRole("form", { name: "01.07.2026 düzelt" });
    fireEvent.change(within(f).getByLabelText("Değer"), { target: { value: "38" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirlar(t, "yasal-faiz").map((s) => s.b)).toEqual([24000, 38000]));
  });

  it("a read-only table is said so, and closing calls onKapat", async () => {
    const t = await hazir();
    const onKapat = vi.fn();
    ac(t, "adli-tatil", "2026-12-02", { onKapat });
    expect(await screen.findByText("Bu tablo programın kendi verisidir.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(onKapat).toHaveBeenCalled();
  });

  it("closed (acik=false): nothing is drawn", async () => {
    const t = await hazir();
    function K() {
      const [a] = useState(false);
      return <TabloYanEditor tablo="yasal-faiz" gun="2026-12-02" acik={a} onKapat={() => undefined} onKaydedildi={() => undefined} />;
    }
    render(<OturumSaglayici oturum={t.oturum}><K /></OturumSaglayici>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
function RESMI_DILIMLER(_t: SahteOturum): string[] {
  return RESMI_TABLOLAR.find((x) => x.ad === "aaut-dilim")?.degerler?.map((v) => v.ad) ?? [];
}
