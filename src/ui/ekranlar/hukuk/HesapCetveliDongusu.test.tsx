// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { hesapModulu } from "../../../servis/hesapModul";
import { OturumSaglayici } from "../../kancalar";
import { HesapEkrani } from "./HesapEkrani";
import { baslangicDegeri, motorDegerleri } from "./hesapForm";
import { hesapAktarYaz } from "./kayitliHesap";

/**
 * 20-UB-02 (the owner's rule: all of the catalogue): for each of the 74 calculators the golden file's input goes through the
 * new page. (A) The form's values turn into exactly the engine input of the golden (nothing lost, nothing added that changes a
 * figure). (B) The page opens with that input and draws the one ledger; a calculator that reads no table must print the
 * golden's main figure (the calculators that read a table are compared with their goldens in the core's own loop, where the
 * made-up tables are). With HESAP_CETVEL_EKRAN_CIKTI set it writes the count `araclar/hesapSayim.mjs` prints.
 */
beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

type Altin = { girdi: unknown; sonuc: { ok: boolean; sonuc?: { buyuk?: string }; cikti?: { buyuk?: string }; buyuk?: string } };

function altinGirdisi(id: string, ekran: string): { alanlar: Record<string, string>; listeler: Record<string, string[][]>; buyuk: string | undefined } {
  const a = JSON.parse(readFileSync(`src/alan/hesap/altin/${id}.json`, "utf8")) as Altin;
  const g = a.girdi as { alanlar?: Record<string, string>; listeler?: Record<string, string[][]> };
  const alanlar = ekran === "MOD" ? (g.alanlar ?? {}) : (a.girdi as Record<string, string>);
  return { alanlar, listeler: ekran === "MOD" ? (g.listeler ?? {}) : {}, buyuk: a.sonuc.ok ? (a.sonuc.sonuc?.buyuk ?? a.sonuc.cikti?.buyuk ?? a.sonuc.buyuk) : undefined };
}

async function bagli(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

const PAKET_ORNEK: Record<string, Record<string, string>> = {
  "iscilik-paketi": { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", ihbarIste: "evet", harcIste: "evet", harcTuru: "pesin", giderIste: "evet", taraf: "2", vekaletIste: "evet" },
  "icra-paketi": { ana: "250.000,00", tur: "yasal", faizBas: "2025-01-10", takip: "2025-03-03", hesap: "2026-03-20", evre: "once" },
  "kira-paketi": { mevcut: "20.000,00", yenileme: "2026-03-20", donemBasi: "2026-03-20", davaTarihi: "2026-04-01", artisSarti: "yok", kesinlesme: "2026-10-01", sonAy: "2026-12-01", faizBitis: "2026-11-23", vadeli: "hayir", faiz: "yasal" },
};

describe("20-UB-02: the three packages on the same page", () => {
  it("each draws one ledger whose parts are sections; a part that cannot be worked out says why and the rest stands", async () => {
    const t = await bagli();
    const hatalar: string[] = [];
    let tamam = 0;
    for (const h of hesapKatalogu().filter((x) => x.paket)) {
      hesapAktarYaz({ id: h.id, girdi: PAKET_ORNEK[h.id] ?? {}, eskiSonuc: "" });
      try {
        render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={h.id} onTablolar={() => undefined} simdi={new Date("2026-11-23T07:00:00Z")} onGeri={() => undefined} /></OturumSaglayici>);
        const sayfa = screen.getByRole("region", { name: h.ad });
        const defter = within(sayfa).getAllByRole("region", { name: "Sonuç" })[0] as HTMLElement;
        // the made-up office holds no table: a package whose every part needs one says which table, calmly; the others stand with the parts that can be worked out
        const kirik = defter.querySelector(".hc-red");
        if (kirik) {
          if (!/girilmedi/.test(kirik.textContent ?? "")) throw new Error(`refused without saying which table: ${kirik.textContent}`);
          if (!sayfa.querySelector(".hk-tablo-eksik")) throw new Error("the waiting line that names the tables is missing"); // and, for an administrator, opens them
        } else {
          if (sayfa.querySelectorAll(".hk-parcalar details, .hk-parcalar p").length < 1) throw new Error("no parts drawn");
          if (within(defter).getAllByRole("row").length < 3) throw new Error("the ledger has no part lines");
        }
        tamam += 1;
      } catch (e) {
        hatalar.push(`${h.id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
      cleanup();
      sessionStorage.clear();
    }
    if (process.env.HESAP_PAKET_EKRAN_CIKTI) writeFileSync(process.env.HESAP_PAKET_EKRAN_CIKTI, JSON.stringify({ n: tamam, toplam: 3 }));
    expect(hatalar).toEqual([]);
    expect(tamam).toBe(3);
  });
});

describe("20-UB-02: all 74 through the one calculator page", () => {
  const liste = hesapKatalogu().filter((h) => !h.paket);

  it("(A) the form's values give exactly the golden's engine input, for all 74", () => {
    const hatalar: string[] = [];
    for (const h of liste) {
      const g = altinGirdisi(h.id, h.ekran);
      const modulOnay = new Set((hesapModulu(h.id)?.alanlar ?? []).filter((a) => a.tur === "onay").map((a) => a.ad));
      const ui = Object.fromEntries(Object.entries(g.alanlar).map(([k, v]) => [k, modulOnay.has(k) ? (v === "1" ? "evet" : "hayir") : v]));
      const motor = motorDegerleri(h, ui, modulOnay, new Set(Object.keys(g.listeler)));
      for (const [k, v] of Object.entries(g.alanlar)) {
        if (!h.alanlar.some((a) => a.ad === k)) continue; // a key the catalogue does not list is not typed on a form
        if ((v ?? "").trim() !== "" && motor[k] !== v) hatalar.push(`${h.id}.${k}: ${v} → ${motor[k]}`);
      }
      // a field the golden leaves empty must not become a typed value that changes a table's answer
      for (const a of h.alanlar) if (a.tablo && !(g.alanlar[a.ad] ?? "").trim() && motor[a.ad] !== undefined) hatalar.push(`${h.id}.${a.ad} typed from nothing`);
    }
    expect(hatalar).toEqual([]);
    void baslangicDegeri;
  });

  it("(B) each opens with the golden's input and draws the ledger; a calculator that reads no table prints the golden's figure", async () => {
    const t = await bagli();
    const acilan: string[] = [];
    const hatalar: string[] = [];
    for (const h of liste) {
      const g = altinGirdisi(h.id, h.ekran);
      const modulOnay = new Set((hesapModulu(h.id)?.alanlar ?? []).filter((a) => a.tur === "onay").map((a) => a.ad));
      const ui = Object.fromEntries(Object.entries(g.alanlar).map(([k, v]) => [k, modulOnay.has(k) ? (v === "1" ? "evet" : "hayir") : v]));
      hesapAktarYaz({ id: h.id, girdi: ui, eskiSonuc: "", listeler: g.listeler });
      try {
        render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={h.id} onTablolar={() => undefined} simdi={new Date("2026-11-23T07:00:00Z")} onGeri={() => undefined} /></OturumSaglayici>);
        const sayfa = screen.getByRole("region", { name: h.ad });
        const defter = within(sayfa).getByRole("region", { name: "Sonuç" });
        if (h.tablolar.length === 0 && g.buyuk !== undefined) {
          const fig = defter.querySelector(".hc-buyuk")?.textContent;
          if (fig !== g.buyuk) throw new Error(`prints ${fig} instead of ${g.buyuk}`);
        }
        if (defter.querySelector(".hc-red") && h.tablolar.length === 0 && g.buyuk !== undefined) throw new Error("refused");
        acilan.push(h.id);
      } catch (e) {
        hatalar.push(`${h.id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
      cleanup();
      sessionStorage.clear();
    }
    if (process.env.HESAP_CETVEL_EKRAN_CIKTI) writeFileSync(process.env.HESAP_CETVEL_EKRAN_CIKTI, JSON.stringify({ n: acilan.length, toplam: 74, eksik: liste.map((h) => h.id).filter((i) => !acilan.includes(i)) }));
    expect(hatalar).toEqual([]);
    expect(acilan.length).toBe(74);
  }, 180_000);
});
