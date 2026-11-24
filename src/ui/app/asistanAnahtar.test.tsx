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

describe("Anahtarım, any provider", () => {
  function kasaKur(yonetici: boolean) {
    const cagri: string[] = [];
    let kendi: { saglayici: string; model: string; son4: string; tarih: string } | null = null;
    const kasa: AnahtarKasasi = {
      durum: async () => ({ ok: true, deger: { kendi, ofis: null, yonetici, saglayicilar: [{ id: "anthropic", ad: "Anthropic (Claude)" }, { id: "nvidia", ad: "NVIDIA" }, { id: "openai", ad: "OpenAI" }, { id: "diger", ad: "Başka (adresini yazın)" }] } }),
      koy: async (a, k, se) => {
        cagri.push(`koy:${k}:${se?.saglayici ?? "tanı"}`);
        if (k === "kendi") kendi = { saglayici: se?.saglayici ?? "nvidia", model: "", son4: a.slice(-4), tarih: "2026-11-24" };
        return { ok: true, deger: kendi };
      },
      sil: async (k) => {
        cagri.push(`sil:${k}`);
        kendi = null;
        return { ok: true, deger: undefined };
      },
      modeller: async () => (kendi ? { ok: true, deger: { saglayici: "nvidia", varsayilan: "", modeller: ["meta/llama-a", "meta/llama-b"], eforlar: ["low", "medium", "high"] } } : { ok: false, kod: "anahtar_yok" }),
      dene: async (se) => (cagri.push(`dene:${se.model ?? "-"}:${se.efor ?? "-"}`), { ok: true, deger: { model: se.model ?? "" } }),
    };
    return { kasa, cagri };
  }

  it("pick the provider, save the key once, then choose model and effort from dropdowns and test them", async () => {
    const { kasa, cagri } = kasaKur(false);
    const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Anahtarim />
      </OturumSaglayici>,
    );
    expect(await screen.findByText(/Yok\. Ofis anahtarı varsa o kullanılır\./)).toBeTruthy();
    const saglayici = (await screen.findByLabelText("Anahtarım sağlayıcısı")) as HTMLSelectElement;
    await waitFor(() => expect([...saglayici.options].map((o) => o.text)).toEqual(["Sağlayıcı: anahtardan tanı", "Anthropic (Claude)", "NVIDIA", "OpenAI"]));
    fireEvent.change(saglayici, { target: { value: "nvidia" } });
    const alan = screen.getByLabelText("Anahtarım") as HTMLInputElement;
    expect(alan.type).toBe("password");
    fireEvent.change(alan, { target: { value: "nvapi-deneme-anahtari-000000002-WXYZ" } });
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Kaydet" })[0] as HTMLElement);
    });
    expect(await screen.findByText(/Kayıtlı · NVIDIA · sonu …WXYZ/)).toBeTruthy();
    expect(alan.value).toBe("");
    expect(document.body.textContent).not.toContain("deneme-anahtari");

    // the provider's own models appear; the choice is kept by the session
    const model = (await screen.findByLabelText("Model")) as HTMLSelectElement;
    expect([...model.options].map((o) => o.value)).toEqual(["", "meta/llama-a", "meta/llama-b"]);
    await act(async () => {
      fireEvent.change(model, { target: { value: "meta/llama-b" } });
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Efor"), { target: { value: "low" } });
    });
    expect(t.oturum.al().modelSecimi).toEqual({ model: "meta/llama-b", efor: "low" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Dene" }));
    });
    expect(await screen.findByText(/Çalışıyor · meta\/llama-b/)).toBeTruthy();
    expect(cagri).toEqual(["koy:kendi:nvidia", "dene:meta/llama-b:low"]);
    // a member cannot set the office key, and cannot point the relay at another address
    expect(screen.queryByLabelText("Ofis anahtarı")).toBeNull();
    expect(screen.getByText(/Yönetici belirler\./)).toBeTruthy();
  });

  it("an owner also gets the office key field and the 'another address' provider", async () => {
    const { kasa } = kasaKur(true);
    const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Anahtarim />
      </OturumSaglayici>,
    );
    expect(await screen.findByLabelText("Ofis anahtarı")).toBeTruthy();
    const s = screen.getByLabelText("Ofis anahtarı sağlayıcısı") as HTMLSelectElement;
    await waitFor(() => expect([...s.options].some((o) => o.value === "diger")).toBe(true));
    fireEvent.change(s, { target: { value: "diger" } });
    expect(await screen.findByLabelText("Sağlayıcı adresi")).toBeTruthy();
  });
});
