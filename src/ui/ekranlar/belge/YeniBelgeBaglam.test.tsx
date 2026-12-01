// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { KagitDosya } from "../../../alan/belge/sorgular";
import type { BelgeKoku } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { belgeAgaciSahte, DOCX_MIME } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import { ofisFotografi } from "../../../oturum/ortak";
import { OturumSaglayici } from "../../kancalar";
import { YeniBelgeFormu } from "./YeniBelge";
import { taslakBul, taslaklariTemizle } from "./taslakDurum";
import { taslakTarafi } from "./taslakTarafi";

afterEach(() => {
  cleanup();
  taslaklariTemizle();
});

const KOK: BelgeKoku = { id: "kokKcd000000001", ad: "KCD", rol: "müvekkil kökü", buro: "KCD", yazma: true };
/** The client is the defendant: the first named party is the other side. */
const DAVALI: KagitDosya = { tur: "dava", kayitNo: "D-0001", merci: "Ankara 3. Asliye Hukuk Mahkemesi", esas: "2026/1", konu: "Alacak", muvekkil: "Ayşe Yılmaz", sifat: "Davalı", karsi: "Ali Veli", sorumlu: "Av. Can" };
/** The same client as claimant, on a file with no open deadline. */
const DAVACI: KagitDosya = { ...DAVALI, kayitNo: "D-0002", sifat: "Davacı" };
const METIN = "DAVACI: {{davaci}}\nDAVALI: {{davali}}\nSon gün: {{son gün}}\nTebliğ tarihi: {{teblig tarihi}}\nBüro: {{büro}}\nBaro sicil: {{baro sicil}}";

/** Adds one row to a tab of the made-up office by heading, before the office is read. */
function satirEkle(t: ReturnType<typeof sahteOturum>, dosya: string, sekme: string, kayit: Record<string, string>) {
  const g = t.sheets.hucreler(dosya, sekme);
  const baslik = (g.find((r) => r.includes("KCD NO")) ?? g[0] ?? []).map(String);
  const satir = g.length + 1;
  baslik.forEach((b, i) => {
    if (kayit[b] !== undefined) t.sheets.elleYaz(dosya, sekme, satir, i + 1, kayit[b]);
  });
}

async function kur(sablonlar: { id: string; ad: string; metin: string }[] = [{ id: "dosyaKira00001", ad: "Kira şablonu.docx", metin: METIN }]) {
  const agac = belgeAgaciSahte([KOK], [
    { id: "sablonKlasoru01", ad: "Şablonlar", ust: "kokKcd000000001" },
    ...sablonlar.map((s) => ({ id: s.id, ad: s.ad, ust: "sablonKlasoru01", mime: DOCX_MIME, metin: s.metin })),
  ]);
  const t = sahteOturum({ belgeler: agac });
  satirEkle(t, SAHTE_DOSYA.uygulama ?? "", "SÜRELER", { "KCD NO": "S-0901", "DOSYA NO": "D-0001", "SÜRE TÜRÜ": "Cevap dilekçesi", "SON GÜN": "04.12.2026", "GÜVENLİ SON GÜN": "04.12.2026", DURUM: "Onaylandı" });
  satirEkle(t, SAHTE_DOSYA.uygulama ?? "", "TEBLİGAT", { "KCD NO": "T-0901", "DOSYA NO": "D-0001", "TEBLİĞ TARİHİ": "23.11.2026", KONU: "Dava dilekçesi tebliği", DURUM: "Süre açıldı" });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("ayarYaz", { komutId: "bp1", anahtar: "buroProfili.KCD", deger: JSON.stringify({ tamAd: "Kurgu Hukuk Bürosu" }) });
  await t.oturum.sablonKlasoruYaz({ id: "sablonKlasoru01", ad: "Şablonlar" });
  const onAc = vi.fn();
  const ciz = (dosya: KagitDosya | null) =>
    render(<OturumSaglayici oturum={t.oturum}><YeniBelgeFormu dosya={dosya} zaman="2026-11-26" kim="AY" onAc={onAc} onBitti={() => undefined} onKapat={() => undefined} /></OturumSaglayici>);
  return { t, onAc, ciz };
}

const adlar = (grup: string): string[] => {
  const b = [...document.querySelectorAll(".belge-grup")].find((e) => e.textContent === grup);
  return [...(b?.nextElementSibling?.querySelectorAll(".choice .t") ?? [])].map((e) => e.textContent ?? "");
};

describe("16-U-09: the new-document window follows the file", () => {
  it("a Davalı client with an open Cevap dilekçesi deadline gets the defence petition first; a Davacı client without one the claim petition", async () => {
    const a = await kur();
    a.ciz(DAVALI);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(adlar("Dava")[0]).toBe("Cevap dilekçesi");
    cleanup();
    a.ciz(DAVACI);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(adlar("Dava")[0]).toBe("Dava dilekçesi");
  });

  it("the three appeal kinds are offered once a file is chosen, and not before", async () => {
    const a = await kur();
    a.ciz(null);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(adlar("Dava")).not.toContain("İstinaf dilekçesi");
    cleanup();
    a.ciz(DAVALI);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(adlar("Dava")).toContain("İstinaf dilekçesi");
  });

  it("office templates are ranked the same way: the name that fits the client's side comes first", async () => {
    const a = await kur([
      { id: "dosyaDava0000001", ad: "Dava dilekçesi örneği.docx", metin: METIN },
      { id: "dosyaCevap000001", ad: "Cevap dilekçesi örneği.docx", metin: METIN },
    ]);
    a.ciz(DAVALI);
    await screen.findByRole("button", { name: /^Cevap dilekçesi örneği/ });
    expect(adlar("Ofis şablonları")).toEqual(["Cevap dilekçesi örneği", "Dava dilekçesi örneği"]);
  });

  it("a template arrives with the known parts filled by the client's side: the client is in {{davali}}, the other side in {{davaci}}; the open deadline, the last service and the office come from the record", async () => {
    const a = await kur();
    a.ciz(DAVALI);
    fireEvent.click(await screen.findByRole("button", { name: /^Kira şablonu/ }));
    fireEvent.change(screen.getByLabelText("Şablon kullanımı"), { target: { value: "metin" } });
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
    const t = taslakBul(a.onAc.mock.calls[0]?.[0] as string)?.paragraflar.map((p) => p.metin) ?? [];
    expect(t[0]).toBe("DAVACI: Ali Veli");
    expect(t[1]).toBe("DAVALI: Ayşe Yılmaz");
    expect(t[2]).toBe("Son gün: 04.12.2026");
    expect(t[3]).toBe("Tebliğ tarihi: 23.11.2026");
    expect(t[4]).toBe("Büro: Kurgu Hukuk Bürosu");
    // a fact the office never stored stays an open part for the lawyer, never invented
    expect(t[5]).toBe("Baro sicil: [DOLDURULACAK: baro sicil]");
  });

  it("16-U-09b: a dava file with no side: the window asks, offers nothing chosen, and opens no draft until a side is picked", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, sifat: "" });
    const grup = await screen.findByRole("group", { name: "Müvekkil bu dosyada" });
    expect(within(grup).getAllByRole("button").map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([["Davacı", "false"], ["Davalı", "false"]]);
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    const dugme = screen.getByRole("button", { name: "Taslağı başlat" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    expect(screen.getByText("Önce müvekkilin bu dosyadaki tarafını seçin.")).toBeTruthy();
    fireEvent.click(dugme);
    expect(a.onAc).not.toHaveBeenCalled();
  });

  it("16-U-09b: picking Davalı puts our client under DAVALI with the vekil line directly below, ranks the defence petition first, and the side stays with the draft", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, kayitNo: "D-0002", sifat: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Davalı" }));
    expect(adlar("Dava")[0]).toBe("Cevap dilekçesi");
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
    const t = taslakBul(a.onAc.mock.calls[0]?.[0] as string);
    const m = t?.paragraflar.map((p) => p.metin) ?? [];
    const i = m.findIndex((x) => /^DAVALI\b/.test(x));
    expect(m[i]).toContain("Ayşe Yılmaz");
    expect(m[i + 1]).toMatch(/^VEKİLİ/);
    expect(m.find((x) => /^DAVACI\b/.test(x))).toContain("Ali Veli");
    expect(taslakTarafi(t!)).toBe("Davalı");
  });

  it("16-U-09b: picking Davacı gives today's layout (our client under DAVACI)", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, kayitNo: "D-0002", sifat: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Davacı" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dava dilekçesi/ }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
    const m = taslakBul(a.onAc.mock.calls[0]?.[0] as string)?.paragraflar.map((p) => p.metin) ?? [];
    const i = m.findIndex((x) => /^DAVACI\b/.test(x));
    expect(m[i]).toContain("Ayşe Yılmaz");
    expect(m[i + 1]).toMatch(/^VEKİLİ/);
  });

  it("16-U-09b: soruşturma and arabuluculuk files keep reading their own column: nothing is asked; a file that already has a side is not asked", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, tur: "sorusturma", sifat: "" });
    await screen.findByText("Soruşturma", { selector: ".belge-grup" });
    expect(screen.queryByRole("group", { name: "Müvekkil bu dosyada" })).toBeNull();
    cleanup();
    a.ciz(DAVALI);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(screen.queryByRole("group", { name: "Müvekkil bu dosyada" })).toBeNull();
  });
});

describe("17-U-06: a side the lawyer says here can be kept on the file", () => {
  it("the box \"Dosyaya kaydet\" is not ticked; a draft started without ticking writes nothing to the file", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, kayitNo: "D-0001", sifat: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Davalı" }));
    const kutu = screen.getByRole("checkbox", { name: "Dosyaya kaydet" }) as HTMLInputElement;
    expect(kutu.checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
    expect(dosyaSifati(ofisFotografi(a.t.oturum.al().magaza), "D-0001")).toBe("");
  });

  it("ticked: one write puts the side on the file, then the draft opens with it", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, kayitNo: "D-0001", sifat: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Davalı" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Dosyaya kaydet" }));
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
    expect(dosyaSifati(ofisFotografi(a.t.oturum.al().magaza), "D-0001")).toBe("Davalı");
    expect(taslakTarafi(taslakBul(a.onAc.mock.calls[0]?.[0] as string)!)).toBe("Davalı");
  });

  it("the box shows only while a side is asked, and the old line saying nothing is written is gone", async () => {
    const a = await kur();
    a.ciz(DAVALI);
    await screen.findByText("Dava", { selector: ".belge-grup" });
    expect(screen.queryByRole("checkbox", { name: "Dosyaya kaydet" })).toBeNull();
    cleanup();
    a.ciz({ ...DAVALI, sifat: "" });
    await screen.findByRole("group", { name: "Müvekkil bu dosyada" });
    expect(screen.queryByText(/kayda yazılmaz/)).toBeNull();
  });
  it("a refused write is said calmly and no draft opens until the box is cleared", async () => {
    const a = await kur();
    a.ciz({ ...DAVALI, kayitNo: "D-9999", sifat: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Davalı" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Dosyaya kaydet" }));
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain("dosyaya kaydedilemedi");
    expect(a.onAc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Dosyaya kaydet" }));
    fireEvent.click(screen.getByRole("button", { name: "Taslağı başlat" }));
    await waitFor(() => expect(a.onAc).toHaveBeenCalled());
  });
});
