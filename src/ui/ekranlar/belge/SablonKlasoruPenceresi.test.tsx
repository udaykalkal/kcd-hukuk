// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BelgeKoku } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { belgeAgaciSahte, DOCX_MIME } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SablonKlasoruPenceresi } from "./SablonKlasoruPenceresi";

afterEach(cleanup);

const KOK: BelgeKoku = { id: "kokKcd000000001", ad: "KCD", rol: "müvekkil kökü", buro: "KCD", yazma: true };
const KOK2: BelgeKoku = { id: "kokAyh000000002", ad: "AYH", rol: "müvekkil kökü", buro: "AYH", yazma: false };
export const AGAC = () => belgeAgaciSahte([KOK, KOK2], [
  { id: "ofisKlasoru0001", ad: "Ofis", ust: "kokKcd000000001" },
  { id: "arsivKlasoru001", ad: "Arşiv", ust: "kokKcd000000001" },
  { id: "sablonKlasoru01", ad: "Şablonlar", ust: "ofisKlasoru0001" },
  { id: "dosyaCevap00001", ad: "Cevap.docx", ust: "sablonKlasoru01", mime: DOCX_MIME },
  { id: "dosyaUdf0000001", ad: "Vekalet.udf", ust: "sablonKlasoru01", mime: "application/octet-stream" },
  { id: "dosyaPdf0000001", ad: "Tarama.pdf", ust: "sablonKlasoru01", mime: "application/pdf" },
  { id: "bosKlasor000001", ad: "Boş", ust: "ofisKlasoru0001" },
]);

async function ciz(agac = AGAC(), ek: Partial<Parameters<typeof SablonKlasoruPenceresi>[0]> = {}) {
  const t = sahteOturum({ belgeler: agac });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const onKapat = vi.fn();
  render(<OturumSaglayici oturum={t.oturum}><SablonKlasoruPenceresi onKapat={onKapat} {...ek} /></OturumSaglayici>);
  return { t, onKapat };
}

describe("SablonKlasoruPenceresi (the folder chooser)", () => {
  it("starts at the Drive roots, goes in on a tap, and shows only folders with a path above", async () => {
    await ciz();
    expect(await screen.findByText("KCD")).toBeTruthy();
    expect(screen.getByText("salt okunur")).toBeTruthy();
    fireEvent.click(screen.getByText("KCD"));
    await screen.findByText("Ofis");
    expect(screen.getByText("Arşiv")).toBeTruthy();
    fireEvent.click(screen.getByText("Ofis"));
    await screen.findByText("Şablonlar");
    expect(screen.queryByText("Cevap.docx")).toBeNull();
    const yol = screen.getByRole("navigation", { name: "Klasör yolu" });
    expect(within(yol).getAllByRole("button").map((b) => b.textContent)).toEqual(["Klasörler", "KCD", "Ofis"]);
  });

  it("a tap on a part of the path goes back up to it, and 'Klasörler' to the roots", async () => {
    await ciz();
    fireEvent.click(await screen.findByText("KCD"));
    fireEvent.click(await screen.findByText("Ofis"));
    await screen.findByText("Şablonlar");
    fireEvent.click(within(screen.getByRole("navigation", { name: "Klasör yolu" })).getByRole("button", { name: "KCD" }));
    await screen.findByText("Arşiv");
    fireEvent.click(screen.getByRole("button", { name: "Klasörler" }));
    await screen.findByText("AYH");
  });

  it("'Bu klasörü seç' takes the folder shown, shows what was found, and nothing is written until 'Bu klasörü kullan'", async () => {
    const { t, onKapat } = await ciz();
    const once = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER").length;
    fireEvent.click(await screen.findByText("KCD"));
    fireEvent.click(await screen.findByText("Ofis"));
    fireEvent.click(await screen.findByText("Şablonlar"));
    await screen.findByText("Bu klasörde alt klasör yok.");
    fireEvent.click(screen.getByRole("button", { name: "Bu klasörü seç" }));
    expect(await screen.findByText("2 şablon dosyası")).toBeTruthy();
    expect(screen.getByText(/1 Word · 1 UDF/)).toBeTruthy();
    expect(screen.getByText(/1 dosya şablon olarak kullanılamaz/)).toBeTruthy();
    expect(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER")).toHaveLength(once);
    fireEvent.click(screen.getByRole("button", { name: "Bu klasörü kullan" }));
    await waitFor(() => expect(onKapat).toHaveBeenCalled());
    expect(t.oturum.al().magaza?.baglanti?.klasorler.find((k) => k.rol === "uygulama şablonları")).toMatchObject({ id: "sablonKlasoru01", ad: "Şablonlar", buro: "KCD" });
  });

  it("a row's radio picks that folder without going in; 'Geri' returns to the list", async () => {
    await ciz();
    fireEvent.click(await screen.findByText("KCD"));
    await screen.findByText("Ofis");
    fireEvent.click(screen.getByRole("radio", { name: "Seç: Arşiv" }));
    expect(screen.getByText("Seçilecek: Arşiv")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bu klasörü seç" }));
    expect(await screen.findByText("0 şablon dosyası")).toBeTruthy();
    expect(screen.getByText(/Klasörde şablon yok/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Geri" }));
    expect(await screen.findByText("Ofis")).toBeTruthy();
  });

  it("at the roots nothing is chosen yet, so the button is off; a root itself can be chosen by its radio", async () => {
    await ciz();
    await screen.findByText("KCD");
    expect((screen.getByRole("button", { name: "Bu klasörü seç" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Klasör seçilmedi")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Seç: KCD" }));
    expect((screen.getByRole("button", { name: "Bu klasörü seç" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("the search box narrows the folders of this level only", async () => {
    await ciz();
    fireEvent.click(await screen.findByText("KCD"));
    await screen.findByText("Ofis");
    fireEvent.change(screen.getByLabelText("Bu klasörde ara"), { target: { value: "arş" } });
    expect(screen.queryByText("Ofis")).toBeNull();
    expect(screen.getByText("Arşiv")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Bu klasörde ara"), { target: { value: "zzz" } });
    expect(screen.getByText("Bu aramada klasör yok.")).toBeTruthy();
  });

  it("an empty folder says so", async () => {
    await ciz();
    fireEvent.click(await screen.findByText("KCD"));
    fireEvent.click(await screen.findByText("Arşiv"));
    expect(await screen.findByText("Bu klasörde alt klasör yok.")).toBeTruthy();
  });

  it("a listing that fails shows the error and 'Yeniden dene' reads again", async () => {
    const agac = AGAC();
    await ciz(agac);
    fireEvent.click(await screen.findByText("KCD"));
    await screen.findByText("Ofis");
    agac.hata.kod = "baglanti_yok";
    fireEvent.click(screen.getByText("Ofis"));
    expect((await screen.findByRole("alert")).textContent).toMatch(/^Klasör listesi okunamadı: /);
    agac.hata.kod = null;
    fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    expect(await screen.findByText("Şablonlar")).toBeTruthy();
  });

  it("Değiştir: opens at the place above the mapped folder with that folder marked", async () => {
    await ciz(AGAC(), { baslangic: "sablonKlasoru01" });
    await screen.findByText("Şablonlar");
    expect((screen.getByRole("radio", { name: "Seç: Şablonlar" }) as HTMLInputElement).checked).toBe(true);
    expect(within(screen.getByRole("navigation", { name: "Klasör yolu" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["Klasörler", "KCD", "Ofis"]);
  });

  it("the pasted link is the way round: a link is checked and shown; a file link or a folder outside the office gets a plain message", async () => {
    await ciz();
    await screen.findByText("KCD");
    const kutu = screen.getByLabelText("Drive klasör bağlantısı");
    fireEvent.change(kutu, { target: { value: "https://drive.google.com/drive/folders/sablonKlasoru01?usp=sharing" } });
    fireEvent.click(screen.getByRole("button", { name: "Bul" }));
    expect(await screen.findByText("2 şablon dosyası")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Geri" }));
    fireEvent.change(await screen.findByLabelText("Drive klasör bağlantısı"), { target: { value: "https://docs.google.com/document/d/abcdefghij12345/edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Bul" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Bu bağlantı bir klasör değil.");
    fireEvent.click(screen.getByRole("button", { name: "Geri" }));
    fireEvent.change(await screen.findByLabelText("Drive klasör bağlantısı"), { target: { value: "baskaKlasor00001" } });
    fireEvent.click(screen.getByRole("button", { name: "Bul" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Klasöre erişilemiyor: Google hesabınıza yetki verilmemiş.");
  });
});
