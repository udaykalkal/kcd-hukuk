// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../oturum/isaretci";
import { anahtarKasasiSahte } from "../../oturum/sahteAnahtarKasasi";
import { sahteOturum } from "../../oturum/sahteOturum";
import { Anahtarlar } from "../ekranlar/ayarlar/Anahtarlar";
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

const metinde = (r: RegExp | string) => (_: string, el: Element | null) => !!el && (typeof r === "string" ? el.textContent === r : r.test(el.textContent ?? "")) && ![...el.children].some((c) => (typeof r === "string" ? c.textContent === r : r.test(c.textContent ?? ""))); // a meta line is split into spans (2.22)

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

const ANAHTAR_A = "nvapi-deneme-anahtari-000000002-WXYZ";
const ANAHTAR_B = "sk-deneme-anahtari-000000003-QRST";

function ayarKur(secenek: Parameters<typeof sahteOturum>[0]) {
  const t = sahteOturum({ kimlik: "ayse@example.test", ...secenek });
  const ekran = render(
    <OturumSaglayici oturum={t.oturum}>
      <Anahtarlar />
    </OturumSaglayici>,
  );
  return { t, ekran };
}

async function ekle(anahtar: string, ad: string, saglayici: string, dugme = "Anahtar ekle") {
  fireEvent.click(await screen.findByRole("button", { name: dugme }));
  const alan = (await screen.findByLabelText("Anahtar")) as HTMLInputElement;
  fireEvent.change(screen.getByLabelText("Sağlayıcı"), { target: { value: saglayici } });
  if (ad) fireEvent.change(screen.getByLabelText("Ad"), { target: { value: ad } });
  fireEvent.change(alan, { target: { value: anahtar } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
  });
  return alan;
}

describe("Ayarlar › Anahtarlar, several keys", () => {
  it("an unreadable key store is said as such, never as 'no keys'", async () => {
    const kasa = anahtarKasasiSahte({ yonetici: true });
    const durum = kasa.durum;
    kasa.durum = async () => {
      const s = await durum();
      return s.ok ? { ok: true, deger: { ...s.deger, kasaOkunamadi: true } } : s;
    };
    const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Anahtarlar />
      </OturumSaglayici>,
    );
    expect(await screen.findByText("Anahtarlar okunamadı")).toBeTruthy();
    expect(screen.queryByText("Henüz anahtar yok")).toBeNull();
  });

  it("empty states, the fixed note, then add a key in the window: it shows as a row and is never shown again", async () => {
    const { t } = ayarKur({ anahtarlar: {} });
    expect(await screen.findByText("Henüz anahtar yok")).toBeTruthy();
    expect(screen.getByText("Asistan soru göndermez.")).toBeTruthy();
    expect(screen.getByText(/Anahtar bir kez yazılır, sonra kimse göremez/)).toBeTruthy();
    expect(screen.getByText(/ofis anahtarlarını yönetici ekler/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Anahtar ekle" }));
    const alan = (await screen.findByLabelText("Anahtar")) as HTMLInputElement;
    expect(alan.type).toBe("password");
    expect(alan.autocomplete).toBe("off");
    expect((screen.getByLabelText("Ad") as HTMLInputElement).placeholder).toBe("ör. NVIDIA (ofis)");
    const sag = screen.getByLabelText("Sağlayıcı") as HTMLSelectElement;
    expect([...sag.options].map((o) => o.text)).toEqual(["Otomatik tanı", "Tavily (web araması)", "Anthropic (Claude)", "Nvidia", "OpenAI", "Z.AI (GLM)", "Command Code"]);
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    await ekle(ANAHTAR_A, "Benim NVIDIA", "nvidia");
    expect((await screen.findAllByText("Benim NVIDIA")).length).toBeGreaterThan(0);
    expect(screen.getByText(metinde(/^Nvidia · /))).toBeTruthy();
    // 2.21: no date added and no last four characters on the row
    expect(screen.queryByText(/…WXYZ|24\.11\.2026/)).toBeNull();
    expect(screen.queryByLabelText("Anahtar")).toBeNull();
    expect(document.body.textContent).not.toContain("deneme-anahtari");
    expect(JSON.stringify({ ...localStorage })).not.toContain("deneme-anahtari");
    expect(JSON.stringify(t.depo)).not.toContain("deneme-anahtari");
  });

  it("a refusal shows its text under the form and keeps everything typed, the key included", async () => {
    ayarKur({ anahtarlar: { azami: 2, kendi: [{ anahtar: ANAHTAR_A }] } });
    await screen.findAllByRole("button", { name: /işlemleri/ });
    const alan = await ekle(ANAHTAR_A, "Yine", "nvidia");
    expect(await screen.findByText("Bu anahtar zaten ekli.")).toBeTruthy();
    expect(alan.value).toBe(ANAHTAR_A);
    expect((screen.getByLabelText("Ad") as HTMLInputElement).value).toBe("Yine");
    fireEvent.change(alan, { target: { value: ANAHTAR_B } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    });
    expect(screen.queryByLabelText("Anahtar")).toBeNull();
    await ekle("sk-uc-uncu-anahtar-000000004-LMNO", "", "openai");
    expect(await screen.findByText("En çok 2 anahtar eklenebilir. Önce birini kaldırın.")).toBeTruthy();
    expect((screen.getByLabelText("Anahtar") as HTMLInputElement).value).toBe("sk-uc-uncu-anahtar-000000004-LMNO");
  });

  it("Dene tries that key with its own model, Kaldır asks once and removes only that key", async () => {
    const kasa = anahtarKasasiSahte({ kendi: [{ ad: "Birinci", anahtar: ANAHTAR_A }, { ad: "İkinci", saglayici: "openai", anahtar: ANAHTAR_B }] });
    ayarKur({ anahtarKasasi: kasa });
    await screen.findAllByText("İkinci");
    fireEvent.click(screen.getByRole("button", { name: "İkinci işlemleri" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "Dene" }));
    });
    expect(await screen.findByText("Çalışıyor")).toBeTruthy();
    expect(kasa.cagri.at(-1)).toBe("dene:kendi:k2:-");
    fireEvent.click(screen.getByRole("button", { name: "Birinci işlemleri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));
    expect(screen.getByText("Kaldırılsın mı?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.getAllByText("Birinci").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Birinci işlemleri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Evet" }));
    });
    await waitFor(() => expect(screen.queryByText("Birinci")).toBeNull());
    expect(screen.getAllByText("İkinci").length).toBeGreaterThan(0);
    expect(kasa.cagri.at(-1)).toBe("sil:kendi:k1");
  });

  it("office keys: a member sees them read-only, an owner manages them and may name another address", async () => {
    const { ekran } = ayarKur({ anahtarlar: { ofis: [{ ad: "Ofis NVIDIA", anahtar: ANAHTAR_A }] } });
    expect((await screen.findAllByText("Ofis NVIDIA")).length).toBeGreaterThan(0);
    expect(screen.getByText(/ofis anahtarlarını yönetici ekler/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ofis NVIDIA işlemleri/ })).toBeNull();
    // a member's window has no "whose key" choice: personal only
    fireEvent.click(screen.getByRole("button", { name: "Anahtar ekle" }));
    expect(screen.queryByRole("button", { name: "Ofisin" })).toBeNull();
    ekran.unmount();
    cleanup();
    ayarKur({ anahtarlar: { yonetici: true, ofis: [{ ad: "Ofis NVIDIA", anahtar: ANAHTAR_A }] } });
    expect(await screen.findByRole("button", { name: "Ofis NVIDIA işlemleri" })).toBeTruthy();
    expect(screen.queryByText(/ofis anahtarlarını yönetici ekler/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Anahtar ekle" }));
    expect(screen.queryByRole("button", { name: "Ofis anahtarı ekle" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Ofisin" }));
    const s = (await screen.findByLabelText("Sağlayıcı")) as HTMLSelectElement;
    fireEvent.change(s, { target: { value: "diger" } });
    expect(await screen.findByLabelText("Sağlayıcı adresi")).toBeTruthy();
  });

  it("the model row opens a window grouped by key; the choice stores key and model; a removed key falls back once", async () => {
    const { t } = ayarKur({ anahtarlar: { yonetici: true, kendi: [{ ad: "Birinci", anahtar: ANAHTAR_A }, { ad: "İkinci", saglayici: "openai", anahtar: ANAHTAR_B }], ofis: [{ ad: "Ofis", anahtar: "nvapi-ofis-anahtari-000000005-ABCD" }] } });
    const satir = await screen.findByRole("button", { name: /^Model/ });
    // no select, no program talk: the row names the model and opens the window
    expect(screen.queryByRole("group", { name: "Ayrıntı düzeyi" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Model" })).toBeNull();
    fireEvent.click(satir);
    const pencere = await screen.findByRole("dialog", { name: "Model seç" });
    expect(within(pencere).getByRole("region", { name: "Birinci modelleri" })).toBeTruthy();
    expect(within(pencere).getByRole("region", { name: "Ofis modelleri" })).toBeTruthy();
    const ikinci = within(pencere).getByRole("region", { name: "İkinci modelleri" });
    await act(async () => {
      fireEvent.click(within(ikinci).getByRole("button", { name: /^Model B(?!:)/ }));
    });
    expect(t.oturum.al().modelSecimi).toEqual({ model: "model-b", anahtar: "kendi:k2" });
    expect(screen.queryByRole("dialog", { name: "Model seç" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "İkinci işlemleri" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Evet" }));
    });
    expect(await screen.findByText("Seçili anahtar kaldırılmış; Birinci kullanılıyor.")).toBeTruthy();
    expect(t.oturum.al().modelSecimi).toMatchObject({ anahtar: "kendi:k1", model: "model-a" });
  });

  it("a star in the window keeps a favourite for this device", async () => {
    const { t } = ayarKur({ anahtarlar: { kendi: [{ ad: "Birinci", anahtar: ANAHTAR_A }] } });
    await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
    await act(async () => {
      await t.oturum.ac();
    });
    await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
    fireEvent.click(await screen.findByRole("button", { name: /^Model/ }));
    const pencere = await screen.findByRole("dialog", { name: "Model seç" });
    const yildiz = within(pencere).getByRole("button", { name: /Model B: sık kullanılanlara ekle/ });
    fireEvent.click(yildiz);
    expect(within(pencere).getByRole("button", { name: /Model B: sık kullanılanlara çıkar/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("a key whose model list could not be read shows one disabled line", async () => {
    ayarKur({ anahtarlar: { modeller: [], kendi: [{ ad: "Boş", anahtar: ANAHTAR_A }] } });
    fireEvent.click(await screen.findByRole("button", { name: /^Model/ }));
    expect((await screen.findAllByText("Model listesi alınamadı")).length).toBeGreaterThan(0);
  });
});
