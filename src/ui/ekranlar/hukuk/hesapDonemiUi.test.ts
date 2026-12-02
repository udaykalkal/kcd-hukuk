import { describe, expect, it } from "vitest";
import { hesapDonemiOku as oku, hesapTuru } from "../../../alan/hukuk/sorgular";
import * as ui from "./hesapDonemiUi";

const okumalariOku = (tur: string) => oku({ tur });

describe("19-UB-16: the note's stored period (screen side)", () => {
  it("what is written is read back; the plain 'not' when nothing dated was read", () => {
    const o = [{ tablo: "kidem-tavani", gun: "2026-11-23", bas: "2026-07-01", bit: "2026-12-31" }];
    expect(hesapTuru([])).toBe("not");
    expect(okumalariOku(hesapTuru(o))).toEqual(o);
  });
  it("an old note, another type or a broken value is unknown, never stale", () => {
    expect(okumalariOku("not")).toBeNull();
    expect(okumalariOku("hesap|{bozuk")).toBeNull();
    expect(okumalariOku("hesap|[]")).toBeNull();
    expect(okumalariOku('hesap|[{"tablo":"x","gun":"2026-13","bas":"2026-01-01"}]')).toBeNull();
  });
});

describe("19-SA-03: the screen has no copy of the core's reader", () => {
  it("the screen's file hands on the core's own functions", () => {
    expect(ui.hesapTuru).toBe(hesapTuru);
    expect("okumalariOku" in ui).toBe(false);
  });
});
