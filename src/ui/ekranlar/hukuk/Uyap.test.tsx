// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { udfYap } from "../../../servis/uyap.sahte";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

// a made-up paper; no real names
const RAPOR = `T.C.
İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ
ESAS NO : 2025/123
BİLİRKİŞİ RAPORU
DAVACI : Örnek Gıda A.Ş.
Mahkemenizin ara kararı ile tarafımıza tevdi edilen dosyada inceleme yapılmıştır.
RAPOR TARİHİ : 18.11.2026`;

const TAKVIMLER = ["kcdgorev@group.calendar.example.test", "kcd.durusma@example.test", "ayh@group.calendar.example.test"];

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#hukuk";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );

async function birak(dosyalar: File[]) {
  const girdi = screen.getByLabelText("UYAP evrakı") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(girdi, { target: { files: dosyalar } });
  });
}
const udf = (metin: string, ad = "evrak.udf") => new File([udfYap(metin) as BlobPart], ad);

describe("Hukuk › UYAP", () => {
  it("sits after Süre hesabı; empty, it is one large drop card that says what is read, no view switch", async () => {
    ac(await hazir());
    const sekmeler = (await screen.findAllByRole("tab")).map((s) => s.textContent);
    expect(sekmeler.slice(0, 3)).toEqual(["Süre hesabı", "UYAP", "Hesapla"]);
    fireEvent.click(screen.getByRole("tab", { name: "UYAP" }));
    const alan = await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    expect(within(alan).getByText("UYAP'tan indirdiğiniz evrakı buraya bırakın")).toBeTruthy();
    expect(within(alan).getByText(/UDF veya PDF, birden çok dosya olabilir/)).toBeTruthy();
    expect(within(alan).getByRole("button", { name: "Dosya seç" })).toBeTruthy();
    expect(screen.getByText(/siz onaylamadan hiçbir şey kaydedilmez/i)).toBeTruthy();
    expect(screen.queryByRole("group", { name: "UYAP görünümü" })).toBeNull();
  });

  it("2.24: a PDF this computer cannot read is read through Drive; a readable paper never goes there", async () => {
    const yuklenen: string[] = [];
    const t = sahteOturum({
      belgeler: {
        kokler: async () => ({ ok: true, deger: [] }),
        liste: async () => ({ ok: false, kod: "klasor_bulunamadi" }),
        ara: async () => ({ ok: true, deger: [] }),
        metin: async () => ({ ok: false, kod: "belge_metinsiz" }),
        yuklemeMetni: async (ad) => (yuklenen.push(ad), { ok: true, deger: RAPOR }),
      },
    });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    const alan = await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    expect(within(alan).getByText(/okunamayan PDF \(tarama gibi\) Drive’da okunur/)).toBeTruthy();
    await birak([udf(RAPOR), new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "tarama.pdf")]);
    const liste = await screen.findByRole("region", { name: "Gelen evrak" });
    expect(within(liste).getAllByRole("button")).toHaveLength(2);
    expect(liste.textContent).not.toContain("Okunamadı");
    expect(yuklenen).toEqual(["tarama.pdf"]);
  });

  it("a dropped UDF is read and listed; a scan says Okunamadı; nothing is kept on this device", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf(RAPOR), new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "tarama.pdf")]);
    const liste = await screen.findByRole("region", { name: "Gelen evrak" });
    const satirlar = within(liste).getAllByRole("button");
    expect(satirlar).toHaveLength(2);
    // newest first: the scan was the second file
    expect(satirlar[0]?.textContent).toContain("Okunamadı");
    expect(satirlar[1]?.textContent).toContain("Bilirkişi raporu · İst. 3. Asliye Ticaret");
    expect(satirlar[1]?.textContent).toContain("2025/123 Esas · 18.11.2026");
    expect(satirlar[1]?.textContent).toContain("Eşleşmedi");
    expect(JSON.stringify(Object.keys(localStorage))).not.toMatch(/uyap|evrak/i);
    fireEvent.click(screen.getByRole("button", { name: "Tebligatlar" }));
    expect(screen.getByText("Gelen evrak arasında tebligat yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Duruşma farkları" }));
    expect(screen.getByText(/UYAP'taki duruşma günleri listedekilerle aynı/)).toBeTruthy();
  }, 20_000); // slow only when the whole suite loads the computer (about 1 s alone)

  it("the window: fields for correction, Hangi dosya?, the proposals as switches; confirming writes the süre in one command", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf(RAPOR)]);
    fireEvent.click(within(await screen.findByRole("region", { name: "Gelen evrak" })).getByRole("button"));
    const p = await screen.findByRole("dialog", { name: /Bilirkişi raporu/ });
    expect((within(p).getByLabelText("Esas no") as HTMLInputElement).value).toBe("2025/123");
    expect((within(p).getByLabelText("Türü") as HTMLSelectElement).value).toBe("bilirkisi");
    const secim = within(p).getByRole("region", { name: "Hangi dosya?" });
    expect(within(secim).getByRole("button", { name: "Yeni dosya aç" })).toBeTruthy();
    fireEvent.click(within(secim).getByRole("button", { name: /^D-0001/ }));

    const oneri = await within(p).findByRole("region", { name: "Öneriler" });
    const sure = within(oneri).getByRole("switch", { name: /Süre: Bilirkişi raporuna itiraz/ }) as HTMLInputElement;
    expect(sure.checked).toBe(true);
    expect(within(oneri).getByText(/^HMK m\. 281\/1/)).toBeTruthy();
    // the Drive folder is missing: the switch is off and says why
    const drive = within(oneri).getByRole("switch", { name: /Drive klasörüne/ }) as HTMLInputElement;
    expect(drive.checked).toBe(false);
    expect(drive.disabled).toBe(true);
    const dugme = within(oneri).getByRole("button", { name: "Onayla ve kaydet" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    expect(within(oneri).getByText("Tebliğ tarihini yazın.")).toBeTruthy();
    fireEvent.change(within(oneri).getByLabelText("Tebliğ tarihi?"), { target: { value: "2026-11-20" } });
    expect(within(oneri).getByText(/Ulaşma 20\.11\.2026 · tebliğ sayılır 25\.11\.2026/)).toBeTruthy();
    expect(dugme.disabled).toBe(true);
    // the adli tatil switch is visible and off; a deadline inside the recess is extended only while it is off (HMK m.103-104)
    const tatil = within(oneri).getByRole("switch", { name: /Adli tatilde görülen iş/ }) as HTMLInputElement;
    expect(tatil.checked).toBe(false);
    expect(within(oneri).getByText(/HMK m\.103/)).toBeTruthy();
    fireEvent.change(within(oneri).getByLabelText("Tebliğ tarihi?"), { target: { value: "2026-07-10" } });
    fireEvent.change(within(oneri).getByLabelText("Nasıl geldi?"), { target: { value: "Fiziki" } });
    const sonTatilsiz = (oneri.querySelector(".hk-adimlar") as HTMLElement).textContent;
    fireEvent.click(tatil);
    const sonTatilli = (oneri.querySelector(".hk-adimlar") as HTMLElement).textContent;
    expect(sonTatilli).not.toBe(sonTatilsiz);
    fireEvent.click(tatil);
    fireEvent.change(within(oneri).getByLabelText("Nasıl geldi?"), { target: { value: "UETS" } });
    fireEvent.change(within(oneri).getByLabelText("Tebliğ tarihi?"), { target: { value: "2026-11-20" } });
    fireEvent.click(within(oneri).getByRole("checkbox", { name: "Evraktan kontrol ettim" }));
    expect(dugme.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(dugme);
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Bilirkişi raporu/ })).toBeNull());
    expect(await screen.findByText(/UYAP evrakı işlendi/)).toBeTruthy();
    const sureler = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "SÜRELER") as string[][];
    expect(sureler.map((r) => r.join("|")).join("\n")).toContain("Bilirkişi raporuna itiraz");
    const tebligat = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "TEBLİGAT") as string[][];
    expect(tebligat.map((r) => r.join("|")).join("\n")).toContain("D-0001");
    expect(within(screen.getByRole("region", { name: "Gelen evrak" })).getByText("Onaylandı")).toBeTruthy();
  });

  it.each([
    ["left on", false, 2],
    ["switched off", true, 0],
  ])("Takvime ekle starts on; %s, the süre and the görev reach the calendar accordingly", async (_ad, kapat, adet) => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf(RAPOR)]);
    fireEvent.click(within(await screen.findByRole("region", { name: "Gelen evrak" })).getByRole("button"));
    const p = await screen.findByRole("dialog", { name: /Bilirkişi raporu/ });
    fireEvent.click(within(within(p).getByRole("region", { name: "Hangi dosya?" })).getByRole("button", { name: /^D-0001/ }));
    const oneri = await within(p).findByRole("region", { name: "Öneriler" });
    const takvim = within(oneri).getByRole("switch", { name: "Takvime ekle" }) as HTMLInputElement;
    expect(takvim.checked).toBe(true);
    if (kapat) fireEvent.click(takvim);
    fireEvent.change(within(oneri).getByLabelText("Tebliğ tarihi?"), { target: { value: "2026-11-20" } });
    fireEvent.click(within(oneri).getByRole("checkbox", { name: "Evraktan kontrol ettim" }));
    await act(async () => {
      fireEvent.click(within(oneri).getByRole("button", { name: "Onayla ve kaydet" }));
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Bilirkişi raporu/ })).toBeNull());
    await act(() => new Promise<void>((r) => setTimeout(r, 100)));
    const olaylar = () => TAKVIMLER.flatMap((id) => t.takvim.olaylar(id)).map((o) => o.baslik).sort();
    await waitFor(() => expect(olaylar()).toHaveLength(adet));
    if (adet) {
      expect(olaylar().join(" | ")).toMatch(/Görev · Bilirkişi raporunu incele/);
      expect(olaylar().join(" | ")).toMatch(/Bilirkişi raporuna itiraz/);
    }
  });

  it("a hearing day that differs from the list: listed under Duruşma farkları; the lawyer picks UYAP's day and the hearing moves", async () => {
    const t = await hazir();
    expect((await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2027-03-05", saat: "09:00" })).yanit.durum).toBe("yazildi");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf("T.C.\nANKARA 7. ASLİYE HUKUK MAHKEMESİ\nDURUŞMA ZAPTI\nESAS NO : 2024/88\nDURUŞMA TARİHİ : 20/11/2026\nduruşmanın 12/03/2027 günü saat 10:30'a bırakılmasına karar verildi.")]);
    fireEvent.click(within(await screen.findByRole("region", { name: "Gelen evrak" })).getByRole("button"));
    let p = await screen.findByRole("dialog", { name: /Duruşma zaptı/ });
    fireEvent.click(within(within(p).getByRole("region", { name: "Hangi dosya?" })).getByRole("button", { name: /^D-0001/ }));
    fireEvent.click(within(p).getByRole("button", { name: "Kapat" }));
    fireEvent.click(screen.getByRole("button", { name: "Duruşma farkları" }));
    const farklar = screen.getByRole("region", { name: "Duruşma farkları" });
    expect(within(farklar).getByText("UYAP'ta 12.03.2027, listede 05.03.2027")).toBeTruthy();
    fireEvent.click(within(farklar).getByRole("button"));
    p = await screen.findByRole("dialog", { name: /Duruşma zaptı/ });
    const oneri = within(p).getByRole("region", { name: "Öneriler" });
    expect((within(oneri).getByRole("switch", { name: /Duruşma gününü düzelt/ }) as HTMLInputElement).checked).toBe(true);
    const secim = within(oneri).getByRole("group", { name: "Hangi duruşma günü doğru" });
    // N-06: nothing moves unless the lawyer picks the paper's day
    expect(within(secim).getByRole("button", { name: "Listedeki 05.03.2027" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(secim).getByRole("button", { name: "UYAP'taki 12.03.2027" }));
    // a zabıt starts no süre: no süre switch and no tebliğ day asked
    expect(within(oneri).queryByRole("switch", { name: /Süre:/ })).toBeNull();
    await act(async () => {
      fireEvent.click(within(oneri).getByRole("button", { name: "Onayla ve kaydet" }));
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Duruşma zaptı/ })).toBeNull());
    const durusmalar = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR") as string[][];
    expect(durusmalar.map((r) => r.join("|")).join("\n")).toContain("12.03.2027");
    expect(durusmalar.map((r) => r.join("|")).join("\n")).not.toContain("05.03.2027");
  });

  it("F02: a paper whose save only waits is not marked approved until it is written; giving it up leaves it to do", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf(RAPOR)]);
    const onayla = async () => {
      fireEvent.click(within(await screen.findByRole("region", { name: "Gelen evrak" })).getByRole("button"));
      const p = await screen.findByRole("dialog", { name: /Bilirkişi raporu/ });
      const secim = within(p).queryByRole("region", { name: "Hangi dosya?" });
      const dosya = secim && within(secim).queryByRole("button", { name: /^D-0001/ });
      if (dosya) fireEvent.click(dosya);
      const oneri = await within(p).findByRole("region", { name: "Öneriler" });
      fireEvent.change(within(oneri).getByLabelText("Tebliğ tarihi?"), { target: { value: "2026-11-20" } });
      fireEvent.click(within(oneri).getByRole("checkbox", { name: "Evraktan kontrol ettim" }));
      await act(async () => {
        fireEvent.click(within(oneri).getByRole("button", { name: "Onayla ve kaydet" }));
      });
      await waitFor(() => expect(screen.queryByRole("dialog", { name: /Bilirkişi raporu/ })).toBeNull());
    };
    const liste = () => within(screen.getByRole("region", { name: "Gelen evrak" }));
    t.hava.yazHatasi = true;
    await onayla();
    expect(liste().getByText("Bekliyor")).toBeTruthy();
    expect(liste().queryByText("Onaylandı")).toBeNull();
    // given up: nothing was written, so the paper is open again
    await act(async () => {
      await t.oturum.bekleyenVazgec(t.oturum.al().bekleyen.map((b) => b.id), true);
    });
    expect(liste().getByText("Tanındı")).toBeTruthy();
    await onayla();
    expect(liste().getByText("Bekliyor")).toBeTruthy();
    t.hava.yazHatasi = false;
    await act(async () => {
      await t.oturum.bekleyenDene(t.oturum.al().bekleyen[0]?.id);
    });
    await waitFor(() => expect(liste().getByText("Onaylandı")).toBeTruthy());
  });

  it("not connected: the paper is read, but there is no save button", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    await screen.findByRole("region", { name: "Evrak bırakma alanı" });
    await birak([udf(RAPOR)]);
    expect(await screen.findByRole("region", { name: "Gelen evrak" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Onayla ve kaydet" })).toBeNull();
  });
});
