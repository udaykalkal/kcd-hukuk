// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { gazeteGetir } from "../../../servis/gazete";
import { Kabuk } from "../../app/Kabuk";
import { KayitEylemleri } from "./KayitEylemleri";
import { OturumSaglayici } from "../../kancalar";

vi.mock("../../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../../servis/gazete")>()), gazeteGetir: vi.fn() }));

const UYG = SAHTE_DOSYA.uygulama ?? "";
const DUR = SAHTE_DOSYA.durusma ?? "";

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  // 2.21: Bugün opens on one day; these tests act on rows of the coming days, so they start on the 14-day view
  localStorage.setItem("kcd2:bugunGorunum", "hafta");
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

function ac(t: SahteOturum, hash: string) {
  location.hash = hash;
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

/** The rows of a tab as objects by heading; the heading row is the first row that holds `kimlik`. */
function satirlar(t: SahteOturum, dosya: string, sekme: string, kimlik = "KCD NO"): Record<string, string>[] {
  const g = t.sheets.hucreler(dosya, sekme) as string[][];
  const b = g.findIndex((r) => r.includes(kimlik));
  return g.slice(b + 1).map((r) => Object.fromEntries((g[b] ?? []).map((h, i) => [h, r[i] ?? ""])));
}

async function menudenSec(satirAdi: string, madde: string) {
  fireEvent.click(await screen.findByRole("button", { name: `${satirAdi} işlemleri` }));
  await act(async () => {
    fireEvent.click(await screen.findByRole("menuitem", { name: madde }));
  });
}

describe("Bugün: görev", () => {
  it("ticking a görev keeps it struck through with its day; ticking again opens it", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    localStorage.removeItem("kcd2:bugunGorunum"); // Gün: the görev of the 25th is in the coming days under it
    ac(t, "#bugun");
    const kutu = await screen.findByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" });
    await act(async () => {
      fireEvent.click(kutu);
      fireEvent.click(kutu);
    });
    // 2.33: the tick is drawn at once and seen for a moment; the write follows, once
    expect((kutu as HTMLInputElement).checked).toBe(true);
    expect(kutu.className).toContain("ke-ciziliyor");
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.DURUM).toBe("Açık");
    await waitFor(() => expect(satirlar(t, UYG, "GÖREVLER")[0]?.DURUM).toBe("Tamamlandı"));
    const ajanda = screen.getByRole("region", { name: "Önümüzdeki günler" });
    const satir = within(ajanda).getByText("Dilekçeyi yaz").closest("li");
    expect(satir?.className).toContain("bitti");
    expect(satir?.textContent).toContain("Tamamlandı 23.11");
    expect((within(ajanda).getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }) as HTMLInputElement).checked).toBe(true);
    await act(async () => {
      fireEvent.click(within(ajanda).getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }));
    });
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.DURUM).toBe("Açık");
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.TAMAMLANMA).toBe("");
  });

  it("'Düzenle' opens the görev form filled in; the new words show on the agenda", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Dilekçeyi yaz", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Görevi düzenle" });
    const alan = within(pencere).getByLabelText("Ne yapılacak?") as HTMLInputElement;
    expect(alan.value).toBe("Dilekçeyi yaz");
    expect((within(pencere).getByLabelText("Son gün") as HTMLInputElement).value).toBe("25.11.2026");
    fireEvent.change(alan, { target: { value: "Cevap dilekçesini yaz" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    expect(await screen.findByText("Cevap dilekçesini yaz")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Görevi düzenle" })).toBeNull();
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.GÖREV).toBe("Cevap dilekçesini yaz");
  });

  it("'Kaldır' asks once; the görev leaves the agenda, its row stays and a copy goes to SİLİNENLER with the reason", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Dilekçeyi yaz", "Kaldır");
    const pencere = await screen.findByRole("dialog", { name: "Görevi kaldır" });
    expect(pencere.textContent).toContain("Bu görev kaldırılsın mı?");
    fireEvent.change(within(pencere).getByLabelText("Neden (isteğe bağlı)"), { target: { value: "Yanlış girildi" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaldır" }));
    });
    await waitFor(() => expect(screen.queryByText("Dilekçeyi yaz")).toBeNull());
    const gorev = satirlar(t, UYG, "GÖREVLER");
    expect(gorev).toHaveLength(1);
    const arsiv = satirlar(t, UYG, "SİLİNENLER", "SİLİNME TARİHİ");
    expect(arsiv).toHaveLength(1);
    expect(arsiv[0]).toMatchObject({ "KCD NO": gorev[0]?.["KCD NO"], NEDEN: "Yanlış girildi" });
  });

  it("before a person is chosen the tick and the menu are disabled, with the reason as a title", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <KayitEylemleri tur="gorev" kayitNo="G-0001-st" baslik="Dilekçeyi yaz" />
      </OturumSaglayici>,
    );
    const menu = screen.getByRole("button", { name: "Dilekçeyi yaz işlemleri" }) as HTMLButtonElement;
    expect(menu.disabled).toBe(true);
    expect(menu.title).toContain("adınızı seçin");
    const kutu = screen.getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }) as HTMLInputElement;
    expect(kutu.disabled).toBe(true);
    expect(kutu.title).toContain("adınızı seçin");
  });
});

describe("Bugün: toplantı", () => {
  it("'Yapıldı' marks the meeting done; 'Düzenle' moves its hour", async () => {
    const t = await hazir();
    await t.oturum.komut("toplantiEkle", { komutId: "t1", baslik: "Müvekkille görüşme", tarih: "2026-11-25", saat: "10:00", dosya: "D-0001" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Müvekkille görüşme", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Toplantıyı düzenle" });
    expect((within(pencere).getByLabelText("Saat") as HTMLInputElement).value).toBe("10:00");
    fireEvent.change(within(pencere).getByLabelText("Saat"), { target: { value: "14:30" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.SAAT).toBe("14:30");
    // 19-F2: on the quiet row "Yapıldı" of a meeting is a line of ⋯
    await menudenSec("Müvekkille görüşme", "Yapıldı");
    expect(satirlar(t, UYG, "GÖREVLER")[0]?.DURUM).toBe("Tamamlandı");
    fireEvent.click(await screen.findByRole("button", { name: "Müvekkille görüşme işlemleri" }));
    expect(await screen.findByRole("menuitem", { name: "Yapıldı; geri al" })).toBeTruthy();
  });
});

describe("Dosya sayfası: İş sekmesi", () => {
  it("a not is corrected and then removed to the archive; its row stays in NOTLAR", async () => {
    const t = await hazir();
    await t.oturum.komut("notEkle", { komutId: "n1", dosya: "D-0001", metin: "Müvekkil aradı" });
    t.ileri(120_000);
    ac(t, "#dosyalar?k=D-0001");
    fireEvent.click(await screen.findByRole("tab", { name: /^İş/ }));
    await menudenSec("Müvekkil aradı", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Notu düzenle" });
    const alan = within(pencere).getByLabelText("Not") as HTMLTextAreaElement;
    expect(alan.value).toBe("Müvekkil aradı");
    fireEvent.change(alan, { target: { value: "Müvekkil aradı, rapor sordu" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    expect(await screen.findByText("Müvekkil aradı, rapor sordu")).toBeTruthy();
    expect(satirlar(t, UYG, "NOTLAR")[0]?.NOT).toBe("Müvekkil aradı, rapor sordu");
    await menudenSec("Müvekkil aradı, rapor sordu", "Kaldır");
    const sor = await screen.findByRole("dialog", { name: "Notu kaldır" });
    await act(async () => {
      fireEvent.click(within(sor).getByRole("button", { name: "Kaldır" }));
    });
    await waitFor(() => expect(screen.queryByText("Müvekkil aradı, rapor sordu")).toBeNull());
    expect(satirlar(t, UYG, "NOTLAR")).toHaveLength(1);
    expect(satirlar(t, UYG, "SİLİNENLER", "SİLİNME TARİHİ")[0]).toMatchObject({ NEDEN: "Kaldırıldı" });
  });

  it("a görev removed from the İş tab leaves the list and sits in the archive", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Harç yatır", dosya: "D-0001", son: "2026-11-30" });
    t.ileri(120_000);
    ac(t, "#dosyalar?k=D-0001");
    fireEvent.click(await screen.findByRole("tab", { name: /^İş/ }));
    await menudenSec("Harç yatır", "Kaldır");
    const sor = await screen.findByRole("dialog", { name: "Görevi kaldır" });
    await act(async () => {
      fireEvent.click(within(sor).getByRole("button", { name: "Kaldır" }));
    });
    await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Harç yatır tamamlandı" })).toBeNull());
    expect(satirlar(t, UYG, "SİLİNENLER", "SİLİNME TARİHİ")).toHaveLength(1);
    expect(satirlar(t, UYG, "GÖREVLER")).toHaveLength(1);
  });

  it("a görev row of the dosya can be ticked and edited from the İş tab", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Harç yatır", dosya: "D-0001", son: "2026-11-30" });
    t.ileri(120_000);
    ac(t, "#dosyalar?k=D-0001");
    fireEvent.click(await screen.findByRole("tab", { name: /^İş/ }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("checkbox", { name: "Harç yatır tamamlandı" }));
    });
    await waitFor(() => expect(satirlar(t, UYG, "GÖREVLER")[0]?.DURUM).toBe("Tamamlandı"));
    const satir = (await screen.findAllByText(/Harç yatır/)).map((x) => x.closest("li")).find((x) => x?.className.includes("ke-satir"));
    expect(satir?.className).toContain("ke-bitti-satir");
  });
});

describe("Dosya sayfası: süre", () => {
  async function sureli(): Promise<SahteOturum> {
    const t = await hazir();
    const y = await t.oturum.komut("sureBelirle", { komutId: "s1", kaynak: "elle", dosya: "D-0001", baslik: "Cevap süresi", sonGun: "2026-12-17", neden: "Tebliğden" });
    expect(y.yanit.durum).toBe("yazildi");
    t.ileri(120_000);
    return t;
  }

  it("'Yapıldı' asks for UYAP and writes the status, the day and who; the row stays struck through", async () => {
    const t = await sureli();
    ac(t, "#dosyalar?k=D-0001");
    await screen.findAllByText(/Kurgu/);
    fireEvent.click(await screen.findByRole("button", { name: "Cevap süresi yapıldı" }));
    const pencere = await screen.findByRole("dialog", { name: "Süre yapıldı" });
    fireEvent.click(within(pencere).getByLabelText("UYAP'a verildi"));
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Yapıldı" }));
    });
    const s = satirlar(t, UYG, "SÜRELER")[0];
    expect(s).toMatchObject({ DURUM: "Yapıldı", TAMAMLANMA: "2026-11-23" });
    expect(s?.["UYAP'A VERİLDİ"]).toContain("AY");
    const satir = (await screen.findAllByText("Cevap süresi")).map((x) => x.closest("li")).find((x) => x?.className.includes("ke-bitti-satir"));
    expect(satir).toBeTruthy();
  });

  it("'Kaldır' needs a reason of three letters, marks the süre cancelled and 'Geri al' brings it back", async () => {
    const t = await sureli();
    ac(t, "#dosyalar?k=D-0001");
    await menudenSec("Cevap süresi", "Kaldır");
    const pencere = await screen.findByRole("dialog", { name: "Süreyi kaldır" });
    const dugme = within(pencere).getByRole("button", { name: "Kaldır" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.change(within(pencere).getByLabelText("Neden"), { target: { value: "ab" } });
    expect(dugme.disabled).toBe(true);
    fireEvent.change(within(pencere).getByLabelText("Neden"), { target: { value: "Yanlış girildi" } });
    expect(dugme.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(dugme);
    });
    expect(satirlar(t, UYG, "SÜRELER")[0]).toMatchObject({ DURUM: "İptal" });
    expect(satirlar(t, UYG, "SÜRELER")).toHaveLength(1);
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Geri al" }));
    });
    expect(satirlar(t, UYG, "SÜRELER")[0]).toMatchObject({ DURUM: "Onaylandı" });
  });

  it("'Düzenle' corrects the days by hand and asks why", async () => {
    const t = await sureli();
    ac(t, "#dosyalar?k=D-0001");
    await menudenSec("Cevap süresi", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Süreyi düzenle" });
    expect((within(pencere).getByLabelText("Son gün") as HTMLInputElement).value).toBe("17.12.2026");
    fireEvent.change(within(pencere).getByLabelText("Son gün"), { target: { value: "2026-12-18" } });
    const kaydet = within(pencere).getByRole("button", { name: "Kaydet" }) as HTMLButtonElement;
    expect(kaydet.disabled).toBe(true);
    fireEvent.change(within(pencere).getByLabelText("Neden değiştiriyorsunuz?"), { target: { value: "Tebliğ günü düzeltildi" } });
    await act(async () => {
      fireEvent.click(kaydet);
    });
    expect(satirlar(t, UYG, "SÜRELER")[0]).toMatchObject({ "SON GÜN": "2026-12-18" });
  });
});

describe("Takvim: duruşma", () => {
  async function durusmali(): Promise<SahteOturum> {
    const t = await hazir();
    const y = await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-12-10", saat: "10:00", sekil: "Fiziki" });
    expect(y.yanit.durum).toBe("yazildi");
    t.ileri(120_000);
    return t;
  }

  it("'Tarihi değiştir' moves the hearing; 'İptal et' needs a reason and archives it", async () => {
    const t = await durusmali();
    ac(t, "#takvim");
    fireEvent.click(await screen.findByRole("button", { name: "Liste" }));
    fireEvent.click(await screen.findByRole("button", { name: / işlemleri$/ }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Tarihi değiştir" }));
    });
    const tasi = await screen.findByRole("dialog", { name: "Duruşmanın tarihini değiştir" });
    expect((within(tasi).getByLabelText("Tarih") as HTMLInputElement).value).toBe("10.12.2026");
    fireEvent.change(within(tasi).getByLabelText("Tarih"), { target: { value: "2026-12-15" } });
    await act(async () => {
      fireEvent.click(within(tasi).getByRole("button", { name: "Kaydet" }));
    });
    expect(satirlar(t, DUR, "DURUŞMALAR")[0]?.TARİH).toMatch(/15\.12\.2026|2026-12-15/);

    fireEvent.click(await screen.findByRole("button", { name: / işlemleri$/ }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Duruşmayı iptal et" }));
    });
    const iptal = await screen.findByRole("dialog", { name: "Duruşmayı iptal et" });
    const dugme = within(iptal).getByRole("button", { name: "Duruşmayı iptal et" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.change(within(iptal).getByLabelText("Neden"), { target: { value: "Müvekkil vazgeçti" } });
    await act(async () => {
      fireEvent.click(dugme);
    });
    const arsiv = satirlar(t, DUR, "SİLİNENLER", "SİLİNME TARİHİ");
    expect(arsiv).toHaveLength(1);
    expect(arsiv[0]?.NEDEN).toContain("Müvekkil vazgeçti");
    expect(satirlar(t, DUR, "DURUŞMALAR")).toHaveLength(1);
  });
});

describe("Bugün: a hearing of today asks for its result only after its hour (U2)", () => {
  it("at 10:00, the 08:00 hearing offers 'Sonucu gir' and the 15:00 one does not", async () => {
    const t = await hazir();
    expect((await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-23", saat: "08:00", sekil: "Fiziki" })).yanit.durum).toBe("yazildi");
    expect((await t.oturum.komut("durusmaEkle", { komutId: "d2", dosya: "D-0001", tarih: "2026-11-23", saat: "15:00", sekil: "Fiziki" })).yanit.durum).toBe("yazildi");
    t.ileri(120_000);
    ac(t, "#bugun");
    await screen.findAllByText(/15:00/);
    // 19-F2: "Sonucu gir" is a line of the row's ⋯ menu; only the 08:00 row has it
    let adet = 0;
    for (const dugme of screen.getAllByRole("button", { name: /işlemleri$/ })) {
      fireEvent.click(dugme);
      adet += screen.queryAllByRole("menuitem", { name: "Sonucu gir" }).length;
      fireEvent.keyDown(document, { key: "Escape" });
    }
    expect(adet).toBe(1);
  });
});

describe("windows name their record; Görevi düzenle", () => {
  it("every window of a görev says which record it acts on, under its title", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25", saat: "10:30" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Dilekçeyi yaz", "Kaldır");
    const kaldir = await screen.findByRole("dialog", { name: "Görevi kaldır" });
    expect(within(kaldir).getByText("Dilekçeyi yaz · D-0001 · 25.11.2026 10:30")).toBeTruthy();
    fireEvent.click(within(kaldir).getByRole("button", { name: "Vazgeç" }));
    await menudenSec("Dilekçeyi yaz", "Düzenle");
    const duzen = await screen.findByRole("dialog", { name: "Görevi düzenle" });
    expect(within(duzen).getByText("Dilekçeyi yaz · D-0001 · 25.11.2026 10:30")).toBeTruthy();
  });

  it("a hearing's date window names the hearing with its day and hour", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-12-10", saat: "10:00", sekil: "Fiziki" });
    t.ileri(120_000);
    ac(t, "#takvim");
    fireEvent.click(await screen.findByRole("button", { name: "Liste" }));
    fireEvent.click(await screen.findByRole("button", { name: / işlemleri$/ }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Tarihi değiştir" }));
    });
    const tasi = await screen.findByRole("dialog", { name: "Duruşmanın tarihini değiştir" });
    expect(tasi.textContent).toContain("D-0001 · 10.12.2026 10:00");
  });

  it("Görevi düzenle also asks Saat and Not, writes them, and a cleared Son gün really empties the cell", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Dilekçeyi yaz", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Görevi düzenle" });
    fireEvent.change(within(pencere).getByLabelText("Saat (isteğe bağlı)"), { target: { value: "09:15" } });
    fireEvent.change(within(pencere).getByLabelText("Not (isteğe bağlı)"), { target: { value: "Harç dekontu eklenecek" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    expect(satirlar(t, UYG, "GÖREVLER")[0]).toMatchObject({ SAAT: "09:15", NOT: "Harç dekontu eklenecek" });

    await menudenSec("Dilekçeyi yaz", "Düzenle");
    const ikinci = await screen.findByRole("dialog", { name: "Görevi düzenle" });
    fireEvent.change(within(ikinci).getByLabelText("Son gün"), { target: { value: "" } });
    fireEvent.change(within(ikinci).getByLabelText("Saat (isteğe bağlı)"), { target: { value: "" } });
    await act(async () => {
      fireEvent.click(within(ikinci).getByRole("button", { name: "Kaydet" }));
    });
    expect(satirlar(t, UYG, "GÖREVLER")[0]).toMatchObject({ SAAT: "", "SON TARİH": "" });
  });

  it("an old Sorumlu value stays selectable as '(eski kayıt)' and is not rewritten unless changed", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    const g = t.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    const b = g.findIndex((r) => r.includes("KCD NO"));
    t.sheets.elleYaz(UYG, "GÖREVLER", b + 2, (g[b] ?? []).indexOf("SORUMLU") + 1, "Ayşe Yılmaz");
    // a later write makes the session read the tab again, with the hand-written old value in it
    await t.oturum.komut("gorevEkle", { komutId: "g2", is: "Başka iş", dosya: "D-0001" });
    t.ileri(120_000);
    ac(t, "#bugun");
    await menudenSec("Dilekçeyi yaz", "Düzenle");
    const pencere = await screen.findByRole("dialog", { name: "Görevi düzenle" });
    const sec = within(pencere).getByLabelText("Sorumlu") as HTMLSelectElement;
    expect(sec.value).toBe("Ayşe Yılmaz");
    expect(within(pencere).getByRole("option", { name: "Ayşe Yılmaz (eski kayıt)" })).toBeTruthy();
    fireEvent.change(within(pencere).getByLabelText("Not (isteğe bağlı)"), { target: { value: "Not düştüm" } });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    expect(satirlar(t, UYG, "GÖREVLER")[0]).toMatchObject({ SORUMLU: "Ayşe Yılmaz", NOT: "Not düştüm" });
  });
});

describe("Dosya sayfası: İş sekmesi satırları", () => {
  it("a row shows the title, the last day with how late, who has it, and no record number; a done one says when", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Harç yatır", dosya: "D-0001", son: "2026-11-20" });
    await t.oturum.komut("gorevEkle", { komutId: "g2", is: "Cevap yaz", dosya: "D-0001", son: "2026-11-30" });
    await t.oturum.komut("toplantiEkle", { komutId: "t1", baslik: "Müvekkille görüşme", tarih: "2026-11-27", saat: "14:30", dosya: "D-0001" });
    await t.oturum.komut("notEkle", { komutId: "n1", dosya: "D-0001", metin: "Müvekkil aradı" });
    t.ileri(120_000);
    ac(t, "#dosyalar?k=D-0001");
    fireEvent.click(await screen.findByRole("tab", { name: /^İş/ }));
    const harc = (await screen.findByText("Harç yatır")).closest("li") as HTMLElement;
    expect(harc.textContent).toContain("son gün 20.11.2026 · 3 gün gecikti");
    // who has it is the small round picture (initials of the team member), not words in the muted line
    expect(harc.querySelector(".avt")?.textContent).toBe("AÖ");
    expect(harc.textContent).not.toMatch(/G-0\d+/);
    expect(harc.title).toMatch(/^G-0\d+/);
    expect(harc.querySelector(".dy-is-gec")).not.toBeNull();
    const cevap = screen.getByText("Cevap yaz").closest("li") as HTMLElement;
    expect(cevap.textContent).toContain("son gün 30.11.2026");
    expect(cevap.querySelector(".dy-is-gec")).toBeNull();
    expect((screen.getByText("Müvekkille görüşme").closest("li") as HTMLElement).textContent).toContain("27.11.2026 14:30");
    expect((screen.getByText("Müvekkil aradı").closest("li") as HTMLElement).textContent).toMatch(/23\.11\.2026/);
    await act(async () => {
      fireEvent.click(screen.getByRole("checkbox", { name: "Cevap yaz tamamlandı" }));
    });
    const bitti = (await screen.findByText("Cevap yaz")).closest("li") as HTMLElement;
    await waitFor(() => expect(bitti.textContent).toContain("Tamamlandı 23.11.2026"));
    expect(bitti.className).toContain("ke-bitti-satir");
  });
});

describe("17-U-03: the small primary action next to a row's ⋯", () => {
  it("a deadline row offers no paper button, on the row or in its menu", async () => {
    const t = await hazir();
    await t.oturum.komut("sureBelirle", { komutId: "s1", kaynak: "elle", dosya: "D-0001", baslik: "Cevap süresi", sonGun: "2026-11-26", neden: "Tebliğden" });
    t.ileri(120_000);
    ac(t, "#bugun");
    for (const m of await screen.findAllByRole("button", { name: /işlemleri$/ })) fireEvent.click(m);
    expect(screen.queryByRole("menuitem", { name: / aç$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: / aç$/ })).toBeNull();
  });

  it("19-F2 item 3: with akilliEylemiGizle the row shows no copy of the action the page header already offers; by default it is shown", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-25", saat: "10:00", sekil: "Fiziki" });
    t.ileri(120_000);
    const no = satirlar(t, DUR, "DURUŞMALAR")[0]?.["KCD NO"] ?? "";
    expect(no).not.toBe("");
    const sar = (gizle: boolean) => (
      <OturumSaglayici oturum={t.oturum}>
        <KayitEylemleri tur="durusma" kayitNo={no} dosya="D-0001" simdi={new Date("2026-11-23T07:00:00Z")} akilliEylemiGizle={gizle} />
      </OturumSaglayici>
    );
    const r = render(sar(false));
    expect(await screen.findByRole("link", { name: "Duruşma hazırlığı" })).toBeTruthy();
    r.unmount();
    render(sar(true));
    await screen.findByRole("button", { name: /işlemleri/ });
    expect(screen.queryByRole("link", { name: "Duruşma hazırlığı" })).toBeNull();
  });

  it("a hearing row within three days of a dava offers its preparation as a link to the Hazırlık tab", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-25", saat: "10:00", sekil: "Fiziki" });
    t.ileri(120_000);
    ac(t, "#bugun");
    fireEvent.click(await screen.findByRole("button", { name: /işlemleri$/ }));
    const baglanti = await screen.findByRole("menuitem", { name: "Duruşma hazırlığı" });
    expect(baglanti.getAttribute("href")).toBe("#dosyalar?k=D-0001&s=hazirlik");
  });
});

describe("the tick of a finished task", () => {
  it("is drawn only where motion is wanted; without it the tick is simply there", () => {
    const css = readFileSync("src/ui/gorunum/kabuk.css", "utf8");
    const kural = /@media \(prefers-reduced-motion: no-preference\) \{\s*input\.ke-onay\.ke-ciziliyor:checked::after \{ animation: ke-tik var\(--t-mid\) var\(--ease\) both; \}\s*\}/;
    expect(css).toMatch(kural);
    expect(css.replace(kural, "")).not.toMatch(/ke-ciziliyor[^{]*\{[^}]*animation/);
  });
});
