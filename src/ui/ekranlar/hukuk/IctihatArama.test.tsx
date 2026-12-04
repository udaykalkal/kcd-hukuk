// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IctihatPlug } from "../../../servis/ictihat";
import { red } from "../../../cekirdek/yanit";
import { uykuOku, uykuYaz } from "../../../servis/ictihatUyku";
import { ictihatSahte } from "../../../servis/ictihat";
import { IctihatArama } from "./IctihatArama";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uykuYaz("bilinmiyor");
});

async function hazir() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  const d = await f.durum();
  return { f, kaynaklar: d.ok ? d.deger : [] };
}

describe("İçtihat search: a slow source", () => {
  it("shows the seconds waited and Vazgeç; Vazgeç aborts the request and a late answer leaves nothing behind", async () => {
    const { f, kaynaklar } = await hazir();
    let sinyal: AbortSignal | undefined;
    let gec: () => void = () => undefined;
    const yavas: IctihatPlug = {
      ...f,
      ara: (i) => {
        sinyal = i.sinyal;
        return new Promise((coz) => { gec = () => void f.ara(i).then(coz); });
      },
    };
    render(<IctihatArama plug={yavas} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const durum = await screen.findByRole("status");
    expect(durum.textContent).toMatch(/Aranıyor… \d+ sn/);
    expect(sinyal?.aborted).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(sinyal?.aborted).toBe(true);
    expect(screen.queryByText("Aranıyor…")).toBeNull();
    expect(screen.getByText("Arama durduruldu.")).toBeTruthy();
    // the service answers after all: the list does not appear
    await act(async () => { gec(); });
    expect(screen.queryByRole("list", { name: "Sonuçlar" })).toBeNull();
    // and the lawyer can search again
    expect((screen.getByRole("button", { name: "Ara" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("İçtihat search: the machine is asleep", () => {
  const SATIR = "Arama hazırlanıyor — yaklaşık 1 dakika";
  async function uyuyan(kacKez: number) {
    const { f, kaynaklar } = await hazir();
    let n = 0;
    const plug: IctihatPlug = { ...f, ara: (i) => (++n <= kacKez ? Promise.resolve(red("ictihat_uyuyor")) : f.ara(i)) };
    return { plug, kaynaklar, cagri: () => n };
  }
  function ara() {
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
  }

  it("shows one calm line, asks again every ten seconds and then shows the results; no technical error", async () => {
    vi.useFakeTimers();
    const { plug, kaynaklar, cagri } = await uyuyan(2);
    render(<IctihatArama plug={plug} kaynaklar={kaynaklar} />);
    ara();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getAllByText(SATIR).length).toBe(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/Aranıyor…/)).toBeNull();
    expect(cagri()).toBe(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(cagri()).toBe(2);
    expect(screen.getAllByText(SATIR).length).toBe(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(cagri()).toBe(3);
    expect(screen.queryByText(SATIR)).toBeNull();
    expect(screen.getByRole("list", { name: "Sonuçlar" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Vazgeç stops the waiting; after three minutes it gives up in plain words", async () => {
    vi.useFakeTimers();
    const a = await uyuyan(99);
    render(<IctihatArama plug={a.plug} kaynaklar={a.kaynaklar} />);
    ara();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(a.cagri()).toBe(1);
    expect(screen.getByText("Arama durduruldu.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(200_000); });
    expect(a.cagri()).toBe(1 + 19);
    expect(screen.getByRole("alert").textContent).toMatch(/Arama henüz hazır değil/);
  });

  it("the heartbeat saying the machine is starting shows the same one line, and it goes when a search succeeds", async () => {
    const { f, kaynaklar } = await hazir();
    uykuYaz("baslatiliyor");
    render(<IctihatArama plug={f} kaynaklar={kaynaklar} />);
    expect(screen.getAllByText(SATIR).length).toBe(1);
    ara();
    expect(await screen.findByRole("list", { name: "Sonuçlar" })).toBeTruthy();
    expect(screen.queryByText(SATIR)).toBeNull();
    expect(uykuOku()).toBe("hazir");
  });

  it("machine off: one clear line with an Aç button instead of an error, and no waiting loop", async () => {
    const { f, kaynaklar } = await hazir();
    uykuYaz("kapali");
    render(<IctihatArama plug={f} kaynaklar={kaynaklar} />);
    expect(screen.getByText(/İçtihat makinesi kapalı/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Aç" })).toBeTruthy();
    expect(screen.queryByText(SATIR)).toBeNull();
  });
});

describe("İçtihat search: the source of each result", () => {
  it("every result card names where the decision comes from", async () => {
    const { f, kaynaklar } = await hazir();
    render(<IctihatArama plug={f} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    expect(liste.querySelector(".ic-koken")?.textContent).toMatch(/Yargıtay|Anayasa Mahkemesi/);
    expect(liste.querySelectorAll(".ic-koken").length).toBe(liste.querySelectorAll("li").length);
  });
});

describe("İçtihat search: a source did not answer (R-9)", () => {
  it("R-9: the results come with a line naming the source that did not answer; every source failed shows the plain refusal", async () => {
    const { f, kaynaklar } = await hazir();
    const eksik: IctihatPlug = { ...f, ara: async (i) => { const r = await f.ara(i); return r.ok ? { ok: true, deger: Object.assign([...r.deger], { basarisiz: ["aym_norm"] }) } : r; } };
    render(<IctihatArama plug={eksik} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect((await screen.findByText(/yanıt vermedi/)).textContent).toMatch(/Bu kaynak yanıt vermedi: .*Sonuçlar eksik olabilir/);
    cleanup();
    const hicbiri: IctihatPlug = { ...f, ara: async () => red("ictihat_kaynak_yok") };
    render(<IctihatArama plug={hicbiri} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect((await screen.findByRole("alert")).textContent).toContain("hiçbiri yanıt vermedi");
  });
});

describe("İçtihat search: the order of the results (2.28)", () => {
  const karar = (kimlik: string, mahkeme: string, tarih: string, puan: number) => ({ kimlik, kaynak: "yargitay", mahkeme, esas: `E-${kimlik}`, karar: `K-${kimlik}`, tarih, puan, parca: `parça ${kimlik}`, uzunluk: 100 });
  const KARARLAR = [karar("a", "13. Hukuk Dairesi", "2015-02-01", 80), karar("b", "Hukuk Genel Kurulu", "2024-06-01", 78), karar("c", "3. Hukuk Dairesi", "2026-10-01", 40)];

  it("asks for more candidates, ranks court and age, offers 'En yeni' and marks a closed chamber", async () => {
    const { f, kaynaklar } = await hazir();
    let limit = 0;
    const plug: IctihatPlug = { ...f, ara: async (i) => { limit = i.limit ?? 0; return { ok: true, deger: KARARLAR }; } };
    render(<IctihatArama plug={plug} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Ara" })); });
    const sira = () => within(screen.getByRole("list", { name: "Sonuçlar" })).getAllByText(/^parça [abc]$/).map((x) => x.textContent!.slice(-1)).join("");
    expect(limit).toBe(30);
    expect(sira()).toBe("bac");
    expect(screen.getByText("3 karar · uygunluk, mahkeme ve yeniliğe göre sıralı")).toBeTruthy();
    expect(screen.getAllByText("Kapatılmış daire")).toHaveLength(1);
    fireEvent.click(screen.getByRole("radio", { name: "En yeni" }));
    expect(sira()).toBe("cba");
    expect(screen.getByText("3 karar · en yeniden eskiye")).toBeTruthy();
  });
});
