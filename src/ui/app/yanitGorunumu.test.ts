import { describe, expect, it } from "vitest";
import type { KomutYaniti } from "../../oturum/komutKos";
import { yanitGorunumu } from "./yanitGorunumu";

const b = (yaniti: KomutYaniti, geri = false) => ({ komutId: "k1", ad: "dosyaKapat", yaniti, geri });
const ky = (yanit: KomutYaniti["yanit"], uyarilar: KomutYaniti["uyarilar"] = [], etkinlik: string | null = null, geriAlinabilir = true): KomutYaniti => ({ yanit, uyarilar, etkinlik, geriAlinabilir });

describe("yanitGorunumu", () => {
  it("a written command says so, shows its activity line and the warnings, and offers Geri al", () => {
    const g = yanitGorunumu(b(ky({ durum: "yazildi", komutId: "k1" }, [], "Dosya kapandı · D-0118"), false));
    expect(g).toMatchObject({ tur: "tamam", baslik: "Kaydedildi", geriAl: true });
    expect(g.satirlar).toEqual(["Dosya kapandı · D-0118"]);
    const u = yanitGorunumu(b(ky({ durum: "yazildi", komutId: "k1" }, [{ kod: "acik_is_kaldi" }], null)));
    expect(u.satirlar).toEqual(["Açık süre ve görevler listede kalır."]);
  });

  it("an undo says Geri alındı and is not itself undoable", () => {
    expect(yanitGorunumu(b(ky({ durum: "yazildi", komutId: "k1~geri" }), true))).toMatchObject({ tur: "tamam", baslik: "Geri alındı", geriAl: false });
  });

  it("a refusal whose sentence names the field fills it in, in the lawyer's word", () => {
    const g = yanitGorunumu(b(ky({ durum: "reddedildi", kod: "gecersiz_secim", alanlar: ["sorumlu"] })));
    expect(g.baslik).toBe("Sorumlu: listedeki değerlerden biri olmalı.");
    expect(g.satirlar).toEqual([]);
  });

  it("a refusal says why and names the fields", () => {
    const g = yanitGorunumu(b(ky({ durum: "reddedildi", kod: "zorunlu_alan", alanlar: ["neden"] })));
    expect(g.tur).toBe("hata");
    expect(g.baslik).toBe("Neden yazın");
    expect(g.satirlar).toEqual([]);
    expect(g.geriAl).toBe(false);
  });

  it("19-KS-02: a field without a label on the form never shows its internal name", () => {
    const g = yanitGorunumu(b(ky({ durum: "reddedildi", kod: "zorunlu_alan", alanlar: ["icAlanAdi"] })));
    expect(g.baslik).toBe("Bu alan boş bırakılamaz.");
    expect(JSON.stringify(g)).not.toContain("icAlanAdi");
    expect(yanitGorunumu(b(ky({ durum: "reddedildi", kod: "zorunlu_alan", alanlar: ["sorumlu", "neden"] }))).baslik).toBe("Sorumlu seçin, Neden yazın");
  });

  it("a wait and a partial write say the change is on the waiting list", () => {
    expect(yanitGorunumu(b(ky({ durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" })))).toMatchObject({ tur: "bekliyor", baslik: "Yazılamadı, listeye alındı" });
    expect(yanitGorunumu(b(ky({ durum: "kismen", komutId: "k1", kod: "cakisma" })))).toMatchObject({ tur: "kismen", baslik: "Kısmen yazıldı" });
  });

  it("a wait with a known time says how long: it is written by itself, nobody presses anything", () => {
    const g = yanitGorunumu(b(ky({ durum: "bekliyor", komutId: "k1", kod: "kota" })), 24);
    expect(g.satirlar).toEqual(["Google istek sınırına ulaşıldı; biraz sonra yeniden denenecek.", "Yaklaşık 24 sn sonra kendiliğinden yazılacak."]);
    expect(yanitGorunumu(b(ky({ durum: "bekliyor", komutId: "k1", kod: "kota" })), 0).satirlar[1]).toBe("Birazdan kendiliğinden yazılacak.");
  });

  it("a conflict names the cells and points at the waiting item", () => {
    const g = yanitGorunumu(b(ky({ durum: "cakisma", komutId: "k1", cakismalar: [{ ref: { dosya: "f", sekmeId: 1, kayitNo: "D-0118" as never }, alan: "karsi", tablodaki: "Elle", benimki: "Yeni" }] })));
    expect(g).toMatchObject({ tur: "cakisma", bekleyenId: "k1" });
    expect(g.satirlar).toEqual(['D-0118 · karsi: kayıtta "Elle", sizin "Yeni"']);
  });

  it("a long conflict is cut with a count", () => {
    const c = Array.from({ length: 8 }, (_, i) => ({ ref: { dosya: "f", sekmeId: 1, kayitNo: "D-0118" as never }, alan: `a${i}`, tablodaki: "", benimki: "x" }));
    const g = yanitGorunumu(b(ky({ durum: "cakisma", komutId: "k1", cakismalar: c })));
    expect(g.satirlar).toHaveLength(6);
    expect(g.satirlar[5]).toBe("… ve 3 değer daha");
    expect(g.satirlar[0]).toContain('kayıtta boş');
  });
});
