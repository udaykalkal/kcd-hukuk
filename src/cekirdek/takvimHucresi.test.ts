import { describe, expect, it } from "vitest";
import { takvimHucresiKimlik, takvimHucresiOku, takvimHucresiSecim, takvimHucresiYaz, takvimIsteniyor } from "./takvimHucresi";

describe("takvimHucresi", () => {
  it("reads the four states and the invited names", () => {
    expect(takvimHucresiOku("")).toEqual({ durum: "bos", kimlik: "", kisiler: [] });
    expect(takvimHucresiOku(undefined).durum).toBe("bos");
    expect(takvimHucresiOku(" YOK ")).toEqual({ durum: "yok", kimlik: "", kisiler: [] });
    expect(takvimHucresiOku("ekle|AB, GCB")).toEqual({ durum: "ekle", kimlik: "", kisiler: ["AB", "GCB"] });
    expect(takvimHucresiOku("a1b2c3|AB")).toEqual({ durum: "kimlik", kimlik: "a1b2c3", kisiler: ["AB"] });
    expect(takvimHucresiOku("|AB").durum).toBe("bos");
  });

  it("writes back exactly what it reads", () => {
    for (const ham of ["", "yok", "ekle", "ev_1", "ekle|AB,GCB", "ev_1|AB", "yok|SK"]) expect(takvimHucresiYaz(takvimHucresiOku(ham))).toBe(ham);
  });

  it("a choice keeps an entry's id and replaces the names; switching off drops the id", () => {
    expect(takvimHucresiSecim("", "ekle", ["AB"])).toBe("ekle|AB");
    expect(takvimHucresiSecim("ev_1|AB", "ekle", ["GCB"])).toBe("ev_1|GCB");
    expect(takvimHucresiSecim("ev_1|AB", "yok")).toBe("yok");
    expect(takvimHucresiSecim("yok", "ekle")).toBe("ekle");
  });

  it("writing an id keeps the names", () => {
    expect(takvimHucresiKimlik("ekle|AB,GCB", "ev_9")).toBe("ev_9|AB,GCB");
    expect(takvimHucresiKimlik("", "ev_9")).toBe("ev_9");
  });

  it("an empty cell wants an entry only for a hearing", () => {
    expect(takvimIsteniyor(takvimHucresiOku(""), true)).toBe(true);
    expect(takvimIsteniyor(takvimHucresiOku(""), false)).toBe(false);
    expect(takvimIsteniyor(takvimHucresiOku("yok"), true)).toBe(false);
    expect(takvimIsteniyor(takvimHucresiOku("ekle"), false)).toBe(true);
    expect(takvimIsteniyor(takvimHucresiOku("ev_1"), false)).toBe(true);
  });
});
