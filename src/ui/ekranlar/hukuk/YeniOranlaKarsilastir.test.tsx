// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { hesapModulu } from "../../../servis/hesapModul";
import { hesapNotu } from "../../../servis/hesapSonuc";
import { cetvelSonucu } from "../../ds/cetvelOrnekleri";
import { EskiHesapSatiriGorunum } from "./EskiHesapSatiri";
import { hesapAktarOku, hesapAktarSil, kayitliHesabiCoz } from "./kayitliHesap";

afterEach(() => {
  cleanup();
  hesapAktarSil();
  location.hash = "";
});

/** 20-UB-06: "Yeni oranla karşılaştır" for ALL 74: the saved note of each calculator is read back by the one format, and the line opens that calculator with the same inputs. */
describe("20-UB-06: a saved calculation whose table period was replaced, for all 74", () => {
  it("each saved note names its calculator and its inputs; one that read a table gets the stale line and the action, one that read none says so", () => {
    const hatalar: string[] = [];
    let tablolu = 0;
    let tablosuz = 0;
    for (const h of hesapKatalogu().filter((x) => !x.paket)) {
      try {
        const a = JSON.parse(readFileSync(`src/alan/hesap/altin/${h.id}.json`, "utf8")) as { girdi: { alanlar?: Record<string, string> } & Record<string, string> };
        const alanlar = h.ekran === "MOD" ? (a.girdi.alanlar ?? {}) : (a.girdi as Record<string, string>);
        const onay = new Set((hesapModulu(h.id)?.alanlar ?? []).filter((x) => x.tur === "onay").map((x) => x.ad));
        const girdi = Object.fromEntries(Object.entries(alanlar).flatMap(([k, v]) => (h.alanlar.some((x) => x.ad === k) && String(v).trim() ? [[k, onay.has(k) ? (v === "1" ? "evet" : "hayir") : v]] : [])));
        const not = hesapNotu(h, girdi, cetvelSonucu(h.id));
        const k = kayitliHesabiCoz(not.metin);
        if (!k || k.id !== h.id) throw new Error(`the note is not read back as ${h.id}: ${k?.id}`);
        for (const [ad, v] of Object.entries(girdi)) if (!String(v).includes("\n") && h.alanlar.find((x) => x.ad === ad)?.tur !== "liste" && k.girdi[ad] !== v) throw new Error(`${ad}: ${v} became ${k.girdi[ad]}`);
        if (not.okumalar.length === 0) {
          if (not.tur !== "hesap|[]") throw new Error("a calculator that reads no table does not say so");
          tablosuz += 1;
          continue;
        }
        tablolu += 1;
        render(<EskiHesapSatiriGorunum tablo={not.okumalar[0]?.tablo ?? ""} metin={not.metin} />);
        fireEvent.click(screen.getByRole("button", { name: "Yeni oranla karşılaştır" }));
        if (!location.hash.includes(`modul=${h.id}`)) throw new Error(`opens ${location.hash}`);
        const aktar = hesapAktarOku(h.id);
        if (!aktar || Object.keys(aktar.girdi).length === 0) throw new Error("the inputs are not handed over");
        if (!aktar.eskiSonuc) throw new Error("the saved result is not kept beside the new one");
      } catch (e) {
        hatalar.push(`${h.id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
      cleanup();
      hesapAktarSil();
    }
    expect(hatalar).toEqual([]);
    expect(tablolu + tablosuz).toBe(74);
    expect(tablolu).toBeGreaterThan(20);
  });
});
