// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { makbuzAdresi } from "../../../alan/mali/sorguMakbuz";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { sahteSablonDrive } from "../../../oturum/sahteBelgeler";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { belgeKlasorDeposuSahte, sahteOturum } from "../../../oturum/sahteOturum";
import { muvekkilKlasoruAc } from "../../../servis/kayitKlasoru";
import { OturumSaglayici } from "../../kancalar";
import { MasrafFormuGovde } from "./MaliFormlari";
import { SatirMenusu } from "./MaliOrtak";

afterEach(cleanup);

const GUN = "2026-11-23";
type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;

/** A connected made-up office with a made-up Drive; M-0001 gets its own folder when asked for. */
async function kur(klasorlu: boolean) {
  const depo = belgeKlasorDeposuSahte();
  const drive = sahteSablonDrive();
  const belgeler: Belgeler = {
    kokler: async () => ({ ok: true, deger: [{ id: "kok-istanbul-001", ad: "Müvekkil Kökü", rol: "müvekkil kökü", buro: "KCD", yazma: true }] }),
    liste: async () => ({ ok: false, kod: "klasor_yok" }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async () => ({ ok: false, kod: "belge_metinsiz" }),
    klasorAc: async (g) => {
      const y = await depo.klasorAc(g);
      if (y.ok) drive.klasorKur(y.deger.id);
      return y;
    },
  };
  const t = sahteOturum({ belgeler, drive });
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 1, 17, "KCD KLASÖRÜ");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  if (klasorlu) expect((await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "Kurgu Ltd" })).ok).toBe(true);
  const girdi = () => muvekkilMalisi(t.oturum.al().magaza!, "M-0001", GUN)!.girdi;
  const dosyalar = () => drive.ogeler().filter((x) => x.ad.includes("Makbuz"));
  const kayitlar = () => girdi().masraflar.filter((m) => m.muvekkilNo === "M-0001");
  return { t, drive, depo, girdi, kayitlar, dosyalar };
}

let bitti = 0;
function formAc(oturum: ReturnType<typeof sahteOturum>["oturum"], dosya?: string) {
  bitti = 0;
  render(<OturumSaglayici oturum={oturum}><MasrafFormuGovde muvekkil="M-0001" {...(dosya ? { dosya } : {})} bugun={GUN} onBitti={() => { bitti++; }} onKapat={() => undefined} /></OturumSaglayici>);
}
function makbuzSec(ad: string) {
  const bayt = new TextEncoder().encode("kurgu makbuz");
  const f = new File([bayt], ad, { type: "application/pdf" });
  Object.defineProperty(f, "arrayBuffer", { value: async () => bayt.slice().buffer });
  fireEvent.change(document.getElementById("mh-makbuz-girdi")!, { target: { files: [f] } });
}
const kaydet = () => {
  fireEvent.change(document.getElementById("mh-tutar")!, { target: { value: "150" } });
  fireEvent.click(screen.getByRole("button", { name: "Masrafı kaydet" }));
};

describe("2.27: the receipt of an expense is kept", () => {
  it("puts the chosen file into 'Makbuzlar' of the client's folder and the expense keeps its address", async () => {
    const k = await kur(true);
    const once = k.kayitlar().length;
    formAc(k.t.oturum);
    makbuzSec("fis.pdf");
    expect((screen.getByRole("checkbox", { name: "Makbuzu Drive klasörüne kaydet" }) as HTMLInputElement).checked).toBe(true);
    kaydet();
    await waitFor(() => expect(bitti).toBe(1));
    expect(k.depo.klasorler.at(-1)?.ad).toBe("Makbuzlar");
    expect(k.dosyalar()).toHaveLength(1);
    expect(k.kayitlar()).toHaveLength(once + 1);
    const yeni = k.kayitlar().find((m) => m.makbuz);
    expect(makbuzAdresi(k.girdi(), yeni!.kayitNo)).toBe(k.dosyalar()[0]!.url);
    expect(k.drive.copteki()).toEqual([]);
  });

  it("keeps the receipt of a case's expense in the client's folder while the case has none of its own", async () => {
    const k = await kur(true);
    formAc(k.t.oturum, "D-0001");
    makbuzSec("fis.pdf");
    kaydet();
    await waitFor(() => expect(bitti).toBe(1));
    expect(k.dosyalar()).toHaveLength(1);
    expect(k.kayitlar().find((m) => m.makbuz)?.dosyaNo).toBe("D-0001");
  });

  it("saves no expense when Drive refuses the file; without the tick it saves without a receipt", async () => {
    const k = await kur(true);
    const once = k.kayitlar().length;
    formAc(k.t.oturum);
    makbuzSec("fis.pdf");
    k.drive.hataVer("baglanti_yok");
    kaydet();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Masraf kaydedilmedi: makbuz Drive’a konamadı."));
    expect(bitti).toBe(0);
    expect(k.kayitlar()).toHaveLength(once);
    fireEvent.click(screen.getByRole("checkbox", { name: "Makbuzu Drive klasörüne kaydet" }));
    fireEvent.click(screen.getByRole("button", { name: "Masrafı kaydet" }));
    await waitFor(() => expect(bitti).toBe(1));
    expect(k.kayitlar()).toHaveLength(once + 1);
    expect(k.dosyalar()).toHaveLength(0);
    expect(k.kayitlar().some((m) => m.makbuz)).toBe(false);
  });

  it("says that the receipt is only read when there is no Drive folder, and saves the expense", async () => {
    const k = await kur(false);
    const once = k.kayitlar().length;
    formAc(k.t.oturum);
    makbuzSec("fis.pdf");
    expect(screen.getByText("Drive klasörü olmadığı için makbuz kaydedilmez; yalnız okunur.")).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Makbuzu Drive klasörüne kaydet" })).toBeNull();
    kaydet();
    await waitFor(() => expect(bitti).toBe(1));
    expect(k.kayitlar()).toHaveLength(once + 1);
  });

  it("opens the receipt from the expense's own menu; a hand-typed number is not a link", () => {
    const girdi = (makbuz: string) => ({ masraflar: [{ kayitNo: "MS-1", makbuz }] }) as unknown as Parameters<typeof makbuzAdresi>[0];
    expect(makbuzAdresi(girdi("https://drive.example.test/f1"), "MS-1")).toBe("https://drive.example.test/f1");
    expect(makbuzAdresi(girdi("A-123456"), "MS-1")).toBe("");
    expect(makbuzAdresi(girdi("javascript:alert(1)"), "MS-1")).toBe("");
    render(<SatirMenusu ad="Harç masrafı" makbuz="https://drive.example.test/f1" onSil={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Harç masrafı işlemleri" }));
    expect(screen.getByRole("menuitem", { name: "Makbuzu aç" }).getAttribute("href")).toBe("https://drive.example.test/f1");
  });
});
