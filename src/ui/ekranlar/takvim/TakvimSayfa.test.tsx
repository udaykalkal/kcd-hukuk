// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#takvim";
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

async function yeniDurusma(tarih: string, saat: string) {
  // the page has no add button of its own (19-UB-11): the shell's "Yeni", then the Duruşma tile
  fireEvent.click((await screen.findAllByRole("button", { name: "Yeni" }))[0] as HTMLElement);
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Yeni" })).getByRole("button", { name: "Duruşma" }));
  // the window starts on no dosya: it is chosen ("Neyle ilgili?")
  fireEvent.change(await screen.findByRole("combobox", { name: "Neyle ilgili?" }), { target: { value: "D-0001" } });
  fireEvent.click(within(screen.getByRole("listbox")).getAllByRole("option")[0] as HTMLElement);
  const f = await screen.findByRole("form", { name: "Yeni duruşma" });
  fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: tarih } });
  fireEvent.change(within(f).getByLabelText("Saat"), { target: { value: saat } });
  await act(async () => {
    fireEvent.click(within(f).getByRole("button", { name: "Duruşmayı kaydet" }));
  });
}

describe("Takvim: writing", () => {
  it("a new hearing reaches the sheet and Calendar, no warning line shows (they are equal), and the day shows it", async () => {
    const t = await hazir();
    ac(t);
    await yeniDurusma("2026-11-26", "10:30");
    await waitFor(() => expect(t.takvim.olaylar("kcd.durusma@example.test")).toHaveLength(1));
    expect(screen.queryByText("Google Takvim ile eşit")).toBeNull();
    expect(screen.queryByText(/Takvim'e ulaşılamıyor/)).toBeNull();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    expect(g[1]?.[(g[0] ?? []).indexOf("TARİH")]).toBe("26.11.2026");
    expect(t.takvim.olaylar("kcd.durusma@example.test")).toHaveLength(1);
    expect((await screen.findByRole("status", { name: "Komut sonucu" })).textContent).toContain("Duruşma eklendi");
  });

  it("a Saturday asks for 'Yine de kaydet' before it is written", async () => {
    const t = await hazir();
    ac(t);
    await yeniDurusma("2026-11-28", "10:30");
    const f = await screen.findByRole("form", { name: "Yeni duruşma" });
    const kutu = await within(f).findByRole("checkbox", { name: /Yine de kaydet/ });
    expect(t.takvim.olaylar("kcd.durusma@example.test")).toEqual([]);
    fireEvent.click(kutu);
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Duruşmayı kaydet" }));
    });
    await waitFor(() => expect(t.takvim.olaylar("kcd.durusma@example.test")).toHaveLength(1));
  });

  it("a hearing whose time passed with no result is listed, and one window writes the result and the next day with its own time", async () => {
    const t = await hazir();
    ac(t);
    await yeniDurusma("2026-11-26", "10:30");
    t.ileri(120_000);
    cleanup();
    // the page's clock is moved past the hearing by rendering it later; the session's own clock still says the hearing is ahead, so the row stays in DURUŞMALAR
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-26T20:00:00Z")} />
      </OturumSaglayici>,
    );
    const bildirim = await screen.findByRole("status", { name: "Sonuç bekleyen duruşmalar" });
    expect(bildirim.textContent).toContain("1 duruşmanın sonucu bekleniyor");
    fireEvent.click(within(bildirim).getByRole("button", { name: /Göster$/ }));
    const liste = await screen.findByRole("dialog", { name: "Sonuç bekleyen duruşmalar" });
    await act(async () => {
      fireEvent.click(within(liste).getByRole("button", { name: /^Sonucu gir/ }));
    });
    const d = await screen.findByRole("dialog", { name: "Duruşma sonucu" });
    // everything is in one window: no "İleri"
    expect(within(d).queryByRole("button", { name: "İleri" })).toBeNull();
    fireEvent.change(within(d).getByLabelText("Kısa özet"), { target: { value: "Tanık dinlenecek" } });
    fireEvent.change(within(d).getByLabelText("Sonraki duruşma günü"), { target: { value: "14.01.2027" } });
    fireEvent.blur(within(d).getByLabelText("Sonraki duruşma günü"));
    // the old hour is shown, never copied unseen, and can be changed
    expect((within(d).getByLabelText("Sonraki duruşma saati") as HTMLInputElement).value).toBe("10:30");
    fireEvent.change(within(d).getByLabelText("Sonraki duruşma saati"), { target: { value: "14:15" } });
    expect(d.textContent).toContain("Yeni duruşma: 14.01.2027 · 14:15");
    await act(async () => {
      fireEvent.click(within(d).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => {
      const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
      expect(g[1]?.[(g[0] ?? []).indexOf("SONUÇ")]).toBe("Ertelendi — Tanık dinlenecek");
      expect(g[2]?.[(g[0] ?? []).indexOf("SAAT")]).toBe("14:15");
    });
  });

  it("after an interim ruling the window offers the deadline or task that usually follows (publish 1.14)", async () => {
    const t = await hazir();
    ac(t);
    await yeniDurusma("2026-11-26", "10:30");
    t.ileri(120_000);
    cleanup();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-26T20:00:00Z")} />
      </OturumSaglayici>,
    );
    const bildirim = await screen.findByRole("status", { name: "Sonuç bekleyen duruşmalar" });
    fireEvent.click(within(bildirim).getByRole("button", { name: /Göster$/ }));
    const liste = await screen.findByRole("dialog", { name: "Sonuç bekleyen duruşmalar" });
    await act(async () => {
      fireEvent.click(within(liste).getByRole("button", { name: /^Sonucu gir/ }));
    });
    const d = await screen.findByRole("dialog", { name: "Duruşma sonucu" });
    fireEvent.click(within(d).getByRole("radio", { name: "Ara karar" }));
    fireEvent.change(within(d).getByLabelText("Kısa özet"), { target: { value: "Gider avansı için süre" } });
    await act(async () => {
      fireEvent.click(within(d).getByRole("button", { name: "Kaydet" }));
    });
    expect(await screen.findByRole("button", { name: "Süre ekle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Görev ekle" })).toBeTruthy();
  });

  it("the buttons stay shut until a person is chosen", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    ac(t);
    await screen.findByRole("toolbar", { name: "Takvim araçları" });
    expect(screen.queryByRole("button", { name: /Yeni kayıt/ })).toBeNull(); // no second add button: the shell's "Yeni" is the one
  });
});

describe("Takvim: yeniden eşitle", () => {
  const KCD = "kcd.durusma@example.test";
  const menudenEsitle = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Diğer işlemler" }));
    const madde = await screen.findByRole("menuitem", { name: "Takvimi yeniden eşitle" });
    await act(async () => {
      fireEvent.click(madde);
    });
  };
  /** A hearing with its entry, then the entry gone behind the program's back, then the page opened afresh. */
  async function girdisiKayip(): Promise<SahteOturum> {
    const t = await hazir();
    ac(t);
    await yeniDurusma("2026-11-26", "10:30");
    await waitFor(() => expect(t.takvim.olaylar(KCD)).toHaveLength(1));
    t.takvim.elleSil(KCD, t.takvim.olaylar(KCD)[0]?.id ?? "");
    cleanup();
    location.hash = "#takvim";
    ac(t);
    await screen.findByRole("toolbar", { name: "Takvim araçları" });
    return t;
  }

  it("the ⋯ menu offers it with no calendar error first: a missing entry is put back and the page says so", async () => {
    const t = await girdisiKayip();
    expect(t.takvim.olaylar(KCD)).toEqual([]);
    expect(screen.queryByText(/Takvim'e ulaşılamıyor/)).toBeNull();
    await menudenEsitle();
    await waitFor(() => expect(t.takvim.olaylar(KCD)).toHaveLength(1));
    expect((await screen.findByRole("status", { name: "Takvim eşitleme" })).textContent).toContain("Takvim kayıtlarla eşitlendi.");
  });

  it("when the calendar cannot be reached it does not claim success: the warning line shows", async () => {
    const t = await girdisiKayip();
    t.takvim.hataVer("baglanti_yok", 1000);
    await menudenEsitle();
    expect(await screen.findByText(/Takvim'e ulaşılamıyor/)).toBeTruthy();
    expect(screen.queryByText("Takvim kayıtlarla eşitlendi.")).toBeNull();
  });
});

describe("Takvim: a calendar the program may not write", () => {
  it("says that, not that Calendar can not be reached", async () => {
    const t = sahteOturum();
    const n = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER")?.length ?? 0;
    for (let satir = 2; satir <= n; satir++) t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", satir, 4, "YOK");
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    await screen.findByRole("toolbar", { name: "Takvim araçları" });
    // a hearing made without a calendar choice of its own (the form switches the line off for such a calendar)
    await act(async () => {
      await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-26", saat: "10:30" });
    });
    expect(await screen.findByText(/1 kayıt takvime yazılmıyor: takvimi seçilmemiş ya da yazmaya kapalı/)).toBeTruthy();
    expect(screen.queryByText(/Takvim'e ulaşılamıyor/)).toBeNull();
  });
});
