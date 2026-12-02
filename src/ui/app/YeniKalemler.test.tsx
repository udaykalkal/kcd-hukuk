// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { YeniMenu } from "./YeniMenu";
import type { YeniBaglami } from "./yeniBaglam";

afterEach(() => {
  cleanup();
  location.hash = "";
  localStorage.clear();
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
    expect((within(f).getByRole("button", { name: "Duruşmayı kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    sec("D-0001");
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-11-26" } });
    fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: "10:30" } });
    await gonder(f, "Duruşmayı kaydet");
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
    await gonder(f, "Görevi kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = sayfa(t, "uygulama", "GÖREVLER")[1] ?? [];
    expect(satir.join("|")).toContain("Bilirkişi raporuna itiraz");
    expect(satir).toContain("D-0001");
  });

  it("Toplantı: the title, the day and the hour reach GÖREVLER as a toplantı", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Toplantı");
    const f = screen.getByRole("form", { name: "Yeni toplantı" });
    expect((within(f).getByRole("button", { name: "Toplantıyı kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Toplantı"), { target: { value: "Müvekkille sulh görüşmesi" } });
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-11-30" } });
    fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: "14:00" } });
    await gonder(f, "Toplantıyı kaydet");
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
    fireEvent.change(within(f).getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: UETS is the default now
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
    await gonder(f, "Notu kaydet");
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
    await gonder(f, "Tahsilatı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const satir = (sayfa(t, "gelir", "KCD Tahsilatlar")[1] ?? []).join("|");
    expect(satir).toContain("7.500,00");
    expect(satir).toContain("M-0001");
  });

  it("19-SB-03 Anlaşma: the müvekkil comes from the chosen dosya; the total is split into instalments and reaches TAKSİTLER", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Anlaşma");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Anlaşma ekle" });
    fireEvent.change(within(f).getByLabelText("Toplam tutar (TL)"), { target: { value: "3.000,00" } });
    fireEvent.change(within(f).getByLabelText("Taksit sayısı"), { target: { value: "3" } });
    await gonder(f, "Anlaşmayı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const taksitler = sayfa(t, "gelir", "TAKSİTLER");
    expect(taksitler).toHaveLength(4);
    // the müvekkil reached the agreement through the chosen dosya
    expect(sayfa(t, "gelir", "KCD Anlaşmalar").flat().join("|")).toContain("M-0001");
  });

  it("Masraf: the expense reaches MASRAF DEFTERİ", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Masraf");
    sec("D-0001");
    const f = screen.getByRole("form", { name: "Masraf ekle" });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "450,00" } });
    await gonder(f, "Masrafı kaydet");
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
    // 16-U-09b: the record has no side for a dava, so the lawyer says it first
    fireEvent.click(within(f).getByRole("button", { name: "Davalı" }));
    fireEvent.click(within(f).getByRole("button", { name: /^Cevap dilekçesi/ }));
    fireEvent.change(within(f).getByLabelText("Kısa talimat"), { target: { value: "Cevap dilekçesi taslağı" } });
    await gonder(f, "Taslağı başlat");
    expect(kapanis.sayi).toBe(1);
    expect(location.hash).toMatch(/^#dosyalar\?k=D-0001&b=/);
  });

  it("Belge: an İhtarname can start with no dosya chosen, and opens from the Belgeler list", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Belge");
    const f = screen.getByRole("form", { name: "Yeni belge" });
    fireEvent.click(within(f).getByRole("button", { name: /^İhtarname/ }));
    await gonder(f, "Taslağı başlat");
    expect(kapanis.sayi).toBe(1);
    expect(location.hash).toMatch(/^#belgeler\?b=/);
  });
});

describe("Yeni: the record, the card and 'bir tane daha'", () => {
  it("opened from a dosya page, that dosya is already chosen with its card, and the form saves without choosing again", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev", { dosya: "D-0001" });
    expect(screen.queryByRole("combobox", { name: "Neyle ilgili?" })).toBeNull();
    // 19-DS-08: the dosya is one line ("Dosya: Kurgu Ltd. · esas"), not the five-row card
    expect(within(screen.getByRole("region", { name: "Neyle ilgili?" })).getByText(/Dosya: Kurgu Ltd\./)).toBeTruthy();
    const f = screen.getByRole("form", { name: "Yeni görev" });
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Vekâletname getirt" } });
    await gonder(f, "Görevi kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect((sayfa(t, "uygulama", "GÖREVLER")[1] ?? [])).toContain("D-0001");
  });

  it("a müvekkil page chooses the müvekkil for a kind that takes one, and nothing for one that takes only a dosya", async () => {
    const t = await hazir();
    ac(t, "Masraf", { muvekkil: "M-0001" });
    expect(within(screen.getByRole("region", { name: "Neyle ilgili?" })).getByText(/M-0001/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Değiştir" })).toBeTruthy();
    cleanup();
    ac(t, "Duruşma", { muvekkil: "M-0001" });
    expect(screen.getByRole("combobox", { name: "Neyle ilgili?" })).toBeTruthy();
  });

  it("'Kaydedince bir tane daha ekle' keeps the window open on the same kind and record, empties the words and says what was made", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Yeni görev" });
    const kutu = within(f).getByRole("switch", { name: "Kaydedince bir tane daha ekle" }) as HTMLInputElement;
    expect(kutu.checked).toBe(false);
    fireEvent.click(kutu);
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Birinci" } });
    fireEvent.change(within(f).getByLabelText("Son gün"), { target: { value: "02.12.2026" } });
    await gonder(f, "Görevi kaydet");
    await waitFor(() => expect(screen.getByText(/^Görev .*eklendi\.$/)).toBeTruthy());
    expect(kapanis.sayi).toBe(0);
    expect((within(f).getByLabelText("Ne yapılacak?") as HTMLInputElement).value).toBe("");
    expect((within(f).getByLabelText("Son gün") as HTMLInputElement).value).toBe("02.12.2026");
    expect(screen.getByRole("region", { name: "Neyle ilgili?" })).toBeTruthy();
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "İkinci" } });
    await gonder(f, "Görevi kaydet");
    await waitFor(() => expect(sayfa(t, "uygulama", "GÖREVLER")).toHaveLength(3));
  });
});

describe("Yeni: the three rows, the last kind, the notice after saving", () => {
  it("19-DS-07: the kinds sit in one grid under three headings: Takvim, Para, Kayıt (replaces the three tabs)", async () => {
    const t = await hazir();
    ac(t, "");
    const ad = (g: string) => within(screen.getByRole("region", { name: g })).getAllByRole("button").map((b) => b.textContent);
    expect(ad("Takvim")).toEqual(["Duruşma", "Süre", "Görev", "Toplantı"]);
    expect(ad("Para")).toEqual(["Tahsilat", "Masraf", "Anlaşma"]);
    expect(ad("Kayıt")).toEqual(["Not", "Tebligat", "Belge", "Dosya", "Müvekkil"]);
  });

  it("19-DS-07: choosing a tile from another heading goes straight to that kind's form (replaces 'choosing another tab chooses the first kind')", async () => {
    const t = await hazir();
    ac(t, "");
    fireEvent.click(screen.getByRole("button", { name: "Görev" }));
    expect(screen.getByRole("form", { name: "Yeni görev" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Türü değiştir" }));
    fireEvent.click(screen.getByRole("button", { name: "Tahsilat" }));
    expect(screen.getByRole("form", { name: "Tahsilat ekle" })).toBeTruthy();
  });

  it("19-DS-07: the last kind per person on this device is MARKED in the grid, not chosen for the lawyer (replaces 'remembers the last kind')", async () => {
    const t = await hazir();
    ac(t, "");
    expect(screen.getByRole("group", { name: "Ne eklenecek" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Masraf" }));
    cleanup();
    ac(t, "");
    expect(screen.getByRole("button", { name: "Masraf" }).getAttribute("data-son")).toBe("true");
    expect(screen.getByRole("button", { name: "Tahsilat" }).getAttribute("data-son")).toBeNull();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("opened from a dosya page the card shows title, court · esas and the next date, and 'değiştir' brings the search box back", async () => {
    const t = await hazir();
    ac(t, "Görev", { dosya: "D-0001" });
    const kart = screen.getByRole("region", { name: "Neyle ilgili?" });
    expect(kart.textContent).toContain("D-0001");
    expect(kart.textContent).toContain("Kurgu Ltd");
    fireEvent.click(within(kart).getByRole("button", { name: "Değiştir" }));
    expect(screen.getByRole("combobox", { name: "Neyle ilgili?" })).toBeTruthy();
  });

  it("after a save the window closes and a notice says what was made with a link, and 'Bir tane daha' opens the same kind on the same dosya", async () => {
    const t = await hazir();
    function Sarmal() {
      const [acik, setAcik] = useState(true);
      return <YeniMenu acik={acik} baslangic="Görev" simdi={SIMDI} baglam={{ dosya: "D-0001" }} onKapat={() => setAcik(false)} />;
    }
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Sarmal />
      </OturumSaglayici>,
    );
    const f = screen.getByRole("form", { name: "Yeni görev" });
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Tebligatı takip et" } });
    await gonder(f, "Görevi kaydet");
    const bildirim = await screen.findByRole("status", { name: "Eklendi" });
    expect(bildirim.textContent).toMatch(/Görev .*eklendi\./);
    expect(within(bildirim).getByRole("link", { name: "Dosyayı aç" }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(bildirim).getByRole("button", { name: "Bir tane daha" })).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Yeni görev" })).toBeNull();
  });

  it("Belge: each kind shows its own one line, none is chosen, and the hint says the instruction is optional", async () => {
    const t = await hazir();
    ac(t, "Belge", { dosya: "D-0001" });
    expect(screen.queryByText("Ofis şablonu")).toBeNull();
    expect(screen.getByText(/Hiçbir iskelet yok/)).toBeTruthy();
    expect(screen.getByText("İsteğe bağlı. Boş bırakırsanız taslak dosyanın bilgileriyle başlar.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Taslağı başlat" }) as HTMLButtonElement).disabled).toBe(true);
    // 16-U-09b: the side of the client comes first on a dava file, nothing chosen for the lawyer
    expect(screen.getByText("Önce müvekkilin bu dosyadaki tarafını seçin.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Davacı" }));
    expect(screen.getByText("Önce belge türünü seçin.")).toBeTruthy();
  });

  it("every form of the window uses the text date field: no browser date input", async () => {
    const t = await hazir();
    for (const k of ["Duruşma", "Görev", "Toplantı", "Süre", "Tebligat"]) {
      ac(t, k, { dosya: "D-0001" });
      expect(document.querySelector('input[type="date"]'), k).toBeNull();
      cleanup();
    }
  });
});

describe("Yeni: the fields each kind asks, and what they save", () => {
  it("Görev: who and which hour reach the row with the dosya", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Görev", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Yeni görev" });
    fireEvent.change(within(f).getByLabelText("Ne yapılacak?"), { target: { value: "Vekâletname getir" } });
    expect((within(f).getByLabelText("Saat (isteğe bağlı)") as HTMLInputElement).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Son gün"), { target: { value: "02.12.2026" } });
    fireEvent.change(within(f).getByLabelText("Saat (isteğe bağlı)"), { target: { value: "09:30" } });
    const kisi = (within(f).getByLabelText("Sorumlu") as HTMLSelectElement).value;
    expect(kisi).not.toBe("");
    await gonder(f, "Görevi kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const g = sayfa(t, "uygulama", "GÖREVLER");
    const satir = g[1] ?? [];
    expect(satir).toContain("09:30");
    expect(satir[(g[0] ?? []).indexOf("SORUMLU")]).toBe(kisi);
  });

  it("Toplantı: the place goes into the note of the row", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Toplantı");
    const f = screen.getByRole("form", { name: "Yeni toplantı" });
    fireEvent.change(within(f).getByLabelText("Toplantı"), { target: { value: "Uzlaşma görüşmesi" } });
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-12-02" } });
    fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: "11:00" } });
    fireEvent.change(within(f).getByLabelText("Yer veya bağlantı"), { target: { value: "Büro toplantı odası" } });
    await gonder(f, "Toplantıyı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect((sayfa(t, "uygulama", "GÖREVLER")[1] ?? []).join("|")).toContain("Yer: Büro toplantı odası");
  });

  it("Tahsilat: choosing an unpaid taksit fills the amount and closes that taksit; the makbuz is kept", async () => {
    const t = await hazir();
    const a = await t.oturum.komut("anlasmaKaydet", { komutId: "yeni-a1", muvekkil: "M-0001", tutar: 3000000, tur: "dosya", taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 2000000 }] });
    expect(a.yanit.durum).toBe("yazildi");
    const kapanis = ac(t, "Tahsilat", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Tahsilat ekle" });
    const secenek = within(f).getByLabelText("Hangi taksiti ödüyor?") as HTMLSelectElement;
    expect(secenek.options).toHaveLength(3);
    fireEvent.change(secenek, { target: { value: secenek.options[1]?.value ?? "" } });
    expect((within(f).getByLabelText("Tutar (TL)") as HTMLInputElement).value).toBe("10.000,00");
    fireEvent.change(within(f).getByLabelText("Makbuz (isteğe bağlı)"), { target: { value: "MKB-77" } });
    await gonder(f, "Tahsilatı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect((sayfa(t, "gelir", "KCD Tahsilatlar")[1] ?? []).join("|")).toContain("MKB-77");
    expect(sayfa(t, "gelir", "TAKSİTLER").map((r) => r.join("|")).join("\n")).toContain("Ödendi");
  });

  it("Tahsilat: a client with no unpaid taksit is not asked which one", async () => {
    const t = await hazir();
    ac(t, "Tahsilat", { dosya: "D-0001" });
    expect(screen.queryByLabelText("Hangi taksiti ödüyor?")).toBeNull();
  });

  it("Masraf: who paid, 'müvekkile yansıtılacak' and the receipt state reach the ledger row", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Masraf", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Masraf ekle" });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "320,00" } });
    fireEvent.change(within(f).getByLabelText("Kim ödedi?"), { target: { value: "Büro" } });
    fireEvent.change(within(f).getByLabelText("Makbuz / fatura"), { target: { value: "Var" } });
    fireEvent.click(within(f).getByRole("switch", { name: "Müvekkile yansıtılacak" }));
    await gonder(f, "Masrafı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    const g = sayfa(t, "masraf", "MASRAF DEFTERİ");
    const son = g[g.length - 1] ?? [];
    expect(son).toContain("Büro");
    expect(son).toContain("Büro üstlenir");
    expect(son).toContain("Var");
  });

  it("Masraf: 'bir tane daha' keeps the kind and the dosya, empties the amount", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Masraf", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Masraf ekle" });
    fireEvent.click(within(f).getByRole("switch", { name: "Kaydedince bir tane daha ekle" }));
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "100,00" } });
    await gonder(f, "Masrafı kaydet");
    await waitFor(() => expect(sayfa(t, "masraf", "MASRAF DEFTERİ")).toHaveLength(3));
    expect(kapanis.sayi).toBe(0);
    expect((within(f).getByLabelText("Tutar (TL)") as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("region", { name: "Neyle ilgili?" }).textContent).toContain("D-0001");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "200,00" } });
    await gonder(f, "Masrafı kaydet");
    await waitFor(() => expect(sayfa(t, "masraf", "MASRAF DEFTERİ")).toHaveLength(4));
  });

  it("Tebligat: the day plus a chosen rule proposes the süre with its arithmetic, and one save writes both rows", async () => {
    const t = await hazir();
    const kapanis = ac(t, "Tebligat", { dosya: "D-0001" });
    const f = screen.getByRole("form", { name: "Yeni tebligat" });
    expect(within(f).queryByLabelText("Kural")).toBeNull();
    fireEvent.change(within(f).getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.change(within(f).getByLabelText("Konu"), { target: { value: "Gerekçeli karar" } });
    fireEvent.click(within(f).getByRole("checkbox", { name: "Evraktan kontrol ettim" }));
    fireEvent.change(within(f).getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    expect(within(f).getByText("Güvenli son gün")).toBeTruthy();
    await gonder(f, "Tebligatı kaydet");
    await waitFor(() => expect(kapanis.sayi).toBe(1));
    expect((sayfa(t, "uygulama", "TEBLİGAT")[1] ?? []).join("|")).toContain("Gerekçeli karar");
    expect(sayfa(t, "uygulama", "SÜRELER")).toHaveLength(2);
  });

  it("'Takvime ekle' is on Duruşma, Görev, Toplantı and Süre, and on none of the other kinds", async () => {
    const t = await hazir();
    for (const k of ["Duruşma", "Görev", "Toplantı", "Süre"]) {
      ac(t, k, { dosya: "D-0001" });
      expect(screen.getByRole("switch", { name: /^Takvime ekle/ }), k).toBeTruthy();
      cleanup();
    }
    for (const k of ["Not", "Tahsilat", "Masraf", "Tebligat"]) {
      ac(t, k, { dosya: "D-0001" });
      expect(screen.queryByRole("switch", { name: /^Takvime ekle/ }), k).toBeNull();
      cleanup();
    }
  });

  it("the müvekkil card shows what is waiting to be paid", async () => {
    const t = await hazir();
    await t.oturum.komut("anlasmaKaydet", { komutId: "yeni-a2", muvekkil: "M-0001", tutar: 500000, tur: "dosya", taksitler: [{ vade: "2026-12-01", tutar: 500000 }] });
    ac(t, "Not", { muvekkil: "M-0001" });
    const kart = screen.getByRole("region", { name: "Neyle ilgili?" });
    expect(kart.textContent).toContain("Bekleyen taksit");
    expect(kart.textContent).toContain("5.000,00 TL");
  });
});
