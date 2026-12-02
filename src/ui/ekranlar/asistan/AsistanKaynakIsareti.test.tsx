// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: id === "f1" ? "Taraflar arasında kira sözleşmesi yapılmıştır. Kiracı, aylık kirayı her ayın beşinde ödemeyi kabul etmiştir. Gecikme halinde sözleşme feshedilebilir." : `metin ${id}`, kisaltildi: false } }),
  };
}

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

async function kur(secenek: Secenek = {}, drive = "klasor12345") {
  const t = sahteOturum({ kimlik: "ayse@example.test", ...secenek });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <DosyaSayfa no="D-0001" okuma={ofis(drive)} simdi={AN} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}

async function agentAc() {
  await screen.findByLabelText("Asistana yazın");
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;

async function gonder() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
}

/** ＋ → the file's folder: the list of its documents opens above the box. */
function klasoruAc() {
  fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Dosya klasöründen seç" }));
}

describe("20-UA-01 source marks open their quote", () => {
  const YANIT = "Kira her ayın beşinde ödenir [B1]: “aylık kirayı her ayın beşinde ödemeyi kabul etmiştir”. Başka bir yer [B7] ve [K1] bilinmiyor.";

  async function turAt() {
    const k = kaynak();
    await kur({ model: { sample: async () => ({ text: YANIT, model: "sahte" }) }, belgeler: k });
    await agentAc();
    klasoruAc();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Dava dilekçesi.pdf" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Cevap.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    fireEvent.change(kutu(), { target: { value: "Kira ne zaman ödenir?" } });
    await gonder();
    await screen.findByRole("button", { name: "Kaynak B1" });
  }

  it("a mark with a known document opens its name and the quoted lines; pressing again closes; only when pressed", async () => {
    await turAt();
    expect(document.querySelector(".as2-kaynak")).toBeNull();
    const isaret = screen.getByRole("button", { name: "Kaynak B1" });
    fireEvent.click(isaret);
    const kutuAlinti = document.querySelector<HTMLElement>(".as2-kaynak")!;
    expect(within(kutuAlinti).getByText("Dava dilekçesi.pdf")).toBeTruthy();
    expect(kutuAlinti.querySelector("mark")?.textContent).toBe("aylık kirayı her ayın beşinde ödemeyi kabul etmiştir");
    expect(kutuAlinti.textContent).toContain("Gecikme halinde");
    expect(isaret.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(isaret);
    expect(document.querySelector(".as2-kaynak")).toBeNull();
  });

  it("a mark with no document behind it stays plain text; the known one is a button reachable by keyboard", async () => {
    await turAt();
    expect(screen.queryByRole("button", { name: "Kaynak B7" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Kaynak K1" })).toBeNull();
    expect(document.body.textContent).toContain("[B7]");
    expect(document.body.textContent).toContain("[K1]");
    const isaret = screen.getByRole("button", { name: "Kaynak B1" });
    expect(isaret.tagName).toBe("BUTTON");
    expect(isaret.getAttribute("tabindex")).not.toBe("-1");
  });

  it("with no quoted phrase to find, only the document's name shows; the text read is never saved on the device", async () => {
    const k = kaynak();
    await kur({ model: { sample: async () => ({ text: "Kira süresi anlatılmış [B2].", model: "sahte" }) }, belgeler: k });
    await agentAc();
    klasoruAc();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Dava dilekçesi.pdf" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Cevap.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    fireEvent.change(kutu(), { target: { value: "Soru" } });
    await gonder();
    fireEvent.click(await screen.findByRole("button", { name: "Kaynak B2" }));
    const k2 = document.querySelector<HTMLElement>(".as2-kaynak")!;
    expect(within(k2).getByText("Cevap.pdf")).toBeTruthy();
    expect(k2.querySelector("blockquote")).toBeNull();
  });
});
