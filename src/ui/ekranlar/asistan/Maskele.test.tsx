// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { DosyaSayfa } from "../dosya/Dosya";
import { AsistanKonusma } from "./AsistanKonusma";

const AN = new Date("2026-12-05T09:00:00Z");
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

describe("2.35 Y4: /maskele only activates inside a file", () => {
  it("on the Asistan page (no file), choosing or typing /maskele shows no chip, displays the exact notice, and sends nothing", async () => {
    const istemler: string[] = [];
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i) => (istemler.push(i), { text: "Yanıt", model: "sahte" }) } });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    render(
      <OturumSaglayici oturum={t.oturum}>
        <AsistanKonusma simdi={AN} onBelgeAc={() => undefined} />
      </OturumSaglayici>,
    );
    await act(async () => { await t.oturum.ac(); });
    const kutu = (await screen.findByLabelText("Asistana yazın")) as HTMLTextAreaElement;

    // choosing /maskele from the slash menu
    fireEvent.change(kutu, { target: { value: "/maskele" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    expect(screen.getByText("Burada gizlenecek taraf adı yok. Taraf adları, bir dosyanın içindeki sohbette /maskele ile gizlenir.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Maskelemeyi kapat" })).toBeNull();
    expect(istemler).toHaveLength(0);

    // typing /maskele and clicking Gönder (menu dismissed with Escape)
    fireEvent.change(kutu, { target: { value: "/maskele" } });
    fireEvent.keyDown(kutu, { key: "Escape" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    expect(screen.getByText("Burada gizlenecek taraf adı yok. Taraf adları, bir dosyanın içindeki sohbette /maskele ile gizlenir.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Maskelemeyi kapat" })).toBeNull();
    expect(istemler).toHaveLength(0);
  });

  it("inside a file, /maskele adds the chip and hides made-up party names from the prompt", async () => {
    const istemler: string[] = [];
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i) => (istemler.push(i), { text: "Yanıt", model: "sahte" }) } });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    const okuma: OfisIzgara = {
      davalar: [DAVA, ["D-0001", "Kira alacağı", "Derdest", "", "", "Kurgu İnşaat A.Ş.", "", "Lodos Atölye A.Ş."]],
      icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [],
    };
    render(
      <OturumSaglayici oturum={t.oturum}>
        <DosyaSayfa no="D-0001" okuma={okuma} simdi={AN} />
      </OturumSaglayici>,
    );
    await act(async () => { await t.oturum.ac(); });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    const kutu = (await screen.findByLabelText("Asistana yazın")) as HTMLTextAreaElement;

    fireEvent.change(kutu, { target: { value: "/maskele" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Kaynaklar" }));
    expect(screen.getByRole("button", { name: "Maskelemeyi kapat" })).toBeTruthy();

    // Kurgu Ltd is D-0001's client in sahteOfis
    fireEvent.change(kutu, { target: { value: "Kurgu Ltd için duruşmada ne söyleyelim?" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await screen.findByText("Yanıt");
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("muvekkil: [TARAF-1]");
    expect(istemler[0]).not.toContain("Kurgu Ltd");
  });
});
