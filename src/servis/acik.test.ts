import { describe, expect, it } from "vitest";
import { bellekDefter } from "../google/kopya";
import { anlasmaYaz, bellekDustu, davetliKuyruk, degistiCumlesi, driveListe, odeyenler, takvimOnar } from "./acik";

describe("açık adımlar", () => {
  it("names who changed a cell and when, and drops device text after 30 days", () => {
    expect(degistiCumlesi("AY", "10:00")).toBe("AY 10:00'te değiştirdi");
    expect(bellekDustu("2026-01-01", "2026-01-31")).toBe(false);
    expect(bellekDustu("2026-01-01", "2026-02-02")).toBe(true);
    expect(bellekDustu("", "2026-11-22")).toBe(false);
  });

  it("writes KDV and STOPAJ together or not at all", () => {
    const d = bellekDefter(false, [{ kayit: "A-0001", hucre: { kdv: "", stopaj: "" } }]);
    expect(anlasmaYaz(d, "", "", "a1", "A-0001", "18", "").durum).toBe("reddedildi");
    expect(d.oku("A-0001", "kdv")).toBe("");
    expect(anlasmaYaz(d, "", "", "a2", "A-0001", "18", "20").durum).toBe("yazildi");
    expect(d.oku("A-0001", "stopaj")).toBe("20");
    const canli = bellekDefter(true, [{ kayit: "A-0001", hucre: { kdv: "", stopaj: "" } }]);
    expect(anlasmaYaz(canli, "", "", "a3", "A-0001", "18", "20").durum).toBe("reddedildi");
  });

  it("builds the ödeyen list from kısaltma and queues guests only after a write", () => {
    expect(odeyenler([" AY ", "", "AY", "SK"])).toEqual(["AY", "SK"]);
    expect(davetliKuyruk(false, "E-0001", ["a@b.test"]).durum).toBe("reddedildi");
    expect(davetliKuyruk(true, "E-0001", ["a@b.test"])).toMatchObject({ durum: "kuyrukta", davetli: ["a@b.test"] });
    expect(takvimOnar(false, "E-0001").durum).toBe("reddedildi");
    expect(takvimOnar(true, "E-0001")).toMatchObject({ durum: "kuyrukta", kayit: "E-0001" });
  });

  it("pages Drive by the time it was given and counts a copy on the sheet budget", () => {
    const eski = driveListe({ zaman: "2026-01-01", simdi: "2026-08-01", adet: 200, hata: false, sayac: 3 });
    expect(eski.goster).toBe(false);
    const sayfa = driveListe({ zaman: "2026-11-01", simdi: "2026-11-22", adet: 200, hata: false, sayac: 3 });
    expect(sayfa.daha).toBe(true);
    expect(sayfa.gorunen).toBe(150);
    expect(sayfa.sayac).toBe(4);
    expect(driveListe({ zaman: "2026-11-01", simdi: "2026-11-22", adet: 2, hata: true, sayac: 0 }).metin).toBe("listelenemedi");
  });
});
