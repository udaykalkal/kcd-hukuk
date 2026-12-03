// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { AsistanKonusma } from "./AsistanKonusma";

const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

async function kur(modelli = true) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", ...(modelli ? { model: { sample: async (i: string) => (istemler.push(i), { text: "Yanıt metni", model: "sahte" }) } } : {}) });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <AsistanKonusma simdi={AN} onBelgeAc={() => undefined} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await screen.findByLabelText("Asistana yazın");
  return istemler;
}

const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
const yaz = (v: string) => fireEvent.change(kutu(), { target: { value: v } });

describe("18-A-01 the composer", () => {
  it("19-AS-01, 2.22.3: has ＋, the “Web’de ara” switch the owner asked for, and send (the separate / button is gone); nothing of the old bar is left", async () => {
    await kur();
    const grup = screen.getByRole("group", { name: "Yazma denetimleri" });
    expect(within(grup).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Kaynak ekle", "Web’de ara", "Gönder"]);
    const metin = document.body.textContent ?? "";
    for (const yasak of ["Araçlar", "Agent", "Hesap aç", "Şablonla yaz", "Ayrıca", "Dosya asistanı"]) expect(metin).not.toContain(yasak);
    expect(screen.queryByRole("group", { name: "Çalışma türü" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Hızlı işler" })).toBeNull();
  });

  it("the line under the box is the exact sentence of what is hidden where, once", async () => {
    await kur();
    // 19-F1 (point 9): one short quiet line; the full sentence opens from "Ayrıntı" and is not on screen until asked
    const kisa = "Gelir tutarları, telefon, T.C. ve banka numaraları modele gitmez.";
    const tam = "Belgelerdeki gelir tutarları ile telefon, T.C. ve banka numaraları modele gitmez. Soruya kendi yazdığınız tutar gider.";
    expect(document.body.textContent?.split(kisa).length).toBe(2);
    expect(document.body.textContent).not.toContain(tam);
    fireEvent.click(screen.getByRole("button", { name: "Ayrıntı" }));
    expect(document.body.textContent?.split(tam).length).toBe(2);
  });

  it("/oz then Enter sets the chip Özetle and leaves the typed text as it was", async () => {
    await kur();
    yaz("kira alacağı /oz");
    const liste = await screen.findByRole("menu", { name: "Kaynak ekle" });
    // typing letters filters the tasks of the one list (sources are not offered while filtering)
    expect(within(liste).getAllByRole("menuitem")[0]?.textContent).toContain("Özetle");
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(screen.getByRole("button", { name: "Görevi kaldır: Özetle" })).toBeTruthy();
    expect(kutu().value).toBe("kira alacağı");
    expect(screen.queryByRole("menu", { name: "Kaynak ekle" })).toBeNull();
  });

  it("2.19.1: a typed / opens exactly the list the ＋ opens (same items, same order, one line each); letters filter; Escape closes and leaves the text", async () => {
    await kur();
    const satirlar = () => within(screen.getByRole("menu", { name: "Kaynak ekle" })).getAllByRole("menuitem").map((o) => o.textContent);
    yaz("/");
    const slashIle = satirlar();
    expect(document.querySelector(".bst-komutlar")).toBeNull();
    fireEvent.keyDown(kutu(), { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "Kaynak ekle" })).toBeNull();
    expect(kutu().value).toBe("/");
    yaz("");
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    expect(satirlar()).toEqual(slashIle);
    expect(slashIle[slashIle.length - 1]).toBe("Diğer görevler ›");
    fireEvent.keyDown(document, { key: "Escape" });
  });

  it("20-UA-05: Escape pressed while the focus is on ＋ closes the list and nothing else (a side sheet's own Escape is told it was handled)", async () => {
    await kur();
    const arti = screen.getByRole("button", { name: "Kaynak ekle" });
    fireEvent.click(arti);
    expect(screen.getByRole("menu", { name: "Kaynak ekle" })).toBeTruthy();
    arti.focus();
    // `fireEvent` answers false when the page cancelled the key: that is what keeps a panel's own Escape from closing the whole panel
    expect(fireEvent.keyDown(arti, { key: "Escape" })).toBe(false);
    expect(screen.queryByRole("menu", { name: "Kaynak ekle" })).toBeNull();
    // with no layer open the key is left alone
    expect(fireEvent.keyDown(arti, { key: "Escape" })).toBe(true);
  });

  it("/ozetle and /özetle offer the same commands; arrows move and Esc closes leaving the text", async () => {
    await kur();
    yaz("/ozetle");
    const a = (await screen.findAllByRole("menuitem")).map((o) => o.textContent);
    yaz("/özetle");
    expect((await screen.findAllByRole("menuitem")).map((o) => o.textContent)).toEqual(a);
    yaz("/dil");
    expect((await screen.findAllByRole("menuitem")).map((o) => o.textContent)[0]).toContain("Dilekçe ya da belge yaz");
    yaz("/");
    const hepsi = await screen.findAllByRole("menuitem");
    expect(hepsi.length).toBeGreaterThan(5);
    fireEvent.keyDown(kutu(), { key: "ArrowDown" });
    expect(screen.getAllByRole("menuitem").filter((o) => o.getAttribute("data-secili") === "true")).toHaveLength(1);
    fireEvent.keyDown(kutu(), { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "Kaynak ekle" })).toBeNull();
    expect(kutu().value).toBe("/");
  });

  it("/yeni, /maskele and /model are commands too", async () => {
    await kur();
    yaz("/maskele");
    fireEvent.keyDown(kutu(), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Kaynaklar" }));
    expect(screen.getByRole("button", { name: "Maskelemeyi kapat" })).toBeTruthy();
    yaz("/model");
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(await screen.findByRole("button", { name: "Tamam" })).toBeTruthy();
  });

  it("plain writing with no chip is sent as an answer to a question (cevap)", async () => {
    const istemler = await kur();
    yaz("Kira artış oranı nedir?");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
    });
    expect(await screen.findByText("Yanıt metni")).toBeTruthy();
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("GÖREV\nSoruyu yanıtla");
    expect(istemler[0]).toContain("Kira artış oranı nedir?");
  });

  it("the + menu offers the computer (no helper text: point 9); with no model nothing can be sent", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    const menu = screen.getByRole("menu", { name: "Kaynak ekle" });
    expect(within(menu).getByRole("menuitem", { name: /Bilgisayardan ekle/ }).textContent).toBe("Bilgisayardan ekle");
    cleanup();
    await kur(false);
    expect(kutu().disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("18-A-05 suggestions that fit, and the quiet hint", () => {
  it("19-AS-01: the empty page is the box alone: no example rows, no heading", async () => {
    await kur();
    expect(screen.queryByRole("list", { name: "Öneriler" })).toBeNull();
    expect(screen.queryByText("Nasıl yardımcı olabilirim?")).toBeNull();
    expect(kutu().placeholder).toBe("Sorun ya da / ile görev seçin");
  });

  it("'…dilekçe yaz' shows the hint; pressing it sets the chip and keeps the text; ignoring it sends as cevap", async () => {
    const istemler = await kur();
    yaz("Kira alacağı için dilekçe yaz");
    const ipucu = screen.getByRole("button", { name: "Öneri: Dilekçe yaz olarak çalıştır" });
    fireEvent.click(ipucu);
    expect(screen.getByRole("button", { name: "Görevi kaldır: Dilekçe ya da belge yaz" })).toBeTruthy();
    expect(kutu().value).toBe("Kira alacağı için dilekçe yaz");
    expect(screen.queryByRole("button", { name: /^Öneri:/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaldır: Dilekçe ya da belge yaz" }));
    expect(screen.getByRole("button", { name: /^Öneri:/ })).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await screen.findByText("Yanıt metni");
    expect(istemler[0]).toContain("GÖREV\nSoruyu yanıtla");
  });

  it("a plain question shows no hint", async () => {
    await kur();
    yaz("Kira artış oranı nedir?");
    expect(screen.queryByRole("button", { name: /^Öneri:/ })).toBeNull();
  });
});
