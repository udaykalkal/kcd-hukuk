// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKlasoru, BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ictihatSahte } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { DriveListesi } from "./DriveListesi";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const dosya = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti: "2026-11-02T10:00:00Z" });
const belgeler = {
  kokler: async () => ({ ok: true as const, deger: [KOK] }),
  liste: async (id: string) => ({ ok: true as const, deger: { klasor: { id, ad: id, ust: null, kok: KOK } as BelgeKlasoru, ogeler: [dosya("belge12345a", "Daire kararı.pdf")] } }),
  ara: async () => ({ ok: true as const, deger: [] }),
  metin: async (id: string) => ({ ok: true as const, deger: { id, ad: id, metin: "", kisaltildi: false } }),
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function kur(ictihat = ictihatSahte()) {
  const t = sahteOturum({ kimlik: "ayse@example.test", belgeler });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <ToastSaglayici><DriveListesi klasor="klasor12345" dosya="D-0001" ictihat={ictihat} /></ToastSaglayici>
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return { t, ictihat };
}

describe("a belge's menu in a dosya: İçtihada ekle", () => {
  it("adds the decision in the file to the office's decisions and to the dosya's Emsal list", async () => {
    const { t, ictihat } = await kur();
    fireEvent.click(await screen.findByRole("button", { name: "Daire kararı.pdf işlemleri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "İçtihada ekle" }));
    const pencere = await screen.findByRole("dialog", { name: "Karar ekle" });
    // the file is already chosen: it goes straight to reading
    expect(within(pencere).getByText("Daire kararı.pdf")).toBeTruthy();
    fireEvent.click(within(pencere).getByRole("button", { name: "Künyeyi oku" }));
    expect(((await within(pencere).findByLabelText("Esas no")) as HTMLInputElement).value).toBe("2023/1234");
    fireEvent.click(within(pencere).getByRole("button", { name: "Ekle" }));
    expect((await screen.findByRole("status")).textContent).toContain("Karar ofis kararlarına eklendi");
    const r = await ictihat.ara({ q: "tahsilidir" });
    expect(r.ok && r.deger.map((k) => k.kaynak)).toEqual(["ofis"]);
    const emsaller = t.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "EMSALLER") as string[][];
    expect(JSON.stringify(emsaller)).toContain("Yargıtay 9. Hukuk Dairesi · 2023/1234 E., 2024/567 K. · 12.03.2024");
    expect(JSON.stringify(emsaller)).toContain("D-0001");
    expect(JSON.stringify(emsaller)).toContain("Daire kararı.pdf");
  });

  it("a decision that is already in the office's source can still be tied to this dosya alone", async () => {
    const f = ictihatSahte();
    await f.kararEkle({ metin: "T.C. YARGITAY 9. Hukuk Dairesi 2023/1234 E., 2024/567 K. Karar tarihi 12.03.2024." });
    const { t } = await kur(f);
    fireEvent.click(await screen.findByRole("button", { name: "Daire kararı.pdf işlemleri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "İçtihada ekle" }));
    const pencere = await screen.findByRole("dialog", { name: "Karar ekle" });
    fireEvent.click(within(pencere).getByRole("button", { name: "Künyeyi oku" }));
    expect((await within(pencere).findByRole("alert")).textContent).toContain("zaten kayıtlı");
    fireEvent.click(within(pencere).getByRole("button", { name: "Yalnız bu dosyanın emsallerine ekle" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Karar ekle" })).toBeNull());
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "EMSALLER"))).toContain("2023/1234 E.");
  });
});
