// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { belgeAgaciSahte, DOCX_MIME } from "../../../oturum/sahteBelgeAgaci";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { taslakBurosu } from "../../../oturum/buroVeri";
import { asistanIste } from "../../../servis/asistanIste";
import { OturumSaglayici } from "../../kancalar";
import { belgeBaglami } from "../belge/belgeBaglami";
import { sablonKoku } from "../belge/ofisSablonlari";
import { useSablonlar } from "./YazSecimi";

afterEach(cleanup);

const BUGUN = "2026-11-23";
const KCD = "kcdSablonKlasoru0001";
const AYH = "ayhSablonKlasoru0001";
const kokler = [
  { id: KCD, ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false },
  { id: AYH, ad: "AYH şablonları", rol: "uygulama şablonları", buro: "AYH", yazma: false },
];
const dosya = (id: string, ust: string, ad: string) => ({ id, ust, ad, mime: DOCX_MIME, boyut: 10, degisti: "2026-11-01T00:00:00Z", metin: "x" });

/** The made-up office (two büros) with a template folder for each; `ayhKlasoru: false` leaves AYH without its own. */
async function ofis(ayhKlasoru = true, istemler: string[] = []): Promise<SahteOturum> {
  const t = sahteOturum({ kimlik: "ayse@example.test", belgeler: belgeAgaciSahte(kokler, [dosya("kcdCevap", KCD, "Ortak cevap.docx"), dosya("ayhCevap", AYH, "AYH cevap.docx")]), model: { sample: async (istem: string) => (istemler.push(istem), { text: "Taslak", model: "sahte" }) } });
  const klasorler = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER") as string[][];
  let n = klasorler.length;
  for (const k of kokler.filter((x) => ayhKlasoru || x.buro !== "AYH")) {
    n++;
    [k.rol, k.buro, k.id, k.ad, "VAR"].forEach((v, i) => t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER", n, i + 1, v));
  }
  const dava = t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR") as string[][];
  const bas = dava.findIndex((r) => r.includes("KCD NO"));
  const satir = dava.findIndex((r) => r.includes("D-0001"));
  expect(satir).toBeGreaterThan(bas);
  t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", satir + 1, (dava[bas]?.indexOf("BÜRO") ?? -1) + 1, "AYH");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const sablonlar = (t: SahteOturum, buro: string, aranan = "") => {
  const sar = ({ children }: { children: ReactNode }) => <OturumSaglayici oturum={t.oturum}>{children}</OturumSaglayici>;
  return renderHook(() => useSablonlar(true, buro, aranan), { wrapper: sar }).result;
};
const adlar = async (r: ReturnType<typeof sablonlar>) => {
  await waitFor(() => expect(r.current.durum).toBe("hazir"));
  return r.current.liste.map((x) => x.id);
};

describe("a büro's templates", () => {
  it("come from its own folder, else the main büro's", async () => {
    const t = await ofis();
    const m = t.oturum.al().magaza;
    expect(sablonKoku(m, "AYH")?.id).toBe(AYH);
    expect(sablonKoku(m)?.id).toBe(KCD);
    expect(sablonKoku(m, "YOK")?.id).toBe(KCD);
    expect(await adlar(sablonlar(t, "AYH"))).toEqual(["ayhCevap"]);
    cleanup();
    expect(await adlar(sablonlar(t, ""))).toEqual(["kcdCevap"]);
    cleanup();
    expect(sablonKoku((await ofis(false)).oturum.al().magaza, "AYH")?.id).toBe(KCD);
  });

  it("a template already chosen from another folder is still found", async () => {
    expect(await adlar(sablonlar(await ofis(), "AYH", "kcdCevap"))).toEqual(["ayhCevap", "kcdCevap"]);
  });
});

describe("the büro a paper is drafted for", () => {
  it("the file's own, else the switch's; the main büro's file is the main büro's", async () => {
    const m = (await ofis()).oturum.al().magaza;
    expect(taslakBurosu(m, "D-0001", "KCD")?.kod).toBe("AYH");
    expect(taslakBurosu(m, "D-0002", "AYH")?.kod).toBe("KCD");
    expect(taslakBurosu(m, undefined, "AYH")?.kod).toBe("AYH");
    expect(taslakBurosu(m, undefined, "")).toBeNull();
    expect(taslakBurosu(null, "D-0001", "")).toBeNull();
  });

  it("a büro without a printed name goes by its own name on a template", async () => {
    const m = (await ofis()).oturum.al().magaza;
    const ayhAdi = taslakBurosu(m, "D-0001", "")?.ad;
    expect(ayhAdi).toBeTruthy();
    expect(belgeBaglami(m, { tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" }, BUGUN).ek.buroAdi).toBe(ayhAdi);
    expect(belgeBaglami(m, null, BUGUN, "AYH").ek.buroAdi).toBe(ayhAdi);
  });

  it("the model is told its name", async () => {
    const istemler: string[] = [];
    const t = await ofis(true, istemler);
    const s = await asistanIste(t.oturum, { is: "yaz", soru: "Kısa bir ihtarname yaz.", belgeler: [], buroAdi: "Deneme Bürosu" }, BUGUN);
    expect(s.durum).toBe("yanit");
    expect(istemler[0]).toContain("“Deneme Bürosu” bürosu adına yürütülüyor");
  });
});
