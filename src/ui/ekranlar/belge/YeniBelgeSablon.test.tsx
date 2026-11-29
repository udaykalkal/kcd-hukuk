// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sablonaUygunMu, type KagitDosya } from "../../../alan/belge/sorgular";
import type { BelgeKoku } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { belgeAgaciSahte, DOCX_MIME } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { YeniBelgeFormu } from "./YeniBelge";
import { driveSahte } from "../../../oturum/sahteBelgeAgaci";
import { zipYap } from "../../../servis/disaAktar";
import { taslakBul, taslaklariTemizle } from "./taslakDurum";

afterEach(() => {
  cleanup();
  taslaklariTemizle();
});

const KOK: BelgeKoku = { id: "kokKcd000000001", ad: "KCD", rol: "müvekkil kökü", buro: "KCD", yazma: true };
const DAVA: KagitDosya = { tur: "dava", kayitNo: "D-0001", merci: "Ankara 3. Asliye Hukuk Mahkemesi", esas: "2026/1", konu: "Alacak", muvekkil: "Ayşe Yılmaz", sifat: "davacı", karsi: "Ali Veli", sorumlu: "Av. Can" };
const METIN = "{{Mahkeme}}\nDAVACI: [müvekkil]\nDAVALI: <<karşı taraf>>\n1- Taraflar arasında kira sözleşmesi vardır.\nKira bedeli …… TL, bedel ____ idi.\nSaygılarımla,\nAv. [vekil]";

async function kur(o: { esle?: boolean; metin?: string; kisaltildi?: boolean } = {}) {
  const agac = belgeAgaciSahte([KOK], [
    { id: "sablonKlasoru01", ad: "Şablonlar", ust: "kokKcd000000001" },
    { id: "dosyaCevap00001", ad: "Kira şablonu.docx", ust: "sablonKlasoru01", mime: DOCX_MIME, metin: o.metin ?? METIN },
    { id: "dosyaPdf0000001", ad: "Tarama.pdf", ust: "sablonKlasoru01", mime: "application/pdf" },
  ]);
  if (o.kisaltildi) {
    const eski = agac.metin;
    agac.metin = async (id) => {
      const s = await eski(id);
      return s.ok ? { ok: true, deger: { ...s.deger, kisaltildi: true } } : s;
    };
  }
  const drive=driveSahte();
  const asil=zipYap([["word/document.xml",new TextEncoder().encode("<w:p><w:r><w:t>{{müvekkil}}</w:t></w:r></w:p>")]]);
  const oku=drive.oku;
  drive.oku=async id=>id==="dosyaCevap00001" ? {ok:true,deger:asil} : oku(id);
  const t = sahteOturum({ belgeler: agac,drive });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  if (o.esle !== false) await t.oturum.sablonKlasoruYaz({ id: "sablonKlasoru01", ad: "Şablonlar" });
  const onAc = vi.fn();
  const ciz = (dosya: KagitDosya | null, sablon?: string) =>
    render(<OturumSaglayici oturum={t.oturum}><YeniBelgeFormu dosya={dosya} {...(sablon ? { sablon } : {})} zaman="2026-11-26" kim="AY" onAc={onAc} onBitti={() => undefined} onKapat={() => undefined} /></OturumSaglayici>);
  return { t, agac, onAc, ciz };
}
const serbestBaslat = () => { fireEvent.change(screen.getByLabelText("Şablon kullanımı"), {target:{value:"metin"}}); fireEvent.click(baslat()); };
const baslat = () => screen.getByRole("button", { name: "Taslağı başlat" }) as HTMLButtonElement;

describe("Yeni › Belge with the office's templates", () => {
  it("the mapped templates are the top group 'Ofis şablonları' above the built-in kinds; unsupported files are not offered; the 'Şablonlar sekmesinde' line is gone", async () => {
    const { ciz } = await kur();
    ciz(DAVA);
    const grup = await screen.findByText("Ofis şablonları", { selector: ".belge-grup" });
    const gruplar = [...document.querySelectorAll(".belge-grup")].map((e) => e.textContent);
    expect(gruplar[0]).toBe("Ofis şablonları");
    expect(gruplar).toContain("Dava");
    expect(grup).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Kira şablonu/ })).toBeTruthy();
    expect(screen.queryByText(/Tarama/)).toBeNull();
    expect(screen.queryByText("Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür")).toBeNull();
    expect(baslat().disabled).toBe(true);
  });

  it("a Word selection opens the protected native record by default without converting through plain text",async()=>{ const {ciz,onAc,agac}=await kur(); ciz(DAVA); fireEvent.click(await screen.findByRole("button",{name:/^Kira şablonu/})); fireEvent.click(baslat()); await waitFor(()=>expect(onAc).toHaveBeenCalled()); const t=taslakBul(onAc.mock.calls[0]![0]); expect(t?.asil?.oz).toHaveLength(64);expect(t?.paragraflar[0]?.metin).toBe("Ayşe Yılmaz");expect(agac.okunanlar).toEqual([]); });
  it("while no folder is mapped the line stays and there is no group", async () => {
    const { ciz } = await kur({ esle: false });
    ciz(DAVA);
    expect(await screen.findByText("Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür")).toBeTruthy();
    expect(screen.queryByText("Ofis şablonları")).toBeNull();
  });

  it("a template starts a draft: known names are filled from the dosya, the rest stay marked, and the pattern keeps the template's own wording", async () => {
    const { ciz, onAc, agac } = await kur();
    ciz(DAVA);
    fireEvent.click(await screen.findByRole("button", { name: /^Kira şablonu/ }));
    expect(baslat().disabled).toBe(false);
    serbestBaslat();
    await waitFor(() => expect(onAc).toHaveBeenCalled());
    expect(agac.okunanlar).toEqual(["dosyaCevap00001"]);
    const taslak = taslakBul(onAc.mock.calls[0]?.[0] as string);
    expect(taslak?.sablon).toBe("Ofis şablonu");
    expect(taslak?.dosyaNo).toBe("D-0001");
    const t = taslak?.paragraflar.map((p) => p.metin) ?? [];
    expect(t[0]).toBe("Ankara 3. Asliye Hukuk Mahkemesi");
    expect(t[1]).toBe("DAVACI: Ayşe Yılmaz");
    expect(t[2]).toBe("DAVALI: Ali Veli");
    expect(t[3]).toBe("1- Taraflar arasında kira sözleşmesi vardır.");
    expect(t[4]).toBe("Kira bedeli [DOLDURULACAK: boşluk] TL, bedel [DOLDURULACAK: boşluk] idi.");
    expect(t[6]).toBe("Av. Av. Can");
    expect(taslak?.kalip?.[3]?.metin).toBe("1- Taraflar arasında kira sözleşmesi vardır.");
    expect(taslak && taslak.kalip && sablonaUygunMu(taslak.kalip, taslak.paragraflar).uygun).toBe(true);
  });

  it("with no dosya the template still starts and its dosya-parts stay marked", async () => {
    const { ciz, onAc } = await kur();
    ciz(null);
    fireEvent.click(await screen.findByRole("button", { name: /^Kira şablonu/ }));
    expect(baslat().disabled).toBe(false);
    expect(screen.getByText(/seçmezseniz o alanlar işaretli kalır/)).toBeTruthy();
    serbestBaslat();
    await waitFor(() => expect(onAc).toHaveBeenCalled());
    expect(taslakBul(onAc.mock.calls[0]?.[0] as string)?.paragraflar[1]?.metin).toBe("DAVACI: [DOLDURULACAK: müvekkil]");
  });

  it("'Bununla yaz' arrives with the template already chosen", async () => {
    const { ciz } = await kur();
    ciz(DAVA, "dosyaCevap00001");
    await waitFor(() => expect((screen.getByRole("button", { name: /^Kira şablonu/ })).getAttribute("aria-pressed")).toBe("true"));
    expect(baslat().disabled).toBe(false);
  });

  it("choosing a built-in kind clears the template choice and the other way round", async () => {
    const { ciz } = await kur();
    ciz(DAVA);
    fireEvent.click(await screen.findByRole("button", { name: /^Kira şablonu/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Cevap dilekçesi/ }));
    expect(screen.getByRole("button", { name: /^Kira şablonu/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
  });

  it("a template whose text could not be read whole is refused with a clear line; no draft is made", async () => {
    const { ciz, onAc } = await kur({ kisaltildi: true });
    ciz(DAVA);
    fireEvent.click(await screen.findByRole("button", { name: /^Kira şablonu/ }));
    serbestBaslat();
    expect((await screen.findByRole("alert")).textContent).toBe("Şablon çok uzun olduğu için tam okunamadı; bu şablonla yazılamaz.");
    expect(onAc).not.toHaveBeenCalled();
    expect(within(document.body).queryAllByRole("alert")).toHaveLength(1);
  });
});
