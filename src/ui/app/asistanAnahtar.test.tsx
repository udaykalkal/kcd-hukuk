// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../oturum/isaretci";
import type { AnahtarKasasi } from "../../oturum/oturum";
import { sahteOturum } from "../../oturum/sahteOturum";
import { Anahtarim } from "../ekranlar/ayarlar/Ayarlar";
import { sohbetDeposu } from "../ekranlar/belge/sohbetDurum";
import { OturumSaglayici } from "../kancalar";
import { Kabuk } from "./Kabuk";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
  location.hash = "";
});
afterEach(cleanup);

describe("Asistan on a host that holds the key (Y-50)", () => {
  it("a typed question is sent through the session and the answer is shown; no key is asked on the page", async () => {
    // a stand-in model: the screens may not import the plugs (docs/MIMARI.md §2)
    const istemler: string[] = [];
    const model = { istemler, sample: async (istem: string) => (istemler.push(istem), { text: "Zamanaşımı beş yıldır.", model: "sahte" }) };
    const t = sahteOturum({ kimlik: "ayse@example.test", model });
    await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
    location.hash = "#asistan";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={AN} />
      </OturumSaglayici>,
    );
    await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
    const kutu = await screen.findByLabelText("Asistana yazın");
    expect((kutu as HTMLTextAreaElement).disabled).toBe(false);
    fireEvent.change(kutu, { target: { value: "Kıdem tazminatında zamanaşımı?" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
    });
    expect(await screen.findByText("Zamanaşımı beş yıldır.")).toBeTruthy();
    expect(model.istemler).toHaveLength(1);
    expect(screen.queryByPlaceholderText("Anahtar")).toBeNull();
  });

  it("without a model on the host the box stays shut", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
    location.hash = "#asistan";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={AN} />
      </OturumSaglayici>,
    );
    const kutu = await screen.findByLabelText("Asistana yazın");
    expect((kutu as HTMLTextAreaElement).disabled).toBe(true);
  });
});

describe("Anahtarım", () => {
  function kasaKur(yonetici: boolean) {
    const cagri: string[] = [];
    let kendi: { son4: string; tarih: string } | null = null;
    const kasa: AnahtarKasasi = {
      durum: async () => ({ ok: true, deger: { kendi, ofis: null, yonetici } }),
      koy: async (a, k) => {
        cagri.push(`koy:${k}`);
        if (k === "kendi") kendi = { son4: a.slice(-4), tarih: "2026-11-24" };
        return { ok: true, deger: { son4: a.slice(-4), tarih: "2026-11-24" } };
      },
      sil: async (k) => {
        cagri.push(`sil:${k}`);
        kendi = null;
        return { ok: true, deger: undefined };
      },
    };
    return { kasa, cagri };
  }

  it("saves the key once, then shows only its last four characters; the field is emptied", async () => {
    const { kasa, cagri } = kasaKur(false);
    const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Anahtarim />
      </OturumSaglayici>,
    );
    expect(await screen.findByText(/Yok\. Ofis anahtarı varsa o kullanılır\./)).toBeTruthy();
    const alan = screen.getByLabelText("Anahtarım") as HTMLInputElement;
    expect(alan.type).toBe("password");
    fireEvent.change(alan, { target: { value: "sk-ant-deneme-anahtari-0001-ABCD" } });
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Kaydet" })[0] as HTMLElement);
    });
    expect(await screen.findByText(/sonu …ABCD/)).toBeTruthy();
    expect(alan.value).toBe("");
    expect(document.body.textContent).not.toContain("deneme-anahtari");
    expect(cagri).toEqual(["koy:kendi"]);
    // a member cannot set the office key: there is no field for it
    expect(screen.queryByLabelText("Ofis anahtarı")).toBeNull();
    expect(screen.getByText(/Yönetici belirler\./)).toBeTruthy();
  });

  it("an owner also gets the office key field", async () => {
    const { kasa } = kasaKur(true);
    const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Anahtarim />
      </OturumSaglayici>,
    );
    expect(await screen.findByLabelText("Ofis anahtarı")).toBeTruthy();
  });
});
