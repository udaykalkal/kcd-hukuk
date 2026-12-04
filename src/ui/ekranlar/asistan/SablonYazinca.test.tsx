// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { sablonIstegi } from "./komutlar";

type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "kok1", ad: "Büro Dosyaları", rol: "dosyalar", buro: "KCD", yazma: true };
const SABLON: BelgeKoku = { id: "kok2", ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false };
const oge = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "text/plain", boyut: 1024, degisti: "2026-11-02T10:00:00Z" });

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); taslaklariTemizle(); location.hash = ""; });
afterEach(cleanup);

async function kur(sablonlu = true) {
  const istemler: string[] = [];
  const belgeler: Belgeler = {
    kokler: async () => ({ ok: true, deger: sablonlu ? [KOK, SABLON] : [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "x", ust: null, kok: id === "kok2" ? SABLON : KOK }, ogeler: id === "kok2" ? [oge("s1", "Cevap_dilekcesi_sablonu.txt"), oge("s2", "Ihtar_sablonu.txt")] : [] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: "Sayın {{Mahkeme}}", kisaltildi: false } }),
  };
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: "Yanıt metni", model: "sahte" }) }, belgeler });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = "#asistan";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
  return istemler;
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
const yaz = (v: string) => fireEvent.change(kutu(), { target: { value: v } });
const gonderDugmesi = () => screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement;
const ILK = "Cevap dilekcesi sablonu";

describe("2.22.4: asking for the templates in the box shows them", () => {
  it("knows a request for the templates from a sentence that only mentions one", () => {
    for (const s of ["şablon", "Şablon", "sablon", "şablonlar", "şablon nerde", "şablon nerede?", "şablonlar nerede", "şablonu göster", "şablon seç", "şablon var mı?", "/şablon", "/şab", "  şablon  "]) expect(sablonIstegi(s), s).toBe(true);
    for (const s of ["", "şab", "/ş", "şablon sözleşmesi nedir", "cevap dilekçesi şablonla yaz", "bu şablonu özetle", "şablon neden önemli"]) expect(sablonIstegi(s), s).toBe(false);
  });

  for (const s of ["şablon", "şablon nerde", "/şablon"]) {
    it(`"${s}" lists the office templates; nothing goes to the model`, async () => {
      const istemler = await kur();
      yaz(s);
      expect(await screen.findByRole("menuitem", { name: ILK })).toBeTruthy();
      expect(screen.getByRole("menuitem", { name: "Ihtar sablonu" })).toBeTruthy();
      expect(screen.getByText("Ofis şablonları")).toBeTruthy();
      expect(gonderDugmesi().disabled).toBe(true);
      expect(istemler).toEqual([]);
    });
  }

  it("Enter takes the marked template: the box empties and the writing job carries the template", async () => {
    const istemler = await kur();
    yaz("şablon nerde");
    await screen.findByRole("menuitem", { name: ILK });
    fireEvent.keyDown(kutu(), { key: "ArrowDown" });
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(kutu().value).toBe("");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.querySelector(".bst-satir-ad")?.textContent).toBe("Belge yaz · Ihtar sablonu");
    expect(istemler).toEqual([]);
  });

  it("a press takes it too", async () => {
    await kur();
    yaz("şablon");
    fireEvent.click(await screen.findByRole("menuitem", { name: ILK }));
    expect(document.querySelector(".bst-satir-ad")?.textContent).toBe(`Belge yaz · ${ILK}`);
  });

  it("Escape closes the list and the words can still be sent as a question", async () => {
    await kur();
    yaz("şablon");
    await screen.findByRole("menuitem", { name: ILK });
    fireEvent.keyDown(kutu(), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(gonderDugmesi().disabled).toBe(false);
  });

  it("without a template folder it says where to connect one", async () => {
    const istemler = await kur(false);
    yaz("şablon nerde");
    expect(await screen.findByText(/Ofis şablonu bulunamadı/)).toBeTruthy();
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(istemler).toEqual([]);
  });
});
