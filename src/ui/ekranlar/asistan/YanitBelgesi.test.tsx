// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslakSil, taslaklariTemizle, taslaklarOku, taslakYaz } from "../belge/taslakDurum";

const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sohbetDeposu.temizle();
  taslaklariTemizle();
  location.hash = "";
});
afterEach(cleanup);

const ekran = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);

/** The Asistan page with a model that writes a new paper for every request. */
async function kur(ek = ""): Promise<SahteOturum> {
  let n = 0;
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => { n += 1; return { text: `${n}. kağıdın ilk paragrafı.\n\n${n}. kağıdın ikinci paragrafı.${ek}`, model: "sahte" }; } } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = "#asistan";
  ekran(t);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
  return t;
}

async function belgeIste(soru: string) {
  const kutu = screen.getByLabelText("Asistana yazın");
  fireEvent.change(kutu, { target: { value: "/dilekçe" } });
  fireEvent.keyDown(kutu, { key: "Enter" });
  fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" }));
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: soru } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  // a conversation keeps its answers apart by their time
  await act(async () => { await new Promise((r) => setTimeout(r, 3)); });
}
const bas = async (ad: string, sira = 0) => {
  await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: ad })[sira] as HTMLElement); await new Promise((r) => setTimeout(r, 10)); });
};
const dugmeler = (ad: string) => screen.queryAllByRole("button", { name: ad }).length;
const bolme = () => screen.getByRole("complementary", { name: "Belge penceresi" });
/** The buttons of the conversation itself: the paper beside it has its own “Geri al”. */
const sohbette = (ad: string) => screen.queryAllByRole("button", { name: ad }).filter((b) => !bolme().contains(b));
const sohbetteBas = async (ad: string, sira = 0) => {
  await act(async () => { fireEvent.click(sohbette(ad)[sira] as HTMLElement); await new Promise((r) => setTimeout(r, 10)); });
};

describe("an answer that is already a paper", () => {
  it("while that paper is open beside it, the answer offers no second opening", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    expect(bolme().textContent).toContain("1. kağıdın ikinci paragrafı.");
    expect(dugmeler("Belge olarak aç")).toBe(0);
    expect(dugmeler("Belgeyi aç")).toBe(0);
    expect(dugmeler("Yeni belge olarak aç")).toBe(0);
  });

  it("with the paper closed it says “Belgeyi aç” and opens that paper, with what was typed into it, never a copy", async () => {
    const t = await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await bas("Sohbete dön");
    const ilk = taslaklarOku()[0]!;
    await act(async () => { taslakYaz({ ...ilk, paragraflar: ilk.paragraflar.map((p, i) => (i === 1 ? { ...p, metin: "Avukatın kendi cümlesi." } : p)) }); });
    // the page is drawn anew, as after a look elsewhere or a reload
    cleanup();
    ekran(t);
    await screen.findByLabelText("Asistana yazın");
    expect(dugmeler("Belge olarak aç")).toBe(0);
    await bas("Belgeyi aç");
    expect(bolme().textContent).toContain("Avukatın kendi cümlesi.");
    expect(taslaklarOku()).toHaveLength(1);
  });

  it("after the paper is deleted the answer can be opened as a paper again", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await bas("Sohbete dön");
    await act(async () => { taslakSil(taslaklarOku()[0]!.id); });
    expect(dugmeler("Belgeyi aç")).toBe(0);
    expect(dugmeler("Belge olarak aç")).toBe(1);
  });

  it("beside an open paper nothing opens another: a new answer is written into it, or replaces it, and “Geri al” brings the old text back", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await belgeIste("Bir belge daha yaz.");
    for (const ad of ["Belge olarak aç", "Belgeyi aç", "Yeni belge olarak aç"]) expect(dugmeler(ad)).toBe(0);
    expect(dugmeler("İmlece ekle")).toBeGreaterThan(0);
    // the paper's own answer is there already: only the new one can replace its text
    expect(dugmeler("Belgeyi bununla değiştir")).toBe(1);
    await bas("Belgeyi bununla değiştir");
    await waitFor(() => expect(bolme().textContent).toContain("2. kağıdın ikinci paragrafı."));
    const metin = () => taslaklarOku()[0]!.paragraflar.map((p) => p.metin).join("\n");
    expect(metin()).toBe("2. kağıdın ilk paragrafı.\n2. kağıdın ikinci paragrafı.");
    expect(taslaklarOku()).toHaveLength(1);
    // the text that was there is kept as a version of the same paper
    expect(taslaklarOku()[0]!.surumler.some((v) => v.icerik?.paragraflar.some((p) => p.metin.includes("1. kağıdın ikinci")))).toBe(true);
    await sohbetteBas("Geri al");
    expect(metin()).toContain("1. kağıdın ikinci paragrafı.");
    expect(metin()).not.toContain("2. kağıdın");
  });

  it("only the last thing done to the paper offers “Geri al”, and what replaced the text is not offered to be put in twice", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await belgeIste("Bir belge daha yaz.");
    const once = dugmeler("İmlece ekle");
    await bas("Belgeyi bununla değiştir");
    expect(sohbette("Geri al")).toHaveLength(1);
    expect(dugmeler("İmlece ekle")).toBe(once - 1);
    await belgeIste("Üçüncü bir belge yaz.");
    await bas("İmlece ekle", dugmeler("İmlece ekle") - 1);
    expect(sohbette("Geri al")).toHaveLength(1);
  });

  it("what is written into the open paper is the paper's text, never the model's notes to the lawyer", async () => {
    await kur("\n\n---\nKontrol edilecekler:\n- Tebliğ gününü dosyadan kontrol edin.");
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await belgeIste("Bir belge daha yaz.");
    await bas("İmlece ekle");
    const metin = taslaklarOku()[0]!.paragraflar.map((p) => p.metin).join("\n");
    expect(metin).toContain("2. kağıdın ikinci paragrafı.");
    expect(metin).not.toContain("Tebliğ gününü");
    expect(metin).not.toContain("---");
  });

  it("a paper that has been sent is neither written into nor replaced from the conversation", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    const ilk = taslaklarOku()[0]!;
    await act(async () => { taslakYaz({ ...ilk, gonderim: { kanal: "UYAP", tarih: "2026-11-23" } as never }); });
    await belgeIste("Bir belge daha yaz.");
    expect(dugmeler("Belgeyi bununla değiştir")).toBe(0);
    expect(dugmeler("İmlece ekle")).toBe(0);
    expect(dugmeler("Belge olarak aç")).toBe(0);
  });

  it("once the paper is put away, a new answer can be opened as its own paper and the first one is still there", async () => {
    await kur();
    await belgeIste("Bir belge yaz.");
    await bas("Belge olarak aç");
    await belgeIste("Bir belge daha yaz.");
    await bas("Sohbete dön");
    expect(dugmeler("Belgeyi bununla değiştir")).toBe(0);
    expect(dugmeler("Belgeyi aç")).toBe(1);
    await bas("Belge olarak aç");
    expect(taslaklarOku()).toHaveLength(2);
    expect(bolme().textContent).toContain("2. kağıdın ikinci paragrafı.");
  });

  it("in a file's editor, the answer the paper came from carries no “Belge olarak aç”", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Dilekçenin ilk paragrafı.\n\nDilekçenin ikinci paragrafı.", model: "sahte" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    location.hash = "#dosyalar?k=D-0001";
    ekran(t);
    await screen.findByLabelText("Asistana yazın");
    await belgeIste("Süre uzatım dilekçesi yaz.");
    await bas("Belge olarak aç");
    await waitFor(() => expect(screen.getByRole("button", { name: "‹ Dosyaya dön" })).toBeTruthy());
    const kagit = document.querySelector<HTMLElement>(".dosya-editor") as HTMLElement;
    await waitFor(() => expect(within(kagit).getAllByText("Dilekçenin ikinci paragrafı.").length).toBeGreaterThan(0));
    expect(dugmeler("Belge olarak aç")).toBe(0);
    expect(dugmeler("Belgeyi aç")).toBe(0);
    expect(dugmeler("Belgeyi bununla değiştir")).toBe(0);
    expect(taslaklarOku()).toHaveLength(1);
    // back on the file, the same answer leads to that paper
    await bas("‹ Dosyaya dön");
    await bas("Belgeyi aç");
    expect(taslaklarOku()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "‹ Dosyaya dön" })).toBeTruthy();
  });
});
