import { describe, expect, it } from "vitest";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { herHesap } from "../alan/hesap/herHesap";
import * as kapi from "./hesapSonuc";
import { hesapOkumaciHazirla, hesapSonucu } from "./hesapSonuc";
import { BUGUN } from "./sahteHesapAltin";

describe("20-K-16: the door of the calculator screens", () => {
  it("exports what the screens need", () => {
    for (const ad of ["eskiOnayNedeni", "giydirilmisAlani", "giydirilmisEkle", "hesapNotu", "hesapNotunuCoz", "hesapSonucu", "onaylandiMi", "paketMi", "tarifeGunu", "tarifeGunuSatiri", "hesapOkumaciHazirla", "PAKET_IDLERI"]) {
      expect(ad in kapi, ad).toBe(true);
    }
  });

  it("a page that is not connected gets an empty reader: every table missing, never a figure (all 74)", () => {
    herHesap((h) => {
      const okuma = hesapOkumaciHazirla(null, BUGUN);
      const r = hesapSonucu(h.id, sahteGirdi(h), okuma, BUGUN);
      expect(okuma.okumalar(), h.id).toEqual([]);
      // nothing was read from any table: whatever the calculator says, no office figure is in it
      if (r.ok) expect(r.okumalar, h.id).toEqual([]);
      if (r.ok) expect(r.tarifeGunleri, h.id).toEqual([]);
    });
  });
});
