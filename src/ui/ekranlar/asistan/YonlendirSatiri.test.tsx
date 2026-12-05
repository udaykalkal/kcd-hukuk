// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ictihatSahte } from "../../../servis/ictihat";
import { ictihatIstegiAl } from "../hukuk/ictihatIstegi";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { AsistanKonusma } from "./AsistanKonusma";
import { yonlendirmeEylemi } from "./yonlendirme";

const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
  location.hash = "#asistan";
  ictihatIstegiAl();
});
afterEach(cleanup);

async function kur() {
  const istemler: string[] = [];
  const t = sahteOturum({ model: { sample: async (i: string) => (istemler.push(i), { text: "Cevap metni", model: "sahte" }) }, kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <AsistanKonusma simdi={AN} onBelgeAc={() => undefined} ictihat={ictihatSahte()} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return istemler;
}

async function sor(yazi: string) {
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: yazi } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
  await screen.findByText("Cevap metni");
}

describe("under an answer, the safer place (2.34)", () => {
  it("a decision asked for on the Asistan page: says no search ran and opens İçtihat with the topic", async () => {
    await kur();
    await sor("Kira tespit davasında emsal karar bul");
    expect(screen.getByText(/İçtihat araması yapılmadı/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İçtihat'ta ara" }));
    expect(location.hash).toBe("#hukuk?s=ictihat");
    // the topic goes along in memory, never in the address
    expect(ictihatIstegiAl()).toBe("Kira tespit davasında");
    expect(ictihatIstegiAl()).toBeNull();
  });

  it("without İçtihat there is nothing to offer; with a search of its own the conversation uses it", () => {
    expect(yonlendirmeEylemi({ tur: "ictihat", konu: "kira" }, { ictihatVar: false })).toBeUndefined();
    const acilan: string[] = [];
    const e = yonlendirmeEylemi({ tur: "ictihat", konu: "kira" }, { ictihatVar: true, burada: (k) => acilan.push(k) });
    if (!e || !("onAc" in e)) throw new Error("komut yok");
    e.onAc();
    expect(acilan).toEqual(["kira"]);
    expect(location.hash).toBe("#asistan");
  });

  it("in a file the calculator opens with the file; a name is never said twice", () => {
    const adres = (id: string) => yonlendirmeEylemi({ tur: "hesap", id }, { ictihatVar: false, dosyaNo: "D-0001" });
    expect(adres("kidem")).toMatchObject({ ad: "Kıdem tazminatı hesabını aç", adres: "#hukuk?s=hesap&modul=kidem&dosya=D-0001" });
    expect(adres("icra-dosya")).toMatchObject({ ad: "İcra dosya hesabını aç" });
    expect(adres("iscilik-paketi")).toMatchObject({ ad: "İşçilik alacakları paketini aç" });
    expect(yonlendirmeEylemi({ tur: "sure" }, { ictihatVar: false, dosyaNo: "D-0001" })).toMatchObject({ adres: "#hukuk?dosya=D-0001" });
  });

  it("a sum asked for: the calculator of that sum", async () => {
    await kur();
    await sor("kıdem tazminatını hesapla");
    expect(screen.getByText(/programın hesabı değil/)).toBeTruthy();
    const bag = screen.getByRole("link", { name: "Kıdem tazminatı hesabını aç" });
    expect(bag.getAttribute("href")).toBe("#hukuk?s=hesap&modul=kidem");
  });

  it("a last day asked for: the deadline calculation", async () => {
    await kur();
    await sor("15 gün sonra son gün ne olur");
    expect(screen.getByRole("link", { name: "Süre hesabını aç" }).getAttribute("href")).toBe("#hukuk");
  });

  it("an ordinary question gets no extra line, and the question itself still goes to the model", async () => {
    const istemler = await kur();
    await sor("Kira alacaklarında zamanaşımı süresi kaç yıldır?");
    await waitFor(() => expect(istemler.length).toBe(1));
    expect(document.querySelector(".as-yonlendir")).toBeNull();
  });
});
