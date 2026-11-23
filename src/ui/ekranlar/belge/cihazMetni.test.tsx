// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { mesajEkle, sohbetDeposu, sohbetOku } from "./sohbetDurum";
import { taslakAc, taslaklarOku, taslakDeposu, taslaklariTemizle } from "./taslakDurum";

const GUN = 86_400_000;
const SIMDI = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#ayarlar";
  taslaklariTemizle();
  sohbetDeposu.temizle();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const KAGIT = { tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" } as const;

describe("chat store", () => {
  it("drops messages older than 30 days and keeps newer ones", () => {
    mesajEkle("ben", "eski", SIMDI.getTime() - 31 * GUN);
    mesajEkle("ben", "yeni", SIMDI.getTime() - 1 * GUN);
    expect(sohbetDeposu.yasliTemizle(SIMDI, 30)).toBe(1);
    expect(sohbetOku().map((m) => m.metin)).toEqual(["yeni"]);
  });
  it("empties on request and reports the count", () => {
    mesajEkle("ben", "a", SIMDI.getTime());
    mesajEkle("model", "b", SIMDI.getTime());
    expect(sohbetDeposu.temizle()).toBe(2);
    expect(sohbetOku()).toEqual([]);
  });
});

describe("draft store", () => {
  it("drops a draft opened more than 30 days ago and keeps a recent one", () => {
    taslakAc(KAGIT, "Şablonsuz", "eski", new Date(SIMDI.getTime() - 31 * GUN).toISOString(), "AY");
    const yeni = taslakAc(KAGIT, "Şablonsuz", "yeni", new Date(SIMDI.getTime() - 2 * GUN).toISOString(), "AY");
    expect(taslakDeposu.yasliTemizle(SIMDI, 30)).toBe(1);
    expect(taslaklarOku().map((t) => t.id)).toEqual([yeni.id]);
  });
  it("empties every draft on request and reports the count", () => {
    taslakAc(KAGIT, "Şablonsuz", "a", SIMDI.toISOString(), "AY");
    taslakAc(KAGIT, "Şablonsuz", "b", SIMDI.toISOString(), "AY");
    expect(taslakDeposu.temizle()).toBe(2);
    expect(taslaklarOku()).toEqual([]);
  });
});

describe("Çıkış in the shell", () => {
  it("clears the chat, forgets the person on this device and starts the gate again", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    mesajEkle("ben", "gizli soru", Date.now());
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date()} />
      </OturumSaglayici>,
    );
    await waitFor(() => expect(t.oturum.al().acilis).not.toBeNull());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Çıkış" }));
    });
    await waitFor(() => expect(t.oturum.al().profil).toBeNull());
    expect(sohbetOku()).toEqual([]);
    expect(t.oturum.al()).toMatchObject({ magaza: null, asama: "bos" });
    expect(await t.depo.oku("profil")).toEqual({ ok: true, deger: null });
    expect(await screen.findByText("Nasıl açalım?")).toBeTruthy();
  });
});
