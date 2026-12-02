// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "../dosya/Dosya";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];
const ofis = (): OfisIzgara => ({ davalar: [DAVA, ["D-0001", "Alacak davası", "Derdest", "", "klasor12345", "", "", ""]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] });
const kaynak = () => ({
  kokler: async () => ({ ok: true as const, deger: [KOK] }),
  liste: async (id: string) => ({ ok: true as const, deger: { klasor: { id, ad: id, ust: null, kok: KOK }, ogeler: [] } }),
  ara: async () => ({ ok: true as const, deger: [] }),
  metin: async (id: string) => ({ ok: true as const, deger: { id, ad: id, metin: "m", kisaltildi: false } }),
});

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

const ROLLER = JSON.stringify({
  roller: [
    { id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "anthropic", model: "claude-a", ucretli: false }] },
    { id: "ayrintili", ad: "Ayrıntılı", varsayilanEfor: "high", adaylar: [{ saglayici: "anthropic", model: "claude-b", ucretli: true }] },
  ],
});
const ESKI = JSON.stringify({ hizli: { anahtar: "ofis:1", model: "claude-haiku-4-5" }, ayrintili: { anahtar: "ofis:1", model: "claude-sonnet-4-5" } });

async function kur(ayar: string) {
  const istekler: Record<string, unknown>[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (_i, se) => (istekler.push(se as unknown as Record<string, unknown>), { text: "Cevap metni", model: "claude-b" }) }, belgeler: kaynak(), anahtarlar: { kendi: [{ anahtar: "kendi-anahtar-123456789012" }], modeller: ["claude-sonnet-4-5"] } });
  const satirNo = (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").length || 1) + 1;
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 1, "asistanModelleri");
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirNo, 2, ayar);
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><DosyaSayfa no="D-0001" okuma={ofis()} simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  await screen.findByLabelText("Asistana yazın");
  return istekler;
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
async function sor() {
  fireEvent.change(kutu(), { target: { value: "Bir soru." } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  await screen.findByText("Cevap metni");
}
function modelAc() {
  fireEvent.change(kutu(), { target: { value: "/model" } });
  fireEvent.keyDown(kutu(), { key: "Enter" });
  return screen.findByRole("group", { name: "Model" });
}

describe("19-SA-04: /model lists the office's roles when the roles setting is in force", () => {
  it("each role is a choice by its name; the paid one says ücretli; choosing one sends the role alone", async () => {
    const istekler = await kur(ROLLER);
    const grup = await modelAc();
    const adlar = within(grup).getAllByRole("button").map((b) => b.textContent);
    expect(adlar).toEqual(expect.arrayContaining(["Hızlı", expect.stringMatching(/^Ayrıntılı\s*ücretli$/)]));
    expect(within(grup).getByRole("button", { name: "Hızlı" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(grup).getByRole("button", { name: /^Ayrıntılı/ }));
    await waitFor(() => expect(within(grup).getByRole("button", { name: /^Ayrıntılı/ }).getAttribute("aria-pressed")).toBe("true"));
    expect(screen.getByRole("complementary", { name: "Dosya paneli" }).textContent).not.toMatch(/claude-|anthropic/i);
    await sor();
    const son = istekler.at(-1) ?? {};
    expect(son["rol"]).toBe("ayrintili");
    expect(son["model"]).toBeUndefined();
    expect(son["anahtar"]).toBeUndefined();
  });

  it("the lawyer's own key stays a choice, and it is sent as before (key and model, no role)", async () => {
    const istekler = await kur(ROLLER);
    const grup = await modelAc();
    const kendi = await within(grup).findByRole("button", { name: "Kendi anahtarım" });
    fireEvent.click(kendi);
    await waitFor(() => expect(within(grup).getByRole("button", { name: "Kendi anahtarım" }).getAttribute("aria-pressed")).toBe("true"));
    expect(within(grup).getByRole("button", { name: "Hızlı" }).getAttribute("aria-pressed")).toBe("false");
    await sor();
    const son = istekler.at(-1) ?? {};
    expect(son["rol"]).toBeUndefined();
    expect(son["model"]).toBeTruthy();
  });

  it("with the old two-name setting nothing changes: Hızlı and Ayrıntılı, no ücretli, no own-key button", async () => {
    await kur(ESKI);
    const grup = await modelAc();
    expect(within(grup).getAllByRole("button").map((b) => b.textContent)).toEqual(["Hızlı", "Ayrıntılı"]);
  });
});
