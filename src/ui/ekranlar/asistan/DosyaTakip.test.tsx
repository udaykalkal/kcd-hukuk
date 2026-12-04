// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "../dosya/Dosya";

type Secenek = NonNullable<Parameters<typeof sahteOturum>[0]>;
type Kaynak = NonNullable<Secenek["belgeler"]>;

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "DURUŞMA TARİHİ", "MÜVEKKİL"];
const dosya = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti: "2026-11-02T10:00:00Z" });

function ofis(drive = "klasor12345"): OfisIzgara {
  return { davalar: [DAVA, ["D-0001", "Alacak davası", "Derdest", "", drive, "", "", ""]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] };
}

function kaynak(): Kaynak & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: id, ust: null, kok: KOK }, ogeler: [dosya("f1", "Dava dilekçesi.pdf"), dosya("f2", "Cevap.pdf"), dosya("f3", "Vekalet.pdf")] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
  };
}

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
  sohbetDeposu.temizle();
});
afterEach(cleanup);


async function agentAc() {
  await screen.findByLabelText("Asistana yazın");
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;

async function gonder() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
}

/** Types a slash word and chooses the first line of the list with Enter. */
function komut(ad: string) {
  fireEvent.change(kutu(), { target: { value: `/${ad}` } });
  fireEvent.keyDown(kutu(), { key: "Enter" });
}


const NOTLAR = [["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT", "TÜR"], ["N-0001", "2026-11-20 10:00", "AY", "D-0001", "", "Tanık listesi henüz verilmedi", ""], ["N-0002", "2026-11-21 10:00", "AY", "D-0001", "", "KAYITLI HESAP METNI", "hesap|kira"]];
const yaz = (m: string) => fireEvent.change(kutu(), { target: { value: m } });
async function kurNotlu() {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: `Cevap ${istemler.length}`, model: "sahte" }) }, belgeler: kaynak() });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><DosyaSayfa no="D-0001" okuma={{ ...ofis(), notlar: NOTLAR }} simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  await agentAc();
  return istemler;
}

describe("2.22.4: the Agent of a file", () => {
  it("is given the file's plain notes, never a saved calculation; says the folder is not read before a plain question", async () => {
    const istemler = await kurNotlu();
    yaz("Sonraki adım ne");
    await waitFor(() => expect(document.body.textContent).toContain("Klasör okunmayacak"));
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("Tanık listesi henüz verilmedi");
    expect(istemler[0]).not.toContain("KAYITLI HESAP METNI");
    expect(istemler[0]).toContain("bu istekte okunmadı");
    expect(istemler[0]).not.toContain("metin f1");
  });

  it("says nothing about the folder while the box only lists the templates", async () => {
    await kurNotlu();
    yaz("şablon nerde");
    expect(await screen.findByText("Ofis şablonları")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Klasör okunmayacak");
  });

  it("keeps the folder documents of a task for the follow-up questions of that conversation, and not for a new one", async () => {
    const istemler = await kurNotlu();
    komut("özetle");
    await screen.findByRole("button", { name: "3 belge" });
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("metin f1");
    yaz("İhtardaki süre kaç gün");
    expect(await screen.findByRole("button", { name: "3 belge" })).toBeTruthy();
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(2));
    expect(istemler[1]).toContain("metin f1");
    expect(istemler[1]).not.toContain("bu istekte okunmadı");
    fireEvent.click(screen.getByRole("button", { name: "Yeni konuşma" }));
    yaz("Başka bir soru");
    await gonder();
    await waitFor(() => expect(istemler).toHaveLength(3));
    expect(istemler[2]).not.toContain("metin f1");
  });
});
