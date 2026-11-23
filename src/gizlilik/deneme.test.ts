import { describe, expect, it } from "vitest";
import { temizMetin } from "../cekirdek/temiz";
import { denemeKabul } from "./deneme";
import { hazirla } from "./hazirla";

describe("denemeKabul", () => {
  it("keeps a bare question", () => {
    expect(denemeKabul("  Bir cümleyle merhaba de. ")).toEqual({ ok: true, deger: "Bir cümleyle merhaba de." });
  });

  it("refuses an empty question, a case id, and an 11-digit number", () => {
    const bos = denemeKabul("  ");
    const kayit = denemeKabul("D-0118 ne durumda?");
    const hane = denemeKabul("numara 12345678901");
    expect(bos.ok).toBe(false);
    expect(kayit.ok).toBe(false);
    expect(hane.ok).toBe(false);
    if (!kayit.ok) expect(kayit.kod).toBe("deneme_yasak");
    if (!hane.ok) expect(hane.kod).toBe("deneme_yasak");
    expect(denemeKabul("yıl 2026").ok).toBe(true);
  });

  it("refuses a lowercase case id, an esas, a client title, and pasted document text", () => {
    expect(denemeKabul("d-0118 ne durumda?").ok).toBe(false);
    expect(denemeKabul("m-0007 için not").ok).toBe(false);
    expect(denemeKabul("esas 2026/41").ok).toBe(false);
    expect(denemeKabul("Kurgu Ltd ne yapmalı?").ok).toBe(false);
    expect(denemeKabul("Ayşe Yılmaz hakkında").ok).toBe(false);
    const yapistirma = denemeKabul("DAVACI : Birisi\nKONU : Alacak\n1. Açıklama metni.");
    expect(yapistirma.ok).toBe(false);
    if (!yapistirma.ok) expect(yapistirma.kod).toBe("deneme_yasak");
    expect(denemeKabul("D-01180 beş hane").ok).toBe(true);
  });

  it("still accepts a prepared free question", () => {
    const hazir = hazirla({
      is: "cevap",
      soru: "Bir cümleyle merhaba de.",
      belgeler: [],
      gizlenecekTutarlar: [],
      simdi: "23.11.2026 10:00",
      kim: "deneme",
    });
    expect(hazir.ok).toBe(true);
    if (!hazir.ok) return;
    expect(denemeKabul(temizMetin(hazir.deger.govde.istem)).ok).toBe(true);
  });
});
