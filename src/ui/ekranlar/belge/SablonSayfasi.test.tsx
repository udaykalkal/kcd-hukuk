// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BelgeKoku } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { belgeAgaciSahte, DOCX_MIME, driveSahte, type SahteDugum } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { YeniBaglam } from "../../app/yeniBaglam";
import { OturumSaglayici } from "../../kancalar";
import { DriveSatiri } from "../ayarlar/DriveKarti";
import { SablonSayfasi } from "./SablonListesi";

afterEach(cleanup);

const KOK: BelgeKoku = { id: "kokKcd000000001", ad: "KCD", rol: "müvekkil kökü", buro: "KCD", yazma: true };
const DUGUMLER: SahteDugum[] = [
  { id: "ofisKlasoru0001", ad: "Ofis", ust: "kokKcd000000001" },
  { id: "sablonKlasoru01", ad: "Şablonlar", ust: "ofisKlasoru0001" },
  { id: "bosKlasor000001", ad: "Boş", ust: "ofisKlasoru0001" },
  { id: "dosyaCevap00001", ad: "Cevap dilekçesi.docx", ust: "sablonKlasoru01", mime: DOCX_MIME, boyut: 20480, degisti: "2026-11-02T10:00:00Z", metin: "x" },
  { id: "dosyaGdoc000001", ad: "İhtarname", ust: "sablonKlasoru01", mime: "application/vnd.google-apps.document", degisti: "2026-10-05T10:00:00Z" },
  { id: "dosyaUdf0000001", ad: "Vekalet.udf", ust: "sablonKlasoru01", mime: "application/octet-stream" },
  { id: "dosyaTxt0000001", ad: "Not.txt", ust: "sablonKlasoru01", mime: "text/plain" },
  { id: "dosyaPdf0000001", ad: "Tarama.pdf", ust: "sablonKlasoru01", mime: "application/pdf" },
];

async function kur(o: { yonetici?: boolean; esle?: string | null; drive?: ReturnType<typeof driveSahte> } = {}) {
  const agac = belgeAgaciSahte([KOK], DUGUMLER);
  const t = sahteOturum({ belgeler: agac, anahtarlar: { yonetici: o.yonetici ?? false }, ...(o.drive ? { drive: o.drive } : {}) });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  if (o.esle) await t.oturum.sablonKlasoruYaz({ id: o.esle, ad: o.esle === "sablonKlasoru01" ? "Şablonlar" : "Boş" });
  const ac = vi.fn();
  const ciz = (el: ReactElement) => render(<OturumSaglayici oturum={t.oturum}><YeniBaglam.Provider value={{ ac }}>{el}</YeniBaglam.Provider></OturumSaglayici>);
  return { t, agac, ac, ciz };
}
const satir = (ad: string) => screen.getByText(ad).closest("tr") as HTMLElement;
const digerAc = async (ad: string) => fireEvent.click(await screen.findByRole("button", { name: `Diğer işlemler: ${ad}` }));
const listedenKaldir = async (ad: string) => { await digerAc(ad); fireEvent.click(screen.getByRole("menuitem", { name: "Listeden kaldır" })); };

describe("Şablonlar tab", () => {
  it("with no folder mapped everyone but the yönetici is told who chooses it", async () => {
    const { ciz } = await kur();
    ciz(<SablonSayfasi />);
    expect(await screen.findByText("Şablon klasörünü yönetici seçer.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Klasörü seç" })).toBeNull();
  });

  it("the yönetici's 'Klasörü seç' opens the chooser directly; after 'Bu klasörü kullan' the files are listed", async () => {
    const { ciz } = await kur({ yonetici: true });
    ciz(<SablonSayfasi />);
    fireEvent.click(await screen.findByRole("button", { name: "Klasörü seç" }));
    fireEvent.click(await screen.findByText("KCD"));
    fireEvent.click(await screen.findByText("Ofis"));
    fireEvent.click(await screen.findByText("Şablonlar"));
    await screen.findByText("Bu klasörde alt klasör yok.");
    fireEvent.click(screen.getByRole("button", { name: "Bu klasörü seç" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bu klasörü kullan" }));
    expect(await screen.findByText("Cevap dilekçesi")).toBeTruthy();
  });

  it("lists the mapped folder's files with kind, date and size; a kind that cannot be a template is off with the reason", async () => {
    const { ciz } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    const cevap = within(satir("Cevap dilekçesi"));
    expect(cevap.getAllByText("Word")[0]).toBeTruthy();
    expect(cevap.getAllByText("02.11.2026")[0]).toBeTruthy();
    expect(cevap.getAllByText("20 KB")[0]).toBeTruthy();
    expect(within(satir("İhtarname")).getAllByText("Google Docs")[0]).toBeTruthy();
    expect(within(satir("Vekalet")).getAllByText("UDF")[0]).toBeTruthy();
    const pdf = within(satir("Tarama"));
    expect(pdf.getAllByText("Bu tür şablon olarak kullanılamaz")[0]).toBeTruthy();
    expect((pdf.getByRole("button", { name: "Bununla yaz: Tarama" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/4 şablon/)).toBeTruthy();
  });

  it("the search box narrows the list; Yenile reads the folder again", async () => {
    const { ciz, agac } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    fireEvent.change(screen.getByLabelText("Şablon ara"), { target: { value: "vekal" } });
    expect(screen.queryByText("Cevap dilekçesi")).toBeNull();
    expect(screen.getByText("Vekalet")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Şablon ara"), { target: { value: "zzz" } });
    expect(screen.getByText("Bu aramada şablon yok.")).toBeTruthy();
    const once = agac.listelenen.filter((x) => x === "sablonKlasoru01").length;
    fireEvent.click(screen.getByRole("button", { name: "Yenile" }));
    await waitFor(() => expect(agac.listelenen.filter((x) => x === "sablonKlasoru01").length).toBe(once + 1));
  });

  it("an empty folder says what to do", async () => {
    const { ciz } = await kur({ esle: "bosKlasor000001" });
    ciz(<SablonSayfasi />);
    expect(await screen.findByText("Klasörde şablon yok; Word, UDF ya da metin dosyası bırakın.")).toBeTruthy();
  });

  it("an unreadable folder says so and offers to try again", async () => {
    const { ciz, agac } = await kur({ esle: "sablonKlasoru01" });
    agac.hata.kod = "baglanti_yok";
    ciz(<SablonSayfasi />);
    expect(await screen.findByText("Şablon klasörü okunamadı")).toBeTruthy();
    agac.hata.kod = null;
    fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    expect(await screen.findByText("Cevap dilekçesi")).toBeTruthy();
  });

  it("'Bununla yaz' opens the Yeni belge window on that template", async () => {
    const { ciz, ac } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    fireEvent.click(await screen.findByRole("button", { name: "Bununla yaz: Cevap dilekçesi" }));
    expect(ac).toHaveBeenCalledWith("Belge", { sablon: "dosyaCevap00001" });
  });

  it("'Listeden kaldır' hides the template for everyone and never touches the file; 'Geri getir' shows it again", async () => {
    const { ciz, agac, t } = await kur({ esle: "sablonKlasoru01" });
    const dugumSayisi = agac.dugumler.length;
    ciz(<SablonSayfasi />);
    await listedenKaldir("Not");
    await waitFor(() => expect(screen.queryByText("Not")).toBeNull());
    expect(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").some((r) => r[0] === "sablonGizli" && String(r[1]).includes("dosyaTxt0000001"))).toBe(true);
    expect(agac.dugumler).toHaveLength(dugumSayisi);
    fireEvent.click(screen.getByRole("button", { name: "Gizlenenler (1)" }));
    expect(screen.getByText("listede gizli")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Geri getir: Not" }));
    await waitFor(() => expect(screen.queryByText("listede gizli")).toBeNull());
    expect(screen.queryByRole("button", { name: /^Gizlenenler/ })).toBeNull();
  });

  it("'Şablon ekle' puts a new file in the folder; a file of the same name is refused, never replaced", async () => {
    const drive = driveSahte();
    drive.klasorKur("sablonKlasoru01");
    const { ciz } = await kur({ esle: "sablonKlasoru01", drive });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    const kutu = await screen.findByLabelText("Şablon dosyası seç", { selector: "input" });
    const dosya = (ad: string) => new File([new Uint8Array([1, 2, 3])], ad, { type: "text/plain" });
    fireEvent.change(kutu, { target: { files: [dosya("Cevap dilekçesi.docx")] } });
    expect((await screen.findByRole("alert")).textContent).toMatch(/zaten var/);
    expect(drive.ogeler().filter((o) => o.ad !== "sablonKlasoru01")).toHaveLength(0);
    fireEvent.change(kutu, { target: { files: [dosya("Yeni şablon.txt")] } });
    await waitFor(() => expect(drive.ogeler().map((o) => o.ad)).toContain("Yeni şablon.txt"));
    expect(await screen.findByText(/şablon klasörüne eklendi/)).toBeTruthy();
  });

  it("without a Drive plug there is no 'Şablon ekle'", async () => {
    const { ciz } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    expect(screen.queryByRole("button", { name: "Şablon ekle" })).toBeNull();
  });
});

describe("Ayarlar › Drive klasörleri line (with the template folder)", () => {
  it("shows 'Seçilmedi'; only the yönetici gets 'Seç'", async () => {
    const a = await kur();
    a.ciz(<DriveSatiri />);
    expect(await screen.findByText(/şablon klasörü seçilmedi/)).toBeTruthy();
    expect(screen.getByText("Şablon klasörünü yönetici seçer.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Şablon klasörü seç" })).toBeNull();
    cleanup();
    const b = await kur({ yonetici: true });
    b.ciz(<DriveSatiri />);
    expect(await screen.findByRole("button", { name: "Şablon klasörü seç" })).toBeTruthy();
  });

  it("shows the mapped folder's name as a link and 'N şablon'; the yönetici changes it in the same row and can forget it; Drive is untouched", async () => {
    const { ciz, agac, t } = await kur({ yonetici: true, esle: "sablonKlasoru01" });
    const dugumSayisi = agac.dugumler.length;
    ciz(<DriveSatiri />);
    const baglanti = await screen.findByRole("link", { name: "Şablonlar" });
    expect(baglanti.getAttribute("href")).toBe("https://drive.google.com/drive/folders/sablonKlasoru01");
    expect(await screen.findByText(/şablonlar: 4 şablon/)).toBeTruthy();
    // change: the chooser opens at the place above the mapped folder, the mapped one marked
    fireEvent.click(screen.getByRole("button", { name: "Şablon klasörünü değiştir" }));
    await screen.findByText("Bos".replace("Bos", "Boş"));
    expect((screen.getByRole("radio", { name: "Seç: Şablonlar" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Seç: Boş" }));
    fireEvent.click(screen.getByRole("button", { name: "Bu klasörü seç" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bu klasörü kullan" }));
    await waitFor(() => expect(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER").filter((r) => r[0] === "uygulama şablonları").map((r) => r[2])).toEqual(["bosKlasor000001"]));
    // forget: confirm first, then only the mapping goes
    fireEvent.click(await screen.findByRole("button", { name: "Klasör bağlantısını kaldır" }));
    expect(screen.getByText(/hiçbir şey silinmez/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog", { name: "Klasör bağlantısını kaldır" })).getByRole("button", { name: "Klasör bağlantısını kaldır" }));
    expect(await screen.findByText(/şablon klasörü seçilmedi/)).toBeTruthy();
    expect(agac.dugumler).toHaveLength(dugumSayisi);
  });

  it("a person who is not the yönetici sees the folder but no buttons", async () => {
    const { ciz } = await kur({ esle: "sablonKlasoru01" });
    ciz(<DriveSatiri />);
    await screen.findByRole("link", { name: "Şablonlar" });
    expect(screen.queryByRole("button", { name: "Şablon klasörünü değiştir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Klasör bağlantısını kaldır" })).toBeNull();
    expect(screen.getByText("Şablon klasörünü yönetici değiştirir.")).toBeTruthy();
  });
});

describe("19-SON-03: the Şablonlar list in a lawyer's words", () => {
  it("names without the file ending, the kind as a chip, and a kind with no template says so with a link to the folder", async () => {
    const { ciz } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    expect(document.body.textContent).not.toMatch(/\.(docx|udf|txt|pdf)\b/i);
    expect(satir("Cevap dilekçesi").querySelector(".kapsul")?.textContent).toBe("Word");
    // a kind none of the shown files has (the only text file is taken off the list)
    await listedenKaldir("Not");
    await screen.findByRole("button", { name: /^Gizlenenler/ });
    fireEvent.click(screen.getByRole("radio", { name: "Metin" }));
    expect(await screen.findByText(/Bu türde şablon yok/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Şablon klasörü" }).getAttribute("href")).toContain("drive.google.com/drive/folders/");
    fireEvent.click(screen.getByRole("radio", { name: "Hepsi" }));
    expect(await screen.findByText("Cevap dilekçesi")).toBeTruthy();
  });
});

describe("the template list on a narrow screen: one action in the row, the rest behind ⋯", () => {
  it("kind, date and size move under the name; ⋯ holds Önizle (the file in Drive) and Listeden kaldır", async () => {
    const { ciz } = await kur({ esle: "sablonKlasoru01" });
    ciz(<SablonSayfasi />);
    await screen.findByText("Cevap dilekçesi");
    const hucre = satir("Cevap dilekçesi").querySelector(".tablo-altta") as HTMLElement;
    expect(hucre.textContent).toContain("Word");
    expect(hucre.textContent).toContain("20 KB");
    expect(screen.queryByRole("button", { name: /Listeden kaldır/ })).toBeNull();
    await digerAc("Cevap dilekçesi");
    expect(screen.getByRole("menuitem", { name: "Önizle" }).getAttribute("href")).toContain("drive.google.com/file/d/");
    expect(screen.getByRole("menuitem", { name: "Listeden kaldır" })).toBeTruthy();
  });
});
