// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { buroSec, OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ofis", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#ayarlar";
});
afterEach(() => {
  cleanup();
  buroSec("");
  localStorage.clear();
});

async function ac(yonetici = true): Promise<SahteOturum> {
  const t = sahteOturum({ anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
  return t;
}
const tab = (t: SahteOturum, ad: string) => t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, ad) as string[][];
/** A row of a settings tab as heading → cell. */
const satir = (t: SahteOturum, ad: string, bul: (r: Record<string, string>) => boolean) => {
  const [bas = [], ...gerisi] = tab(t, ad);
  return gerisi.map((r) => Object.fromEntries(bas.map((b, i) => [String(b), String(r[i] ?? "")]))).find(bul);
};
const yaz = (f: HTMLElement, ad: string, deger: string) => fireEvent.change(within(f).getByLabelText(ad), { target: { value: deger } });
async function yeniPencere(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Büro ekle" }));
  return screen.findByRole("dialog", { name: "Büro ekle" });
}
const buroSatiri = (kod: string) => screen.getByRole("region", { name: `Büro profili · ${kod}` });
const TAKVIM = "yeni@group.calendar.google.com";

describe("Ayarlar › Ofis: Büro ekle", () => {
  it("makes a büro with its calendar, folder and people, and the switch offers it", async () => {
    const t = await ac();
    const f = await yeniPencere();
    yaz(f, "Kısa ad", "ydn");
    yaz(f, "Büro adı", "Yeni Deneme Bürosu");
    yaz(f, "Duruşma takvimi", TAKVIM);
    fireEvent.click(within(f).getByRole("button", { name: "Duruşma takvimi: dene" }));
    expect(await within(f).findByText("“Deneme takvimi” bulundu.")).toBeTruthy();
    // another address: the earlier answer is not left under it
    yaz(f, "Duruşma takvimi", `x${TAKVIM}`);
    expect(within(f).queryByText("“Deneme takvimi” bulundu.")).toBeNull();
    yaz(f, "Duruşma takvimi", TAKVIM);
    // owner, 04.12: the working Drive stays the office's own: the window asks for no folder
    expect(within(f).queryByLabelText(/klasör/i)).toBeNull();
    expect(within(f).queryByRole("checkbox", { name: /Drive/ })).toBeNull();
    fireEvent.click(within(f).getByRole("checkbox", { name: "Ayşe Örnek" }));
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Büro ekle" })).toBeNull());
    expect(satir(t, "BÜROLAR", (r) => r.KOD === "YDN")).toMatchObject({ AD: "Yeni Deneme Bürosu", "ANA BÜRO": "Hayır", "KLASÖR YAZMA": "VAR" });
    // "Görevler de bu takvime yazılsın" is on at first: both roles point at the one calendar
    for (const rol of ["duruşma", "görev"]) expect(satir(t, "TAKVİMLER", (r) => r["BÜRO"] === "YDN" && r.ROL === rol)).toMatchObject({ "TAKVİM ID": TAKVIM, YAZMA: "VAR" });
    expect(satir(t, "KLASÖRLER", (r) => r["BÜRO"] === "YDN")).toBeUndefined();
    expect(satir(t, "EKİP", (r) => r["AD"] === "Ayşe Örnek")?.["BÜRO"]).toContain("+YDN");
    // nothing is missing any more, and the büro is offered everywhere
    await waitFor(() => expect(buroSatiri("YDN").textContent).not.toMatch(/bağlı değil|yalnız okunur|Çalışan seçilmedi/));
    expect(within(screen.getByRole("combobox", { name: "Büro" })).getByRole("option", { name: /^YDN/ })).toBeTruthy();
  });

  it("a calendar the office account cannot reach: the window says which box and why, and nothing is written", async () => {
    const t = await ac();
    const once = JSON.stringify([tab(t, "BÜROLAR"), tab(t, "TAKVİMLER")]);
    const f = await yeniPencere();
    yaz(f, "Kısa ad", "YDN");
    yaz(f, "Büro adı", "Yeni Deneme Bürosu");
    yaz(f, "Duruşma takvimi", "yok@group.calendar.google.com");
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    expect((await within(f).findByRole("alert")).textContent).toMatch(/^Duruşma takvimi: Ofis hesabı bu takvime ulaşamıyor\./);
    expect(JSON.stringify([tab(t, "BÜROLAR"), tab(t, "TAKVİMLER")])).toBe(once);
  });

  it("a read-only calendar is bound, and the büro's line keeps saying what is missing", async () => {
    await ac();
    const f = await yeniPencere();
    yaz(f, "Kısa ad", "YDN");
    yaz(f, "Büro adı", "Yeni Deneme Bürosu");
    yaz(f, "Duruşma takvimi", "okunur@group.calendar.google.com");
    fireEvent.click(within(f).getByRole("button", { name: "Duruşma takvimi: dene" }));
    expect(await within(f).findByText(/bulundu ama yalnız okunur/)).toBeTruthy();
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Büro ekle" })).toBeNull());
    await waitFor(() => expect(buroSatiri("YDN").textContent).toContain("Duruşma takvimi yalnız okunur · Görev takvimi yalnız okunur · Çalışan seçilmedi"));
  });

  it("an existing büro is changed in the same window; empty boxes change nothing, and it can be closed and opened again", async () => {
    const t = await ac();
    const takvimler = JSON.stringify(tab(t, "TAKVİMLER"));
    const duzenle = async () => {
      fireEvent.click(await within(buroSatiri("AYH")).findByRole("button", { name: "Düzenle" }));
      return screen.findByRole("dialog", { name: "AYH · büro" });
    };
    let f = await duzenle();
    expect(within(f).queryByLabelText("Kısa ad")).toBeNull();
    yaz(f, "Büro adı", "Adı Değişen Büro");
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "AYH · büro" })).toBeNull());
    expect(satir(t, "BÜROLAR", (r) => r.KOD === "AYH")?.AD).toBe("Adı Değişen Büro");
    expect(JSON.stringify(tab(t, "TAKVİMLER"))).toBe(takvimler);

    f = await duzenle();
    fireEvent.click(within(f).getByRole("button", { name: "Büroyu kapat" }));
    await waitFor(() => expect(satir(t, "BÜROLAR", (r) => r.KOD === "AYH")?.KAPALI).toBe("Evet"));
    await waitFor(() => expect(buroSatiri("AYH").textContent).toContain("Kapalı"));
    expect(screen.queryByRole("combobox", { name: "Büro" })).toBeNull();

    f = await duzenle();
    fireEvent.click(within(f).getByRole("button", { name: "Büroyu yeniden aç" }));
    await waitFor(() => expect(satir(t, "BÜROLAR", (r) => r.KOD === "AYH")?.KAPALI).toBe("Hayır"));
  });

  it("only an administrator is offered it; the main büro keeps its own small profile window", async () => {
    await ac(false);
    await screen.findByRole("region", { name: "Büro profili · KCD" });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: "Büro ekle" })).toBeNull();
    expect(within(buroSatiri("AYH")).queryByRole("button")).toBeNull();
    cleanup();
    await ac();
    fireEvent.click(await within(await screen.findByRole("region", { name: "Büro profili · KCD" })).findByRole("button", { name: "Düzenle" }));
    expect(await screen.findByRole("dialog", { name: "KCD · büro profili" })).toBeTruthy();
  });
});
