import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { kayitSorunlari } from "./sahteHesapAltin";

describe("20-K-05: every saved calculation remembers what it read", () => {
  it("for each of the 74: the note reads back, carries its readings (or says it read nothing), and a replaced row makes it stale by table name", () => {
    herHesap((h) => expect(kayitSorunlari(h), h.id).toEqual([]));
  });
});
