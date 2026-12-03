// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { OnayIsareti } from "../hukuk/OnayIsareti";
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
const ekran = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <ListeKarti etiket="Ofis araçları"><OfisOnaylari /></ListeKarti>
      <OnayIsareti id="yillikizin" />
    </OturumSaglayici>,
  );
const ayar = (t: SahteOturum, anahtar: string): unknown => {
  const s = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === anahtar);
  return s ? JSON.parse(String(s[1])) : undefined;
};
async function ac(t: SahteOturum) {
  ekran(t);
  fireEvent.click(await screen.findByRole("button", { name: /Ofis onayları/ }));
  return screen.findByRole("dialog", { name: "Ofis onayları" });
}
const satir = (p: HTMLElement, ad: string): HTMLElement => within(p).getByText(ad).closest("li") as HTMLElement;

describe("Ofis onayları", () => {
  it("lists every calculator and the deadline families, grouped, with the counters once", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    expect(within(p).getByText("Süre hesabı")).toBeTruthy();
    expect(within(p).getByText("Yıllık izin ücreti")).toBeTruthy();
    expect(within(p).getByText("HMK süreleri")).toBeTruthy();
    expect(within(p).getByText(/Kontrol: Tam 1,5 yıllık hizmette/)).toBeTruthy();
    expect(within(p).getAllByText(/0 onaylandı · \d+ bekliyor/).length).toBe(1);
  });

  it("Onayla asks first; Evet writes ofisOnay and one history line; the capsule becomes a quiet line and the counters move", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    expect(screen.getByText("Ofis onayı bekliyor")).toBeTruthy();
    fireEvent.click(within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Onayla" }));
    const soru = await screen.findByText("Bu hesabın sonuçlarını ofis olarak onaylıyor musunuz?");
    expect(ayar(t, "ofisOnay")).toBeUndefined();
    await act(async () => {
      fireEvent.click(within(soru.closest("[role=dialog]") as HTMLElement).getByRole("button", { name: "Evet, onayla" }));
    });
    await waitFor(() => expect((ayar(t, "ofisOnay") as Record<string, { kim: string }>).yillikizin?.kim).toBe("AY"));
    await waitFor(() => expect((ayar(t, "ofisOnayGecmis") as { id: string; ne: string }[])[0]).toMatchObject({ id: "yillikizin", ne: "onay" }));
    expect(screen.queryByText("Ofis onayı bekliyor")).toBeNull();
    expect(screen.getByText(/^Ofis onayladı · \d{2}\.\d{2}\.\d{4}$/)).toBeTruthy();
    expect(within(p).getAllByText(/1 onaylandı · \d+ bekliyor/).length).toBe(1);
    expect(within(satir(p, "Yıllık izin ücreti")).getByText(/^Onaylandı · /)).toBeTruthy();
  });

  it("Geri al returns the row to Bekliyor, brings the capsule back and keeps both history lines", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    fireEvent.click(within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Onayla" }));
    await act(async () => {
      fireEvent.click(within((await screen.findByText("Bu hesabın sonuçlarını ofis olarak onaylıyor musunuz?")).closest("[role=dialog]") as HTMLElement).getByRole("button", { name: "Evet, onayla" }));
    });
    await waitFor(() => within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Geri al" }));
    await act(async () => {
      fireEvent.click(within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Geri al" }));
    });
    await waitFor(() => expect(ayar(t, "ofisOnay")).toEqual({}));
    expect(screen.getByText("Ofis onayı bekliyor")).toBeTruthy();
    expect((ayar(t, "ofisOnayGecmis") as { ne: string }[]).map((x) => x.ne)).toEqual(["onay", "geri"]);
    expect(within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Onayla" })).toBeTruthy();
  });

  it("a row that needs an official figure cannot be approved until it is entered", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    const k = satir(p, "Kıdem tazminatı");
    expect(within(k).getByText(/Önce Resmî tablolar'a rakamı girin/)).toBeTruthy();
    expect(within(k).getByRole("link", { name: "Resmî tablolar'ı aç" })).toBeTruthy();
    expect((within(k).getByRole("button", { name: "Onayla" }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Onayla" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("search narrows the list and 'Yalnız bekleyenler' hides approved rows", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    fireEvent.change(within(p).getByRole("searchbox", { name: "Hesap ara" }), { target: { value: "yıllık izin" } });
    expect(within(p).getByText("Yıllık izin ücreti")).toBeTruthy();
    expect(within(p).queryByText("Kıdem tazminatı")).toBeNull();
    fireEvent.change(within(p).getByRole("searchbox", { name: "Hesap ara" }), { target: { value: "zzzz" } });
    expect(within(p).getByText("Bu aramayla eşleşen hesap yok.")).toBeTruthy();
    fireEvent.change(within(p).getByRole("searchbox", { name: "Hesap ara" }), { target: { value: "yıllık izin" } });
    fireEvent.click(within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Onayla" }));
    await act(async () => {
      fireEvent.click(within((await screen.findByText("Bu hesabın sonuçlarını ofis olarak onaylıyor musunuz?")).closest("[role=dialog]") as HTMLElement).getByRole("button", { name: "Evet, onayla" }));
    });
    await waitFor(() => within(satir(p, "Yıllık izin ücreti")).getByRole("button", { name: "Geri al" }));
    fireEvent.click(within(p).getByRole("switch", { name: "Yalnız bekleyenler" }));
    expect(within(p).queryByText("Yıllık izin ücreti")).toBeNull();
  });

  it("a person who is not a yönetici can read the list but has no Onayla or Geri al", async () => {
    const t = await hazir(false);
    const p = await ac(t);
    expect(within(p).getByText("Yıllık izin ücreti")).toBeTruthy();
    expect(within(p).queryByRole("button", { name: "Onayla" })).toBeNull();
    expect(within(p).queryByRole("button", { name: "Geri al" })).toBeNull();
  });
});
