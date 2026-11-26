// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { denetimKaydi } from "../../../oturum/denetim";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { hucreleriOku, sayfalariOku, zipOku } from "../../../servis/xlsxOku.testYardim";
import { OturumSaglayici } from "../../kancalar";
import { GrupGovdesi } from "./GrupSayfalari";
import { VARSAYILAN } from "./tercih";
import { VeriDisaAktarKarti } from "./VeriDisaAktar";

const DOSYA = SAHTE_DOSYA.dosya ?? "";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function hazir(yonetici: boolean): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 10, "15.03.2026");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const kart = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><VeriDisaAktarKarti /></OturumSaglayici>);
const dugme = async () => await screen.findByRole("button", { name: /Dışa aktar…/ });

/** Catches the file the page hands to the browser: its name and bytes. */
function indirmeYakala(): { adlar: string[]; bloblar: Blob[] } {
  const yakalanan = { adlar: [] as string[], bloblar: [] as Blob[] };
  Object.assign(URL, { createObjectURL: (b: Blob) => (yakalanan.bloblar.push(b), "blob:x"), revokeObjectURL: () => undefined });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    yakalanan.adlar.push(this.download);
  });
  return yakalanan;
}
const bayt = (b: Blob): Promise<Uint8Array> =>
  new Promise((coz) => {
    const r = new FileReader();
    r.onload = () => coz(new Uint8Array(r.result as ArrayBuffer));
    r.readAsArrayBuffer(b);
  });

describe("Verileri dışa aktar", () => {
  it("is on the Veri page; a person who is not a yönetici sees it dimmed with the reason beside the button, and cannot open it", async () => {
    const t = await hazir(false);
    render(
      <OturumSaglayici oturum={t.oturum}>
        <GrupGovdesi grup="veri" tercih={VARSAYILAN} anahtarVar={false} claude={false} tablolarOkundu onTercih={() => undefined} onAnahtar={() => undefined} />
      </OturumSaglayici>,
    );
    const k = await screen.findByRole("region", { name: "Verileri dışa aktar" });
    const d = within(k).getByRole("button", { name: /Dışa aktar…/ });
    expect((d as HTMLButtonElement).disabled).toBe(true);
    expect(within(k).getByText("Dışa aktarmayı yönetici yapar")).toBeTruthy();
    fireEvent.click(d);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a yönetici sees it enabled and no reason; the window opens with the warning and the tick list in the lawyer's groups, all ticked", async () => {
    const t = await hazir(true);
    kart(t);
    await waitFor(() => expect((screen.getByRole("button", { name: /Dışa aktar…/ }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByText("Dışa aktarmayı yönetici yapar")).toBeNull();
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog", { name: "Verileri dışa aktar" });
    expect(within(p).getByRole("note").textContent).toBe("Bu dosya müvekkil bilgileri içerir; güvenli saklayın, paylaşmayın.");
    for (const g of ["Müvekkiller", "Dosyalar (davalar, icra, soruşturma, arabuluculuk)", "Duruşmalar ve takvim", "Görevler", "Mali (gelir, gider, tahsilat, ödemeler)", "Belge kayıtları ve tebligatlar", "Kişiler, ekip ve yetkiler", "Eklenen içtihat kararları", "Ayarlar, Resmî tablolar ve ofis onayları", "Silinenler", "Diğer"]) {
      expect(within(p).getByRole("region", { name: g }), g).toBeTruthy();
    }
    // each table shows its row count
    const dosyalar = within(p).getByRole("region", { name: /^Dosyalar/ });
    expect(within(dosyalar).getByText("Davalar").closest("label")?.textContent).toContain("2 kayıt");
    expect(within(p).getAllByRole("checkbox").filter((c) => c.getAttribute("role") !== "switch").every((c) => (c as HTMLInputElement).checked)).toBe(true);
    // the options: kimlik switch on by default; no clean-start switch while the office has none
    expect((within(p).getByRole("switch", { name: /Kimlik sütunlarını da yaz/ }) as HTMLInputElement).checked).toBe(true);
    expect(within(p).getByRole("switch", { name: /Temiz başlangıçtan önceki/ })).toBeTruthy(); // the setting exists now
    expect(within(p).getByLabelText("Başlangıç")).toBeTruthy();
    expect(within(p).getByLabelText("Bitiş")).toBeTruthy();
  });

  it("Hiçbirini seçme, Hepsini seç, a group's tick and a table's tick move the total; nothing ticked disables the download", async () => {
    const t = await hazir(true);
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    const durum = () => within(p).getByRole("status").textContent ?? "";
    expect(durum()).toMatch(/^\d+ tablo · \d+ kayıt seçili$/);
    fireEvent.click(within(p).getByRole("button", { name: "Hiçbirini seçme" }));
    expect(durum()).toBe("0 tablo · 0 kayıt seçili");
    expect((within(p).getByRole("button", { name: "Excel dosyasını indir" }) as HTMLButtonElement).disabled).toBe(true);
    const dosyalar = within(p).getByRole("region", { name: /^Dosyalar/ });
    fireEvent.click(within(dosyalar).getByRole("checkbox", { name: /hepsini seç/ }));
    expect(durum()).toBe("4 tablo · 2 kayıt seçili");
    fireEvent.click(within(dosyalar).getByRole("checkbox", { name: /Davalar/ }));
    expect(durum()).toBe("3 tablo · 0 kayıt seçili");
    expect((within(dosyalar).getByRole("checkbox", { name: /hepsini seç/ }) as HTMLInputElement).indeterminate).toBe(true);
    fireEvent.click(within(p).getByRole("button", { name: "Hepsini seç" }));
    expect(durum()).toMatch(/^[3-9]\d tablo|^\d{2} tablo/);
  });

  it("downloads one .xlsx named by the Istanbul time, with Okunuşu first, builds it in the page, and writes the audit line", async () => {
    const t = await hazir(true);
    const y = indirmeYakala();
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    fireEvent.click(within(p).getByRole("button", { name: "Hiçbirini seçme" }));
    fireEvent.click(within(within(p).getByRole("region", { name: /^Dosyalar/ })).getByRole("checkbox", { name: /Davalar/ }));
    fireEvent.click(within(p).getByRole("button", { name: "Excel dosyasını indir" }));
    await waitFor(() => expect(y.adlar).toHaveLength(1));
    expect(y.adlar[0]).toMatch(/^KCD Veri \d{4}-\d{2}-\d{2} \d{2}-\d{2}\.xlsx$/);
    const d = zipOku(await bayt(y.bloblar[0] as Blob));
    const sayfalar = sayfalariOku(d);
    expect(sayfalar.map((s) => s.ad)).toEqual(["Okunuşu", "Davalar"]);
    const okunus = [...hucreleriOku(sayfalar[0]?.xml ?? "").values()].map((x) => x.deger);
    expect(okunus).toContain("AY");
    expect(okunus).toContain("1 tablo · 2 kayıt");
    expect(y.bloblar[0]?.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    // the summary shows the file, and the audit line is in the activity tab
    expect(await within(p).findByText(/İndirildi:/)).toBeTruthy();
    await waitFor(() => expect(denetimKaydi(t.oturum.al().magaza as never).some((s) => s.ne === "Dışa aktarıldı · 1 tablo · 2 satır")).toBe(true));
    const satir = denetimKaydi(t.oturum.al().magaza as never).find((s) => s.ne.startsWith("Dışa aktarıldı"));
    expect(satir?.tur).toBe("Dışa aktarma");
    expect(satir?.kim).toBe("AY");
    expect(satir?.ne).not.toMatch(/Kurgu|₺|TL/);
  });

  it("applies the date range and the id switch: a 2027 range leaves out the dated dava, 'Kimlik sütunlarını da yaz' off drops the id column", async () => {
    const t = await hazir(true);
    const y = indirmeYakala();
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    fireEvent.click(within(p).getByRole("button", { name: "Hiçbirini seçme" }));
    fireEvent.click(within(within(p).getByRole("region", { name: /^Dosyalar/ })).getByRole("checkbox", { name: /Davalar/ }));
    fireEvent.change(within(p).getByLabelText("Başlangıç"), { target: { value: "01.01.2027" } });
    fireEvent.click(within(p).getByRole("switch", { name: /Kimlik sütunlarını da yaz/ }));
    fireEvent.click(within(p).getByRole("button", { name: "Excel dosyasını indir" }));
    await waitFor(() => expect(y.adlar).toHaveLength(1));
    const sayfalar = sayfalariOku(zipOku(await bayt(y.bloblar[0] as Blob)));
    const c = hucreleriOku(sayfalar[1]?.xml ?? "");
    const basliklar = [...c.values()].filter((x) => /^[A-Z]+1$/.test(x.ref)).map((x) => x.deger);
    expect(basliklar).not.toContain("KCD NO");
    expect(basliklar).toContain("Müvekkil adı");
    // the dava dated 15.03.2026 is outside the range and gone; the one with no date stays (a row with no date is never dropped)
    expect([...c.values()].some((x) => x.deger === "46096")).toBe(false);
    expect(hucreleriOku(sayfalar[0]?.xml ?? "").size).toBeGreaterThan(0);
    expect([...hucreleriOku(sayfalar[0]?.xml ?? "").values()].some((x) => x.deger === "1 tablo · 1 kayıt")).toBe(true);
  });

  it("Vazgeç while it works stops it: no file is handed over and the window says so", async () => {
    const t = await hazir(true);
    const y = indirmeYakala();
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    fireEvent.click(within(p).getByRole("button", { name: "Excel dosyasını indir" }));
    fireEvent.click(await within(p).findByRole("button", { name: "Vazgeç" }));
    expect(await within(p).findByText(/Vazgeçildi: hiçbir dosya indirilmedi/)).toBeTruthy();
    expect(y.adlar).toHaveLength(0);
    expect(denetimKaydi(t.oturum.al().magaza as never).some((s) => s.ne.startsWith("Dışa aktarıldı"))).toBe(false);
  });

  it("shows the progress line while it reads, table by table", async () => {
    const t = await hazir(true);
    indirmeYakala();
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    fireEvent.click(within(p).getByRole("button", { name: "Excel dosyasını indir" }));
    const gorulen = await within(p).findByText(/ \d+\/\d+ · \d+ kayıt$/);
    expect(gorulen.textContent).toMatch(/^.+ \d+\/\d+ · \d+ kayıt$/);
    // let the export finish: work still running after the test would write into a torn-down page
    await within(p).findByText(/İndirildi:/, undefined, { timeout: 4000 });
  });

  it("the window lays out for a phone by its classes: one column of groups, a footer that wraps, a sheet that rises from the bottom", async () => {
    const t = await hazir(true);
    kart(t);
    fireEvent.click(await dugme());
    const p = await screen.findByRole("dialog");
    expect(p.className).toMatch(/\bpencere\b/);
    expect(p.className).toContain("vda-pencere");
    expect(p.querySelector(".vda-gruplar")).toBeTruthy();
    expect(p.querySelector(".vda-alt")).toBeTruthy();
    expect(p.querySelector("footer.pencere-a .vda-alt")).toBeTruthy();
    // the narrow-width rules exist for exactly these classes
    const css = (await import("node:fs")).readFileSync("src/ui/gorunum/veriDisaAktar.css", "utf8");
    expect(css).toMatch(/@media \(max-width: 600px\)[\s\S]*\.vda-gruplar \{ grid-template-columns: minmax\(0, 1fr\); \}/);
    expect(css).toMatch(/\.vda-alt \.btn \{ flex: 1 1 auto; \}/);
  });
});
