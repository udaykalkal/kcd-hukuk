// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { onayKalemleri } from "../../../servis/ofisOnay";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { OfisOnaylari } from "./OfisOnaylari";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ofis", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(yonetici: boolean): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ayar = (t: SahteOturum, anahtar: string): Record<string, unknown> | undefined => {
  const s = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === anahtar);
  return s ? (JSON.parse(String(s[1])) as Record<string, unknown>) : undefined;
};
async function ac(t: SahteOturum) {
  render(<OturumSaglayici oturum={t.oturum}><ListeKarti etiket="Ofis araçları"><OfisOnaylari /></ListeKarti></OturumSaglayici>);
  fireEvent.click(await screen.findByRole("button", { name: /Ofis onayları/ }));
  return screen.findByRole("dialog", { name: "Ofis onayları" });
}
const TOPLAM = onayKalemleri().length;

describe("20-UB-10: Ofis onayları in bulk", () => {
  it("the catalogue holds the 74 calculators and the 3 packages", () => {
    expect(onayKalemleri().filter((k) => k.grup === "Paketler")).toHaveLength(3);
    expect(TOPLAM).toBeGreaterThanOrEqual(77);
  });

  it("Onaylanabilenlerin hepsini incele: the whole list first with the ones that cannot be approved and why; nothing written; untick leaves one out; ONE confirmation; the result line", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    fireEvent.click(within(p).getByRole("button", { name: "Onaylanabilenlerin hepsini incele" }));
    const liste = await screen.findByRole("dialog", { name: "Onaylanabilenlerin hepsi" });
    const kutular = within(liste).getAllByRole("checkbox") as HTMLInputElement[];
    expect(kutular.length).toBeGreaterThan(20);
    expect(kutular.every((k) => k.checked)).toBe(true);
    const cannot = within(liste).getByRole("region", { name: "Onaylanamayanlar" });
    expect(cannot.textContent).toMatch(/Önce Resmî tablolar'a rakamı girin/); // a calculator whose table figure is missing
    expect(ayar(t, "ofisOnay")).toBeUndefined(); // the list wrote nothing
    const birakilan = kutular[0]!;
    fireEvent.click(birakilan);
    const n = kutular.length - 1;
    fireEvent.click(within(liste).getByRole("button", { name: `${n} hesabı onayla` }));
    await waitFor(() => expect(Object.keys(ayar(t, "ofisOnay") ?? {})).toHaveLength(n));
    const satir = await screen.findByText(new RegExp(`^${n} onaylandı · \\d+ bekliyor: `), {}, { timeout: 15_000 });
    expect(satir).toBeTruthy();
    const gecmis = ayar(t, "ofisOnayGecmis") as unknown as { id: string }[];
    expect(gecmis).toHaveLength(n); // every approval is its own line of the history
  }, 30_000);

  it("per field of law: the list holds only that group", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    fireEvent.click(within(p).getByRole("button", { name: "Ceza: hepsini incele" }));
    const liste = await screen.findByRole("dialog", { name: "Ceza" });
    const ceza = onayKalemleri().filter((k) => k.grup === "Ceza").length;
    expect(within(liste).getAllByRole("checkbox").length + (within(liste).queryByRole("region", { name: "Onaylanamayanlar" })?.querySelectorAll("li").length ?? 0)).toBe(ceza);
  });

  it("a calculator approved before 2.20 and changed since is listed with 'hesap değişti', approvable again", async () => {
    const t = await hazir(true);
    await t.oturum.komut("ayarYaz", { komutId: "k1", anahtar: "ofisOnay", deger: JSON.stringify({ mahsup: { kim: "AY", zaman: "2026-11-20T10:00:00.000Z" } }) } as never);
    const p = await ac(t);
    fireEvent.click(within(p).getByRole("button", { name: "Onaylanabilenlerin hepsini incele" }));
    const liste = await screen.findByRole("dialog", { name: "Onaylanabilenlerin hepsi" });
    expect(liste.textContent).toMatch(/2\.20'de hesap değişti: ev hapsi günleri/);
  });

  it("a lawyer who is not an administrator has no bulk entry", async () => {
    const t = await hazir(false);
    const p = await ac(t);
    expect(within(p).queryByRole("button", { name: /hepsini incele/i })).toBeNull();
  });
});
