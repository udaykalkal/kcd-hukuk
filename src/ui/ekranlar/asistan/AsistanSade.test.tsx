// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { AsistanKonusma } from "./AsistanKonusma";
import type { KonusmaDosyasi } from "./konusmaTipleri";

const AN = new Date("2026-11-23T07:00:00Z");
const DOSYA: KonusmaDosyasi = { kayitNo: "D-0001", baslik: "Kurgu – Deneme", klasor: "", oneri: { durusmaGunSonra: null, acikSure: "Cevap" } };

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
});
afterEach(cleanup);

async function kur(dosya?: KonusmaDosyasi, modelli = true) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", ...(modelli ? { model: { sample: async (i: string) => (istemler.push(i), { text: "Yanıt metni", model: "sahte" }) } } : {}) });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <AsistanKonusma simdi={AN} onBelgeAc={() => undefined} {...(dosya ? { dosya } : {})} />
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
const arti = () => fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
const maddeler = () => within(screen.getByRole("menu", { name: "Kaynak ekle" })).getAllByRole("menuitem").map((m) => m.querySelector("span")?.textContent ?? "");
const sec = (ad: string | RegExp) => fireEvent.click(within(screen.getByRole("menu", { name: "Kaynak ekle" })).getByRole("menuitem", { name: ad }));
const satir = () => document.querySelector(".bst-satir-ad")?.textContent ?? "";
const baslangiclar = () => within(screen.getByRole("group", { name: "Başlangıçlar" })).getAllByRole("button");
const baslangicYok = () => expect(screen.queryByRole("group", { name: "Başlangıçlar" })).toBeNull();

describe("2.31: “＋” holds what is attached, the office's templates and one line for the tasks", () => {
  it("no task is listed in it; “Görevler” opens all of them, and “‹ Geri” comes back", async () => {
    await kur();
    arti();
    const ana = maddeler();
    expect(ana.slice(-2)).toEqual(["Ofis şablonları ›", "Görevler ›"]);
    expect(ana).not.toContain("Özetle");
    expect(ana).not.toContain("Belge yaz");
    sec(/^Görevler/);
    const gorevler = maddeler();
    expect(gorevler[0]).toBe("‹ Geri");
    for (const ad of ["Belge yaz", "Özetle", "Karşılaştır", "Eksikleri bul", "Rapor", "Yeni sohbet"]) expect(gorevler).toContain(ad);
    expect(gorevler).not.toContain("Diğer görevler ›");
    sec(/Geri/);
    expect(maddeler()).toEqual(ana);
  });

  it("a task chosen there is the one line in the box", async () => {
    await kur();
    arti();
    sec(/^Görevler/);
    sec(/^Eksikleri bul/);
    expect(satir()).toBe("Eksikleri bul");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("the arrows and Enter choose in the task list, and nothing is sent by it", async () => {
    const istemler = await kur();
    arti();
    sec(/^Görevler/);
    fireEvent.keyDown(kutu(), { key: "ArrowDown" });
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(screen.getByRole("button", { name: /^Görevi kaldır/ })).toBeTruthy();
    expect(istemler).toEqual([]);
  });

  it("an office template is reached from “＋” and starts the writing job with it", async () => {
    await kur();
    arti();
    sec(/^Ofis şablonları/);
    await waitFor(() => expect(satir()).toBe("Belge yaz"));
    sec(/Geri/);
    expect(maddeler().at(-1)).toBe("Görevler ›");
  });

  it("a typed “/” still lists the tasks at once", async () => {
    await kur();
    yaz("/");
    const liste = maddeler();
    expect(liste).toContain("Özetle");
    expect(liste.at(-1)).toBe("Diğer görevler ›");
    expect(liste).not.toContain("Görevler ›");
  });
});

describe("2.31: an empty conversation offers a few calm starts", () => {
  it("on the Asistan page: four, none of them “Emsal bul”, none of them the filled button", async () => {
    await kur();
    expect(baslangiclar().map((b) => b.textContent)).toEqual(["Belge yaz", "Belge özetle", "Tarih ve süreleri çıkar", "Müvekkile yazı"]);
    for (const b of baslangiclar()) expect(b.className).not.toContain("primary");
  });

  it("“Belge yaz” asks the one thing and sends nothing", async () => {
    const istemler = await kur();
    fireEvent.click(screen.getByRole("button", { name: "Belge yaz" }));
    expect(maddeler()).toEqual(["‹ Geri", "Şablonsuz", "Şablonla"]);
    expect(satir()).toBe("Belge yaz");
    expect(istemler).toEqual([]);
    baslangicYok();
  });

  it("a start puts its job in the box and waits for the lawyer", async () => {
    const istemler = await kur();
    fireEvent.click(screen.getByRole("button", { name: "Müvekkile yazı" }));
    expect(satir()).toBe("Müvekkile yazı");
    expect(istemler).toEqual([]);
    baslangicYok();
  });

  it("they go as soon as the lawyer writes", async () => {
    await kur();
    yaz("Kira");
    baslangicYok();
    yaz("");
    expect(baslangiclar()).toHaveLength(4);
  });

  it("in a file's panel they are the file's own, led by its open deadline, with the sentence put into the box", async () => {
    await kur(DOSYA);
    expect(baslangiclar().map((b) => b.textContent)).toEqual(["Dosyayı özetle", "Cevap dilekçesi", "Tarih ve süreleri çıkar"]);
    fireEvent.click(screen.getByRole("button", { name: "Dosyayı özetle" }));
    expect(satir()).toContain("Özetle");
    expect(kutu().value).toBe("Okunan belgeleri ve bu dosyanın bugünkü durumunu özetle.");
  });

  it("with no model there is nothing to start", async () => {
    await kur(undefined, false);
    baslangicYok();
  });
});

describe("2.31: calm", () => {
  it("the line under the box is one short, true sentence", async () => {
    await kur();
    expect(document.querySelector(".bst-gizlilik")?.textContent).toBe("Gelir tutarı, T.C., telefon ve IBAN modele gitmez. Ayrıntı");
    fireEvent.click(screen.getByRole("button", { name: "Ayrıntı" }));
    // it never claims that names stay behind
    expect(document.querySelector(".bst-gizlilik-ayrinti")?.textContent).toContain("Adlar gider");
  });

  it("the box has a plain edge: no ring of colours, nothing turning", () => {
    const css = readFileSync(resolve(process.cwd(), "src/ui/gorunum/asistan.css"), "utf8");
    expect(css).not.toMatch(/conic-gradient|bst-don|--bst-aci/);
    expect(css).toMatch(/\.bst-kutu:focus-within \{[^}]*border-color: var\(--accent\)/);
  });
});
