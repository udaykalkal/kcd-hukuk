// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { YeniMenu } from "./YeniMenu";
import type { YeniBaglami } from "./yeniBaglam";

afterEach(() => {
  cleanup();
  location.hash = "";
});

const SIMDI = new Date("2026-11-24T07:00:00Z");

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

function ac(t: SahteOturum, kalem: string, baglam?: YeniBaglami) {
  const kapanis = { sayi: 0 };
  render(
    <OturumSaglayici oturum={t.oturum}>
      <YeniMenu acik baslangic={kalem} simdi={SIMDI} {...(baglam ? { baglam } : {})} onKapat={() => void (kapanis.sayi += 1)} />
    </OturumSaglayici>,
  );
  return kapanis;
}

/** Types into "Neyle ilgili?" and chooses the first result with Enter. */
function sec(yazi: string) {
  const kutu = screen.getByRole("combobox", { name: "Neyle ilgili?" });
  fireEvent.change(kutu, { target: { value: yazi } });
  fireEvent.keyDown(kutu, { key: "Enter" });
}

const sayfa = (t: SahteOturum, dosya: string, sekme: string) => t.sheets.hucreler(SAHTE_DOSYA[dosya] ?? "", sekme) as string[][];
const gonder = async (f: HTMLElement, ad: string) => {
  await act(async () => {
    fireEvent.click(within(f).getByRole("button", { name: ad }));
  });
};

describe("Yeni: every kind saves through its own command", () => {
  it("Duruşma: the dosya is chosen first, then the day and hour reach DURUŞMALAR", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Duruşma");
    const f = screen.getByRole("form", { name: "Yeni duruşma" });
    expect((within(f).getByRole("button", { name: "Duruşmayı ekle" }) as HTMLButtonElement).disabled).toBe(true);
    sec("D-0001");
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-11-26" } });
    fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: "10:30" } });
    await gonder(f, "Duruşmayı ekle");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const g = sayfa(t, "durusma", "DURUŞMALAR");
    expect(g[1]?.[(g[0] ?? []).indexOf("TARİH")]).toBe("26.11.2026");
    expect(g[1]?.[(g[0] ?? []).indexOf("DOSYA KCD NO")]).toBe("D-0001");
  });

  it("Görev: the words and the day reach GÖREVLER with the dosya", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Yeni görev" });
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Bilirkişi raporuna itiraz" } });
    fireEvent.change(within(f).getByLabelText("Son gün"), { target: { value: "2026-12-01" } });
    await gonder(f, "Görevi ekle");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = sayfa(t, "uygulama", "GÖREVLER")[1] ?? [];
    expect(satir.join("|")).toContain("Bilirkişi raporuna itiraz");
    expect(satir).toContain("D-0001");
  });

  it("Toplantı: the title, the day and the hour reach GÖREVLER as a toplantı", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Toplantı");
    const f = screen.getByRole("form", { name: "Yeni toplantı" });
    expect((within(f).getByRole("button", { name: "Toplantıyı ekle" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Toplantı"), { target: { value: "Müvekkille sulh görüşmesi" } });
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-11-30" } });
    fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: "14:00" } });
    await gonder(f, "Toplantıyı ekle");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = (sayfa(t, "uygulama", "GÖREVLER")[1] ?? []).join("|");
    expect(satir).toContain("Müvekkille sulh görüşmesi");
    expect(satir).toContain("Toplantı");
  });

  it("Süre: the last day is shown with its arithmetic first; only then it can be saved to SÜRELER", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Süre");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Yeni süre" });
    const kaydet = within(f).getByRole("button", { name: "Süreyi kaydet" }) as HTMLButtonElement;
    expect(kaydet.disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(within(f).getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(within(f).getByRole("button", { name: "Son günü hesapla" }));
    expect(within(f).getByText("Güvenli son gün")).toBeTruthy();
    expect(kaydet.disabled).toBe(false);
    // changing an input drops the answer: what was shown is what is saved
    fireEvent.change(within(f).getByLabelText("Tebliğ günü"), { target: { value: "2026-11-03" } });
    expect(kaydet.disabled).toBe(true);
    fireEvent.click(within(f).getByRole("button", { name: "Son günü hesapla" }));
    await gonder(f, "Süreyi kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect(sayfa(t, "uygulama", "SÜRELER")).toHaveLength(2);
    expect((sayfa(t, "uygulama", "SÜRELER")[1] ?? []).join("|")).toContain("D-0001");
  });

  it("Not: on a müvekkil it reaches NOTLAR with that müvekkil", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Not");
    sec("Kurgu");
    // the first result of "Kurgu" is a dosya; choose the müvekkil instead by its option
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Neyle ilgili?" }), { target: { value: "M-0001" } });
    fireEvent.click(within(screen.getByRole("listbox")).getAllByRole("option")[0] as HTMLElement);
    const f = screen.getByRole("form", { name: "Yeni not" });
    fireEvent.change(within(f).getByLabelText("Not"), { target: { value: "Telefonla arandı, belge bekleniyor" } });
    await gonder(f, "Notu ekle");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = (sayfa(t, "uygulama", "NOTLAR")[2] ?? []).join("|");
    expect(satir).toContain("Telefonla arandı, belge bekleniyor");
    expect(satir).toContain("M-0001");
  });

  it("Tahsilat: a dosya gives its müvekkil; the amount reaches the gelir ledger as typed", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Tahsilat");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Tahsilat ekle" });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "7.500,00" } });
    await gonder(f, "Kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = (sayfa(t, "gelir", "KCD Tahsilatlar")[1] ?? []).join("|");
    expect(satir).toContain("7.500,00");
    expect(satir).toContain("M-0001");
  });

  it("Masraf: the expense reaches MASRAF DEFTERİ", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Masraf");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Masraf ekle" });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "450,00" } });
    await gonder(f, "Kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect(sayfa(t, "masraf", "MASRAF DEFTERİ")).toHaveLength(3);
  });

  it("Tebligat: it is not saved until the evrak is checked; then it reaches TEBLİGAT", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Tebligat");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Yeni tebligat" });
    fireEvent.change(within(f).getByLabelText("Tebliğ günü"), { target: { value: "2026-11-20" } });
    fireEvent.change(within(f).getByLabelText("Konu"), { target: { value: "Bilirkişi raporu tebliği" } });
    const dugme = within(f).getByRole("button", { name: "Tebligatı kaydet" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.click(within(f).getByRole("checkbox", { name: "Evraktan kontrol ettim" }));
    expect(dugme.disabled).toBe(false);
    await gonder(f, "Tebligatı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = (sayfa(t, "uygulama", "TEBLİGAT")[1] ?? []).join("|");
    expect(satir).toContain("Bilirkişi raporu tebliği");
    expect(satir).toContain("D-0001");
  });

  it("Belge: the kind and a short instruction open a draft on the dosya page and the window closes", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Belge");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Yeni belge" });
    fireEvent.change(within(f).getByLabelText("Kısa talimat"), { target: { value: "Cevap dilekçesi taslağı" } });
    await gonder(f, "Taslağı aç");
    expect(kapanis.sayi).toBe(1);
    expect(location.hash).toMatch(/^#dosyalar\?k=D-0001&b=/);
  });
});

describe("Yeni: the record, the card and 'bir tane daha'", () => {
  it("opened from a dosya page, that dosya is already chosen with its card, and the form saves without choosing again", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev", { dosya: "D-0001" });
    expect(screen.queryByRole("combobox", { name: "Neyle ilgili?" })).toBeNull();
    expect(within(screen.getByRole("region", { name: "Neyle ilgili?" })).getByText("Kurgu Ltd")).toBeTruthy();
    const f = screen.getByRole("form", { name: "Yeni görev" });
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Vekâletname getirt" } });
    await gonder(f, "Görevi ekle");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect((sayfa(t, "uygulama", "GÖREVLER")[1] ?? [])).toContain("D-0001");
  });

  it("a müvekkil page chooses the müvekkil for a kind that takes one, and nothing for one that takes only a dosya", async () => {
    const t = await hazir();
    ac(t, "Masraf", { muvekkil: "M-0001" });
    expect(within(screen.getByRole("region", { name: "Neyle ilgili?" })).getByText("Açık dosyalar")).toBeTruthy();
    cleanup();
    ac(t, "Duruşma", { muvekkil: "M-0001" });
    expect(screen.getByRole("combobox", { name: "Neyle ilgili?" })).toBeTruthy();
  });

  it("'Kaydedince bir tane daha ekle' keeps the window open on the same kind and record, empties the words and says what was made", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Yeni görev" });
    const kutu = within(f).getByRole("checkbox", { name: "Kaydedince bir tane daha ekle" }) as HTMLInputElement;
    expect(kutu.checked).toBe(false);
    fireEvent.click(kutu);
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Birinci" } });
    fireEvent.change(within(f).getByLabelText("Son gün"), { target: { value: "2026-12-02" } });
    await gonder(f, "Görevi ekle");
    await waitFor(() => expect(screen.getByText(/^Görev .*eklendi\.$/)).toBeTruthy());
    expect(kapanis.sayi).toBe(0);
    expect((within(f).getByLabelText("Ne yapılacak?") as HTMLInputElement).value).toBe("");
    expect((within(f).getByLabelText("Son gün") as HTMLInputElement).value).toBe("2026-12-02");
    expect(screen.getByRole("region", { name: "Neyle ilgili?" })).toBeTruthy();
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "İkinci" } });
    await gonder(f, "Görevi ekle");
    await waitFor(() => expect(sayfa(t, "uygulama", "GÖREVLER")).toHaveLength(3));
  });
});
