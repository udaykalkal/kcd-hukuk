// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { odakla, sec } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

type Model = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["model"]>;

const KARAR = (n: number): KararOzeti => ({ kimlik: `k${n}`, kaynak: "yargitay", mahkeme: "Yargıtay 9. Hukuk Dairesi", esas: `2023/${n}`, karar: `2024/${n * 2}`, tarih: "2024-03-12", parca: "İşçinin fazla çalışma ücreti tanık beyanıyla ispatlanır.", uzunluk: 100 });
const plugVeren = (liste: KararOzeti[] | "kapali"): IctihatPlug => ({ ara: async () => (liste === "kapali" ? { ok: false, kod: "ictihat_ulasilamiyor" } : { ok: true, deger: liste }) }) as unknown as IctihatPlug;

function Bagli({ id, plug }: { id: string; plug?: IctihatPlug }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo }} {...(plug ? { ictihat: plug } : {})} />;
}

async function modelli(sample: Model["sample"]) {
  const t = sahteOturum({ model: { sample } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t.oturum;
}

function ac(oturum: Awaited<ReturnType<typeof modelli>> | null, plug?: IctihatPlug) {
  const t = taslakMetinden("Cevap dilekçesi", "Cevap dilekçesi\n\nDavacı 12.500,00 TL ödedi.\n\nSüre geçmiştir.", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  const g = <Bagli id={t.id} {...(plug ? { plug } : {})} />;
  render(oturum ? <OturumSaglayici oturum={oturum}>{g}</OturumSaglayici> : g);
  return t.id;
}

const metinler = (id: string) => (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);
const dugme = (ad: string) => screen.getByRole("button", { name: ad });
const json = (surumler: string[]) => JSON.stringify({ surumler });

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
  vi.restoreAllMocks();
});

describe("Agent bar: more actions", () => {
  it("is not there without a model", () => {
    ac(null);
    expect(screen.queryByRole("group", { name: "Agent işi" })).toBeNull();
  });

  it("works on a draft that was never saved: the bar is there, and nothing is written to Drive or the draft's Drive link", async () => {
    const o = await modelli(async () => ({ text: json([]), model: "sahte-model" }));
    const id = ac(o);
    expect(taslakBul(id)?.drive).toBeUndefined();
    const grup = screen.getByRole("group", { name: "Agent işi" });
    expect(within(grup).getAllByRole("button").map((b) => b.textContent)).toEqual(["İddiayı güçlendir", "Karşı tarafa cevap", "Taslağı gözden geçir"]);
    fireEvent.click(dugme("Taslağı gözden geçir"));
    await act(async () => {
      fireEvent.click(dugme("Gözden geçir"));
    });
    expect(taslakBul(id)?.drive).toBeUndefined();
  });
});

describe("İddiayı güçlendir", () => {
  it("says 'İçtihat kapalı; önce açın.' and sends nothing when the search is not there", async () => {
    const sample = vi.fn(async () => ({ text: json(["x"]), model: "m" }));
    const o = await modelli(sample);
    ac(o, plugVeren("kapali"));
    sec(1, 0, 1, 20);
    fireEvent.click(dugme("İddiayı güçlendir"));
    await act(async () => {
      fireEvent.click(dugme("Emsal kararları bul"));
    });
    expect(await screen.findByText("İçtihat kapalı; önce açın.")).toBeTruthy();
    expect(sample).not.toHaveBeenCalled();
  });

  it("finds decisions, shows them as chips with the data note, sends the guard and künyes, refuses an invented figure, applies and undoes", async () => {
    const istemler: string[] = [];
    const o = await modelli(async (istem) => {
      istemler.push(istem);
      return { text: json(["Davacı 12.500,00 TL ödemiştir (Yargıtay 9. HD, 12.03.2024, E. 2023/1, K. 2024/2).", "Davacı 99.000,00 TL ödemiştir (Yargıtay 9. HD, 12.03.2024, E. 2023/1, K. 2024/2)."]), model: "sahte-model" };
    });
    const id = ac(o, plugVeren([KARAR(1), KARAR(2)]));
    sec(1, 0, 1, 32);
    fireEvent.click(dugme("İddiayı güçlendir"));
    await act(async () => {
      fireEvent.click(dugme("Emsal kararları bul"));
    });
    const chips = await screen.findByRole("group", { name: "Kullanılacak kararlar" });
    expect(within(chips).getAllByRole("button")).toHaveLength(2);
    expect(within(chips).getAllByRole("button")[0]?.textContent).toContain("E. 2023/1, K. 2024/2");
    expect(screen.getByText("Seçili metin ve 2 karar özeti gönderilir.")).toBeTruthy();
    fireEvent.click(within(chips).getAllByRole("button")[1] as HTMLElement);
    expect(screen.getByText("Seçili metin ve 1 karar özeti gönderilir.")).toBeTruthy();
    expect(istemler).toHaveLength(0);
    await act(async () => {
      fireEvent.click(dugme("Güçlendirilmiş sürümleri iste"));
    });
    await screen.findByText("Öneri 1 · sahte-model");
    expect(istemler[0]).toContain("KURAL:");
    expect(istemler[0]).toContain("Yargıtay 9. HD, 12.03.2024, E. 2023/1, K. 2024/2");
    expect(istemler[0]).toContain("Davacı 12.500,00 TL ödedi.");
    expect(istemler[0]).not.toContain("E. 2023/2");
    // the version with the invented amount is not shown
    expect(screen.queryByText(/99\.000,00/)).toBeNull();
    expect(screen.getByText(/1 öneri kaynakta olmayan bilgi/)).toBeTruthy();
    expect(metinler(id)[1]).toBe("Davacı 12.500,00 TL ödedi.");
    await act(async () => {
      fireEvent.click(dugme("Uygula"));
    });
    expect(metinler(id)[1]).toContain("Yargıtay 9. HD, 12.03.2024, E. 2023/1, K. 2024/2");
    expect(taslakBul(id)?.surumler[0]?.ne).toBe("Agent: iddia güçlendirildi");
    fireEvent.click(within(screen.getByLabelText("Agent işleri")).getByRole("button", { name: "Geri al" }));
    expect(metinler(id)[1]).toBe("Davacı 12.500,00 TL ödedi.");
  });

  it("shows no version and says why when the model invents every figure", async () => {
    const o = await modelli(async () => ({ text: json(["Davacı 77.000,00 TL ödedi."]), model: "m" }));
    ac(o, plugVeren([KARAR(1)]));
    odakla("Davacı 12.500,00");
    fireEvent.click(dugme("İddiayı güçlendir"));
    await act(async () => {
      fireEvent.click(dugme("Emsal kararları bul"));
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Güçlendirilmiş sürümleri iste" }));
    });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("hiçbiri gösterilmedi");
    expect(screen.queryByRole("button", { name: "Uygula" })).toBeNull();
  });
});

describe("Karşı tarafa cevap", () => {
  it("sends the other side's paragraph and the draft, and adds the reply as a new paragraph after the caret", async () => {
    const istemler: string[] = [];
    const o = await modelli(async (istem) => {
      istemler.push(istem);
      return { text: json(["Davacı 12.500,00 TL ödemiştir; bu nedenle itiraz yerindedir."]), model: "m" };
    });
    const id = ac(o);
    odakla("Davacı 12.500,00");
    fireEvent.click(dugme("Karşı tarafa cevap"));
    fireEvent.change(screen.getByLabelText("Karşı tarafın paragrafı"), { target: { value: "Davalı borcu ödediğini ileri sürmektedir." } });
    expect(screen.getByText("Karşı tarafın paragrafı ve taslağın metni gönderilir.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(dugme("Cevap paragrafı yaz"));
    });
    await screen.findByText("Öneri 1 · m");
    expect(istemler[0]).toContain("KURAL:");
    expect(istemler[0]).toContain("Davalı borcu ödediğini ileri sürmektedir.");
    expect(istemler[0]).toContain("Süre geçmiştir.");
    await act(async () => {
      fireEvent.click(dugme("Uygula"));
    });
    expect(metinler(id).join("|")).toContain("itiraz yerindedir");
    expect(metinler(id)).toContain("Süre geçmiştir.");
    expect(metinler(id)).toContain("Davacı 12.500,00 TL ödedi.");
  });
});

describe("Taslağı gözden geçir", () => {
  it("sends the whole draft, lists observations without touching the text, and an observation jumps to its paragraph", async () => {
    const istemler: string[] = [];
    const o = await modelli(async (istem) => {
      istemler.push(istem);
      return { text: JSON.stringify({ gozlemler: [{ tur: "eksik", metin: "Sonuç ve istem bölümü yok.", paragraf: 0 }, { tur: "dayanaksiz", metin: "Süre iddiası dayanaksız.", paragraf: 3 }] }), model: "m" };
    });
    const id = ac(o);
    const once = metinler(id);
    fireEvent.click(dugme("Taslağı gözden geçir"));
    expect(screen.getByText("Taslağın tamamı gönderilir.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(dugme("Gözden geçir"));
    });
    const liste = await screen.findByRole("list", { name: "Gözlemler" });
    expect(istemler[0]).toContain("[2] Davacı 12.500,00 TL ödedi.");
    expect(istemler[0]).toContain("[3] Süre geçmiştir.");
    expect(istemler[0]).toContain("KURAL:");
    expect(within(liste).getAllByRole("listitem")).toHaveLength(2);
    expect(within(liste).getAllByRole("button")).toHaveLength(1);
    fireEvent.click(within(liste).getByRole("button", { name: /Süre iddiası dayanaksız/ }));
    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());
    expect(metinler(id)).toEqual(once);
  });
});
