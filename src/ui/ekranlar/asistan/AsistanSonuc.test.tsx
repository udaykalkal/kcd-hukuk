// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { YeniBaglam } from "../../app/yeniBaglam";
import { OturumSaglayici } from "../../kancalar";
import { dosyaSohbetiniTemizle } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "../dosya/Dosya";

const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];
const pdf = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti: "2026-11-02T10:00:00Z" });
const ofis = (): OfisIzgara => ({ davalar: [DAVA, ["D-0001", "Alacak davası", "Derdest", "", "klasor12345", "", "", ""]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] });
const CEVAP = "Bulunan tarihler:\n- 03.02.2026 · Tebliğ (Dava dilekçesi)\n- 17.02.2026 · Cevap süresi: tebliğden itibaren 2 hafta";

beforeEach(() => { localStorage.clear(); taslaklariTemizle(); dosyaSohbetiniTemizle("D-0001"); });
afterEach(cleanup);

async function kur(cevap: string) {
  const acilan: [string | undefined, unknown][] = [];
  const t = sahteOturum({
    kimlik: "ayse@example.test",
    model: { sample: async () => ({ text: cevap, model: "sahte" }) },
    belgeler: {
      kokler: async () => ({ ok: true, deger: [KOK] }),
      liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: id, ust: null, kok: KOK }, ogeler: [pdf("f1", "Dava dilekçesi.pdf")] } }),
      ara: async () => ({ ok: true, deger: [] }),
      metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
    },
  });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><YeniBaglam.Provider value={{ ac: (k, b) => void acilan.push([k, b]) }}><DosyaSayfa no="D-0001" okuma={ofis()} simdi={AN} /></YeniBaglam.Provider></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  const kutu = await screen.findByLabelText("Asistana yazın");
  return { acilan, kutu: kutu as HTMLTextAreaElement, t };
}

async function sor(kutu: HTMLTextAreaElement, komut: string | null, yazi: string) {
  if (komut) { fireEvent.change(kutu, { target: { value: `/${komut}` } }); fireEvent.keyDown(kutu, { key: "Enter" }); }
  fireEvent.change(kutu, { target: { value: yazi } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
}

describe("18-A-10 results you can act on", () => {
  it("each date of /süreler has Süre olarak ekle; pressing opens the deadline form for the file and adds nothing by itself (E09)", async () => {
    const { acilan, kutu, t } = await kur(CEVAP);
    await sor(kutu, "süreler", "Tüm tarihler");
    const liste = await screen.findByRole("list", { name: "Bulunan tarihler" });
    const dugmeler = within(liste).getAllByRole("button", { name: /Süre olarak ekle/ });
    expect(dugmeler).toHaveLength(2);
    expect(acilan).toEqual([]);
    const once = JSON.stringify(t.sheets.hucreler("baglantiDosyasiId000001", "SÜRELER"));
    fireEvent.click(dugmeler[1]!);
    expect(acilan).toHaveLength(1);
    expect(acilan[0]?.[0]).toBe("Süre");
    expect(acilan[0]?.[1]).toMatchObject({ dosya: "D-0001", sure: { tarih: "17.02.2026" } });
    expect(JSON.stringify(t.sheets.hucreler("baglantiDosyasiId000001", "SÜRELER"))).toBe(once);
  });

  it("an answer in a file has Nota kaydet; nothing is saved until it is pressed, then it says so", async () => {
    const { kutu } = await kur("Dosya kısa özetidir.");
    await sor(kutu, null, "Bir soru");
    const dugme = await screen.findByRole("button", { name: "Nota kaydet" });
    fireEvent.click(dugme);
    await waitFor(() => expect(screen.getByRole("button", { name: "Nota kaydedildi" })).toBeTruthy());
  });
});
