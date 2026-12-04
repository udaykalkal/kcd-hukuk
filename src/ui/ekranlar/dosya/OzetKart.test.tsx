// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
type ClaudeHost = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["model"]>;
import { OzetKart } from "./OzetKart";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(model?: ClaudeHost): Promise<SahteOturum> {
  const t = sahteOturum(model ? { model } : {});
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

async function yaz(t: SahteOturum, metin: string) {
  render(
    <OturumSaglayici oturum={t.oturum}>
      <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={new Date("2026-11-24T07:00:00Z")} />
    </OturumSaglayici>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Elle yaz" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Dava özeti" }), { target: { value: metin } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
  });
}

describe("Dava özeti: what the card says after Kaydet (result contract)", () => {
  it("a saved summary is shown as saved, with no waiting line", async () => {
    const t = await hazir();
    await yaz(t, "Dava devam ediyor.");
    await waitFor(() => expect(screen.getByText("Dava devam ediyor.")).toBeTruthy());
    expect(screen.queryByText(/kaydedilmeyi bekliyor/i)).toBeNull();
  });

  it("a save that only waits on the list says 'kaydedilmeyi bekliyor' and never shows the text as saved", async () => {
    const t = await hazir();
    t.hava.yazHatasi = true;
    await yaz(t, "Dava devam ediyor.");
    await waitFor(() => expect(screen.getByText(/kaydedilmeyi bekliyor/i)).toBeTruthy());
    expect(t.oturum.al().bekleyen).toHaveLength(1);
    // it is not signed with the person and the day as a saved summary is
    expect(document.body.textContent).not.toContain("24.11.2026");
    expect(screen.queryByText("Kaydedildi.")).toBeNull();
  });
});

describe("the card is named after the kind of file (2.9)", () => {
  it.each([["dava", "Dava özeti"], ["icra", "Takip özeti"], ["sorusturma", "Soruşturma özeti"], ["arabuluculuk", "Arabuluculuk özeti"]] as const)("%s → %s", async (tur, baslik) => {
    const t = await hazir();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={new Date("2026-11-24T07:00:00Z")} tur={tur} />
      </OturumSaglayici>,
    );
    expect(screen.getByRole("region", { name: baslik })).toBeTruthy();
  });
});

const AN = new Date("2026-11-24T07:00:00Z");

async function ozetiYaz(model: ClaudeHost) {
  const t = await hazir(model);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={AN} />
    </OturumSaglayici>,
  );
  await act(async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Özeti yaz" }));
  });
  return t;
}

describe("Özeti yaz uses the assistant's own door (18-C-01)", () => {
  it("the card has no model picker of its own", async () => {
    const t = await hazir({ sample: async () => ({ text: "x", model: "sahte" }) });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={AN} />
      </OturumSaglayici>,
    );
    await screen.findByRole("button", { name: "Özeti yaz" });
    expect(document.body.textContent).not.toContain("Yapay zekâ modeli");
    expect(document.querySelector("select")).toBeNull();
    expect(document.querySelector(".mm-alt")).toBeNull();
  });

  it("a refused key shows the shared error card, writes nothing and leaves the card as it was", async () => {
    await ozetiYaz({ sample: async () => { throw new Error("anahtar_red"); } });
    const kart = await screen.findByRole("alert");
    expect(kart.textContent).toMatch(/Anahtar|model/i);
    expect(screen.queryByRole("textbox", { name: "Dava özeti" })).toBeNull();
    expect(screen.getByText("Bu dosya için özet yazılmadı.")).toBeTruthy();
  });

  it("a draft lands in the box only, with the shared answer line and no program word; nothing is saved by it", async () => {
    const t = await ozetiYaz({ sample: async () => ({ text: "Uyuşmazlık kira alacağıdır.", model: "sahte" }) });
    const kutu = (await screen.findByRole("textbox", { name: "Dava özeti" })) as HTMLTextAreaElement;
    expect(kutu.value).toBe("Uyuşmazlık kira alacağıdır.");
    expect(document.body.textContent).toMatch(/Yalnız dosya bilgilerine bakıldı · \d+ sn/);
    expect(document.querySelectorAll(".as2-alt.as2-sessiz")).toHaveLength(1); // the shared answer line (YanitSatiri)
    expect(document.body.textContent).not.toMatch(/Agent/);
    expect(t.oturum.al().bekleyen).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.getByText("Bu dosya için özet yazılmadı.")).toBeTruthy();
  });
});

describe("the summary asks the folder once and sends the turn's effort (18-C-03)", () => {
  const oge = (id: string): { id: string; ad: string; tur: "dosya"; mime: string; boyut: number; degisti: string } => ({ id, ad: `${id}.pdf`, tur: "dosya", mime: "application/pdf", boyut: 10, degisti: "2026-11-20T10:00:00Z" });
  async function klasorlu() {
    const listelenen: string[] = [];
    const secenekler: { effort?: string }[] = [];
    const t = sahteOturum({
      model: { sample: async (_i: string, secenek: { effort?: string }) => (secenekler.push(secenek), { text: "Özet.", model: "sahte" }) },
      belgeler: {
        kokler: async () => ({ ok: true, deger: [] }),
        liste: async (k: string) => (listelenen.push(k), { ok: true, deger: { klasor: { id: k, ad: "K", ust: null, kok: { id: k, ad: "Kök", rol: "dosya", buro: "", yazma: true } }, ogeler: [oge("a"), oge("b")] } }),
        ara: async () => ({ ok: true, deger: [] }),
        metin: async (id: string) => ({ ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
      },
    });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    render(<OturumSaglayici oturum={t.oturum}><OzetKart dosyaNo="D-0001" klasor="klasor1" okunan={null} simdi={AN} /></OturumSaglayici>);
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Özeti yaz" })); });
    await screen.findByRole("textbox", { name: "Dava özeti" });
    return { listelenen, secenekler };
  }

  it("lists the folder once and the request carries the effort turKur chose for the summary", async () => {
    const { listelenen, secenekler } = await klasorlu();
    expect(listelenen).toEqual(["klasor1"]);
    expect(secenekler[0]?.effort).toBe("high");
  });

  it("with no folder the card behaves as before: the question still goes", async () => {
    await ozetiYaz({ sample: async () => ({ text: "Özet.", model: "sahte" }) });
    expect(((await screen.findByRole("textbox", { name: "Dava özeti" })) as HTMLTextAreaElement).value).toBe("Özet.");
  });
});

describe("19-UA-14 the summary draft's line says who answered", () => {
  it("a backup model's draft says its role and 'yedek model'; with no word from the relay the line has no role", async () => {
    const t = await hazir({ sample: async () => ({ text: "Özet.", model: "sahte" }) });
    t.oturum.yanitRolu = () => ({ model: "m2", rolAdi: "Ayrıntılı", yedek: true });
    render(<OturumSaglayici oturum={t.oturum}><OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={AN} /></OturumSaglayici>);
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Özeti yaz" })); });
    await screen.findByRole("textbox", { name: "Dava özeti" });
    expect(document.body.textContent).toMatch(/Ayrıntılı · yedek model · \d+ sn/);
    cleanup();
    const t2 = await hazir({ sample: async () => ({ text: "Özet.", model: "sahte" }) });
    t2.oturum.yanitRolu = () => null;
    render(<OturumSaglayici oturum={t2.oturum}><OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={AN} /></OturumSaglayici>);
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Özeti yaz" })); });
    await screen.findByRole("textbox", { name: "Dava özeti" });
    expect(document.body.textContent).not.toMatch(/yedek model/);
  });
});

describe("2.24: one unreadable file in the folder", () => {
  it("is named first; 'Okunanlarla devam et' writes the summary from the rest and says what was left out", async () => {
    const oge = (id: string) => ({ id, ad: `${id}.pdf`, tur: "dosya" as const, mime: "application/pdf", boyut: 10, degisti: "2026-11-20T10:00:00Z" });
    const istemler: string[] = [];
    const t = sahteOturum({
      model: { sample: async (i: string) => (istemler.push(i), { text: "Özet.", model: "sahte" }) },
      belgeler: {
        kokler: async () => ({ ok: true, deger: [] }),
        liste: async (k: string) => ({ ok: true, deger: { klasor: { id: k, ad: "K", ust: null, kok: { id: k, ad: "Kök", rol: "dosya", buro: "", yazma: true } }, ogeler: [oge("a"), oge("b")] } }),
        ara: async () => ({ ok: true, deger: [] }),
        metin: async (id: string) => (id === "b" ? { ok: false, kod: "belge_metinsiz" } : { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
      },
    });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    render(<OturumSaglayici oturum={t.oturum}><OzetKart dosyaNo="D-0001" klasor="klasor1" okunan={null} simdi={AN} /></OturumSaglayici>);
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Özeti yaz" })); });
    expect(await screen.findByText(/okunamadı; istek gönderilmedi: b\.pdf/)).toBeTruthy();
    expect(istemler).toHaveLength(0);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Okunanlarla devam et" })); });
    expect(((await screen.findByRole("textbox", { name: "Dava özeti" })) as HTMLTextAreaElement).value).toBe("Özet.");
    expect(screen.getByText("Okunamadı, yanıta girmedi: b.pdf")).toBeTruthy();
    expect(istemler).toHaveLength(1);
  });
});
