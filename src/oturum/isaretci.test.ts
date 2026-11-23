import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import { acilisDurumu, dosyaIdOku, isaretciOku, isaretciSec, profilOku, profilSil, profilYaz } from "./isaretci";

const SIMDI = new Date("2026-11-23T07:00:00Z");
const UUID = () => "uuid-1";

describe("dosyaIdOku", () => {
  it("takes the id from a Drive link, an open link or a bare id", () => {
    expect(dosyaIdOku("https://docs.google.com/spreadsheets/d/19YRPc7Vs-yCrgBJaewMqYzHeIEsbA7p35x1sghhZsBs/edit?usp=drivesdk")).toBe("19YRPc7Vs-yCrgBJaewMqYzHeIEsbA7p35x1sghhZsBs");
    expect(dosyaIdOku("https://drive.google.com/open?id=abcdefghij1234")).toBe("abcdefghij1234");
    expect(dosyaIdOku("  abcdefghij1234  ")).toBe("abcdefghij1234");
    expect(dosyaIdOku("kısa")).toBeNull();
    expect(dosyaIdOku("")).toBeNull();
  });
});

describe("pointer", () => {
  it("reads no pointer from an empty or nonsense store, never a crash", async () => {
    const d = depoSahte();
    expect(await isaretciOku(d)).toEqual({ ok: true, deger: null });
    await d.yaz("baglanti", { bozuk: true });
    expect(await isaretciOku(d)).toEqual({ ok: true, deger: null });
  });

  it("sets the pointer once, making this copy's number, and keeps it when the file changes", async () => {
    const d = depoSahte();
    const a = await isaretciSec(d, "abcdefghij1234", UUID, SIMDI);
    expect(a).toEqual({ ok: true, deger: { isaretci: { id: "abcdefghij1234", kurulumNo: "K-uuid-1", etkinAt: "2026-11-23T07:00:00.000Z" }, degisti: false } });
    const b = await isaretciSec(d, "https://docs.google.com/spreadsheets/d/zzzzzzzzzz9999/edit", () => "uuid-2", SIMDI);
    expect(b.ok && b.deger.isaretci.kurulumNo).toBe("K-uuid-1");
    expect(b.ok && b.deger.degisti).toBe(true);
    const c = await isaretciSec(d, "zzzzzzzzzz9999", UUID, SIMDI);
    expect(c.ok && c.deger.degisti).toBe(false);
  });

  it("refuses something that is not a file id and leaves the pointer alone", async () => {
    const d = depoSahte();
    await isaretciSec(d, "abcdefghij1234", UUID, SIMDI);
    expect(await isaretciSec(d, "merhaba", UUID, SIMDI)).toEqual({ ok: false, kod: "baglanti_dosya_id", p: { rol: "bağlantı" } });
    const o = await isaretciOku(d);
    expect(o.ok && o.deger?.id).toBe("abcdefghij1234");
  });

  it("passes a broken store on as depo_yok", async () => {
    const d = depoSahte();
    d.bozul();
    expect(await isaretciSec(d, "abcdefghij1234", UUID, SIMDI)).toEqual({ ok: false, kod: "depo_yok" });
  });
});

describe("profile on the device", () => {
  it("keeps only e-mail and short name, never a password", async () => {
    const d = depoSahte();
    await profilYaz(d, { eposta: "a@b.test", kisa: "AY", sifre: "gizli" } as never);
    expect(await profilOku(d)).toEqual({ ok: true, deger: { eposta: "a@b.test", kisa: "AY" } });
    expect(await d.oku("profil")).toEqual({ ok: true, deger: { eposta: "a@b.test", kisa: "AY" } });
    await profilSil(d);
    expect(await profilOku(d)).toEqual({ ok: true, deger: null });
  });
});

describe("acilisDurumu", () => {
  const isa = { ok: true as const, deger: { id: "x", kurulumNo: "K-1", etkinAt: "" } };
  const prof = { ok: true as const, deger: { eposta: "a@b.test", kisa: "AY" } };
  const yok = { ok: true as const, deger: null };

  it("is a first setup without a pointer", () => {
    expect(acilisDurumu(yok, yok, 0)).toEqual({ durum: "ilk_kurulum" });
  });
  it("asks for the person when there is a pointer but no profile", () => {
    expect(acilisDurumu(isa, yok, 0)).toEqual({ durum: "profil_sec" });
  });
  it("shows the earlier session's waiting items before anything connects", () => {
    expect(acilisDurumu(isa, prof, 3)).toEqual({ durum: "onceki_oturum" });
  });
  it("opens the empty shell otherwise", () => {
    expect(acilisDurumu(isa, prof, 0)).toEqual({ durum: "bos_kabuk" });
  });
  it("treats a throwing store as a first setup with a warning", () => {
    expect(acilisDurumu({ ok: false, kod: "depo_yok" }, yok, 0)).toEqual({ durum: "ilk_kurulum", uyari: "depolama_yok" });
  });
});
