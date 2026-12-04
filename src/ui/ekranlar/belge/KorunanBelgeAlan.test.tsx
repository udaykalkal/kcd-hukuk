// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { driveSahte } from "../../../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { sablonuTani } from "../../../servis/korunanSablon";
import { zipYap } from "../../../servis/disaAktar";
import { OturumSaglayici } from "../../kancalar";
import { KorunanBelge } from "./KorunanBelge";
import { taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <KorunanBelge taslak={t} kim="oturum" zaman="2026-11-26" /> : <p>silindi</p>;
}

/**
 * Decision D11 (16-U-09): the engine may suggest for several open fields in one call, but a protected template (Word, UDF) still shows
 * and accepts one field at a time with its preview: nothing is written into the record before "Bu alana uygula" and only that field changes.
 */
describe("a protected template: suggestions are shown and accepted one field at a time", () => {
  it("'Öneri hazırla' asks for the chosen field only, shows it with the current text, and 'Bu alana uygula' fills that one field", async () => {
    const asilBayt = zipYap([["word/document.xml", new TextEncoder().encode("<w:p><w:r><w:t>{{davaci}} ile {{davali}}</w:t></w:r></w:p>")]]);
    const asil = await sablonuTani(asilBayt, "docx", "sablonDosyasi01");
    const drive = driveSahte();
    const oku = drive.oku;
    drive.oku = async (id) => (id === "sablonDosyasi01" ? { ok: true, deger: asilBayt } : oku(id));
    const istemler: string[] = [];
    const t = sahteOturum({ drive, model: { sample: async (istem) => (istemler.push(istem), { text: JSON.stringify({ durum: "oner", metin: "Ali Veli", gerekce: "Dosyada karşı taraf olarak yazılı" }), model: "sahte-model" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");

    const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "D-0001");
    taslakYaz({ ...ilk, asil, paragraflar: asil.alanlar.map((_a, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin: "" })) });
    const alanlar = () => taslakBul(ilk.id)?.paragraflar.map((p) => p.metin);
    render(<OturumSaglayici oturum={t.oturum}><Bagli id={ilk.id} /></OturumSaglayici>);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Öneri hazırla" }));
    });
    await screen.findByText("Gerekçe · Dosyada karşı taraf olarak yazılı");
    // one field asked (the first), shown with what is there now; nothing written yet
    const ek = istemler[0] ?? "";
    expect(ek).toContain('"alan":"davaci"');
    expect(screen.getByText("Mevcut metin: Boş")).toBeTruthy();
    expect(screen.getByText("Ali Veli")).toBeTruthy();
    expect(alanlar()).toEqual(["", ""]);
    // accepting writes that field alone
    fireEvent.click(screen.getByRole("button", { name: "Bu alana uygula" }));
    await waitFor(() => expect(alanlar()).toEqual(["Ali Veli", ""]));
    expect(screen.queryByRole("button", { name: "Bu alana uygula" })).toBeNull();
  });
});

describe("a protected template with open fields", () => {
  for (const [tur, etiket, satirli] of [["docx", "DOCX", true], ["udf", "UDF", false]] as const) {
    it(`${etiket}: offers a marked draft to download while saving waits; the field ${satirli ? "takes several lines" : "is one line"}`, async () => {
      const asilBayt = tur === "docx"
        ? zipYap([["word/document.xml", new TextEncoder().encode("<w:p><w:r><w:t>{{davaci}}</w:t></w:r></w:p>")]])
        : zipYap([["content.xml", new TextEncoder().encode('<template><content><![CDATA[{{davaci}}]]></content><elements><content startOffset="0" length="10"/></elements></template>')]]);
      const asil = await sablonuTani(asilBayt, tur, "sablonDosyasi01");
      const t = sahteOturum({ drive: driveSahte() });
      const ilk = taslakMetinden("Kira şablonu", "x", "2026-11-26T08:00:00Z", "oturum", "");
      taslakYaz({ ...ilk, asil, paragraflar: [{ id: "p1", rol: "govde" as const, metin: "" }] });
      render(<OturumSaglayici oturum={t.oturum}><Bagli id={ilk.id} /></OturumSaglayici>);
      expect(screen.getByLabelText("davaci").tagName).toBe(satirli ? "TEXTAREA" : "INPUT");
      expect((screen.getByRole("button", { name: `${etiket} taslak indir` }) as HTMLButtonElement).disabled).toBe(false);
      expect((screen.getByRole("button", { name: "Drive’a kaydet" }) as HTMLButtonElement).disabled).toBe(true);
      // a paper of no file goes back to Belgeler
      expect(screen.getByRole("link", { name: "‹ Belgeler" }).getAttribute("href")).toBe("#belgeler");
    });
  }
});
