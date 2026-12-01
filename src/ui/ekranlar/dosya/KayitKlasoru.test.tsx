// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { belgeKlasorDeposuSahte, sahteOturum } from "../../../oturum/sahteOturum";
import { KomutBildirimi } from "../../app/KomutBildirimi";
import { YeniMenu } from "../../app/YeniMenu";
import { OturumSaglayici, useSorgu } from "../../kancalar";
import { DriveListesi } from "./DriveListesi";

afterEach(cleanup);

type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;

const KOK = { id: "kok-istanbul-001", ad: "Müvekkiller", rol: "müvekkil kökü", buro: "KCD", yazma: true };

/** A connected session with a fake documents source; the made-up sheets get the two Drive columns they lack. */
async function kur(belgeli = true) {
  const depo = belgeKlasorDeposuSahte();
  const belgeler: Belgeler = {
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "Klasör", ust: null, kok: KOK }, ogeler: [] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async () => ({ ok: false, kod: "belge_metinsiz" }),
    klasorAc: depo.klasorAc,
  };
  const t = sahteOturum(belgeli ? { belgeler } : {});
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 1, 15, "KCD KLASÖRÜ");
  t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 1, 18, "DRIVE KLASÖRÜ");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  // the minute's request budget refills: the record, the folder and two links are four writes in a row
  t.ileri(61_000);
  const dosyalar = () => t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR");
  const muvekkiller = () => t.sheets.hucreler(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER");
  return { t, depo, dosyalar, muvekkiller };
}

function menu(t: { oturum: Parameters<typeof OturumSaglayici>[0]["oturum"] }, baslangic: string) {
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <YeniMenu acik baslangic={baslangic} onKapat={() => undefined} />
      <KomutBildirimi />
    </OturumSaglayici>,
  );
}

async function dosyaAc() {
  const f = screen.getByRole("form", { name: "Yeni dosya" });
  fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } }); // the form starts on no client
  fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
  fireEvent.change(within(f).getByLabelText("Esas no"), { target: { value: "2026/77" } });
  await act(async () => {
    fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" }));
  });
}

describe("Yeni dosya / Yeni müvekkil open the Drive folder by themselves", () => {
  it("a new dosya gets its folder inside the müvekkil's, the standard subfolders, and the link in its row", async () => {
    const { t, depo, dosyalar, muvekkiller } = await kur();
    menu(t, "Dosya");
    await dosyaAc();
    const bildirim = await screen.findByRole("status", { name: "Komut sonucu" });
    await waitFor(() => expect(within(bildirim).getByRole("link", { name: /Klasör açıldı: D-1140 · İst\. 5\. Asliye Ticaret 2026-77/ })).toBeTruthy());
    // the link writes follow the record's own write; one that waited for the request budget is made again from the waiting list
    t.ileri(61_000);
    await act(async () => {
      await t.oturum.bekleyenDene();
    });
    expect(depo.klasorler.map((k) => k.ad)).toEqual(["M-0001 Kurgu Ltd", "D-1140 · İst. 5. Asliye Ticaret 2026-77", "1- Dilekçelerimiz", "2- Duruşma Tutanakları", "3- Mahkeme Kararları", "4- Müzekkere Cevapları"]);
    expect(dosyalar().find((s) => s[0] === "D-1140")?.[17]).toBe("https://drive.google.com/drive/folders/sahte-klasor-0002");
    expect(muvekkiller().find((s) => s[0] === "M-0001")?.[14]).toBe("https://drive.google.com/drive/folders/sahte-klasor-0001");
    expect(within(bildirim).getByRole("link").getAttribute("href")).toBe("https://drive.google.com/drive/folders/sahte-klasor-0002");
  });

  it("a new müvekkil gets '<M-no> <ad>' under the müvekkil root and its link", async () => {
    const { t, depo, muvekkiller } = await kur();
    menu(t, "Müvekkil");
    const f = screen.getByRole("form", { name: "Yeni müvekkil" });
    fireEvent.change(within(f).getByLabelText("Ad / unvan"), { target: { value: "Mavi Gıda A.Ş." } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Müvekkili kaydet" }));
    });
    await waitFor(() => expect(screen.getByRole("link", { name: "Klasör açıldı: M-0289 Mavi Gıda A.Ş." })).toBeTruthy());
    expect(depo.klasorler).toEqual([{ id: "sahte-klasor-0001", ust: "kok-istanbul-001", ad: "M-0289 Mavi Gıda A.Ş." }]);
    expect(muvekkiller().find((s) => s[0] === "M-0289")?.[14]).toBe("https://drive.google.com/drive/folders/sahte-klasor-0001");
  });

  it("a Drive refusal leaves the record saved and says what to do", async () => {
    const { t, depo, dosyalar } = await kur();
    depo.reddet.kod = "klasor_izin_yok";
    menu(t, "Dosya");
    await dosyaAc();
    await waitFor(() => expect(dosyalar().some((s) => s[0] === "D-1140")).toBe(true));
    const uyari = await screen.findByText(/Kayıt eklendi; Drive klasörü açılamadı: .*Dosya sayfasından yeniden deneyebilirsiniz\./);
    expect(uyari.textContent).toContain("Bu klasör büronun bağlı klasörlerinin dışında; açılamaz.");
    expect(dosyalar().find((s) => s[0] === "D-1140")?.[17]).toBeUndefined();
    expect(depo.klasorler).toEqual([]);
  });

  it("without documents nothing extra happens: the record is saved and no folder line shows", async () => {
    const { t, dosyalar } = await kur(false);
    menu(t, "Dosya");
    await dosyaAc();
    await waitFor(() => expect(dosyalar().some((s) => s[0] === "D-1140")).toBe(true));
    const bildirim = await screen.findByRole("status", { name: "Komut sonucu" });
    expect(bildirim.textContent).not.toContain("Klasör");
    expect(dosyalar().find((s) => s[0] === "D-1140")?.[17]).toBeUndefined();
  });
});

describe("Klasörü şimdi aç", () => {
  /** The dosya's Belgeler list as the page builds it: the folder comes from the row's own Drive cell. */
  function Liste({ no }: { no: string }) {
    const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
    return <DriveListesi klasor={dosyaBul(okuma, no)?.satir.drive ?? ""} dosya={no} />;
  }

  it("opens the folder of an existing dosya, writes the link, then lists the folder", async () => {
    const { t, depo, dosyalar } = await kur();
    render(<OturumSaglayici oturum={t.oturum}><Liste no="D-0001" /></OturumSaglayici>);
    expect(screen.getByText(/Bu dosyaya Drive klasörü bağlanmamış\./)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Klasörü şimdi aç" }));
    });
    await waitFor(() => expect(dosyalar().find((s) => s[0] === "D-0001")?.[17]).toBe("https://drive.google.com/drive/folders/sahte-klasor-0002"));
    expect(depo.klasorler.map((k) => k.ad).slice(0, 2)).toEqual(["M-0001 Kurgu Ltd", "D-0001"]);
    await screen.findByText("Bu klasörde belge yok.");
    expect(screen.queryByRole("button", { name: "Klasörü şimdi aç" })).toBeNull();
  });

  it("shows the Drive refusal in place and keeps the button", async () => {
    const { t, depo } = await kur();
    depo.reddet.kod = "klasor_salt_okunur";
    render(<OturumSaglayici oturum={t.oturum}><Liste no="D-0001" /></OturumSaglayici>);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Klasörü şimdi aç" }));
    });
    expect((await screen.findByRole("alert")).textContent).toContain("salt okunur");
    expect(screen.getByRole("button", { name: "Klasörü şimdi aç" })).toBeTruthy();
  });

  it("is not offered when the session has no documents", async () => {
    const { t } = await kur(false);
    render(<OturumSaglayici oturum={t.oturum}><Liste no="D-0001" /></OturumSaglayici>);
    expect(screen.queryByRole("button", { name: "Klasörü şimdi aç" })).toBeNull();
  });
});
