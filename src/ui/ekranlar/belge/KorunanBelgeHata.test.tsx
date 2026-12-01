// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { driveSahte } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { sablonuTani } from "../../../servis/korunanSablon";
import { zipYap } from "../../../servis/disaAktar";
import { OturumSaglayici } from "../../kancalar";
import { KorunanBelge } from "./KorunanBelge";
import { taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const cagrilar: { is: string; kip?: string; tekAtim?: boolean }[] = [];
vi.mock("../../../servis/asistanIste", () => ({
  asistanIste: vi.fn(async (_o: unknown, g: { is: string; kip?: string; tekAtim?: boolean }) => {
    cagrilar.push(g);
    return { durum: "red", kod: "anahtar_red" };
  }),
}));

afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <KorunanBelge taslak={t} kim="oturum" zaman="2026-11-26" /> : <p>silindi</p>;
}

describe("18-B-05: the protected template's suggestions use the same engine and the one error card", () => {
  it("asks as `yaz`, in the structured one-shot mode `turKur` gives for the template; a refused key shows the card, never the old sentence, and nothing is written", async () => {
    const asilBayt = zipYap([["word/document.xml", new TextEncoder().encode("<w:p><w:r><w:t>{{davaci}} ile {{davali}}</w:t></w:r></w:p>")]]);
    const asil = await sablonuTani(asilBayt, "docx", "sablonDosyasi01");
    const drive = driveSahte();
    const oku = drive.oku;
    drive.oku = async (id) => (id === "sablonDosyasi01" ? { ok: true, deger: asilBayt } : oku(id));
    const t = sahteOturum({ drive, model: { sample: async () => ({ text: "x", model: "m" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "D-0001");
    taslakYaz({ ...ilk, asil, paragraflar: asil.alanlar.map((_a, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin: "" })) });
    render(<OturumSaglayici oturum={t.oturum}><Bagli id={ilk.id} /></OturumSaglayici>);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Öneri hazırla" }));
    });
    expect(cagrilar[0]).toMatchObject({ is: "yaz", kip: "yapili", tekAtim: true });
    const kart = await screen.findByRole("alert");
    expect(kart.textContent).not.toMatch(/anahtarınızı girin/);
    expect(screen.getByRole("link", { name: /Ayarlar › Asistan/ })).toBeTruthy();
    expect(taslakBul(ilk.id)?.paragraflar.map((p) => p.metin)).toEqual(["", ""]);
  });
});
