// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { YazimNotu } from "./YazimNotu";

afterEach(cleanup);

async function bagli() {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t.oturum;
}

describe("YazimNotu", () => {
  it("says how a typed value will be stored when that differs", async () => {
    const o = await bagli();
    render(
      <OturumSaglayici oturum={o}>
        <YazimNotu tur="dosya" alan="merci" deger="istanbul 23 iş mah." />
      </OturumSaglayici>,
    );
    expect((await screen.findByRole("status")).textContent).toBe("Şöyle kaydedilecek: İstanbul 23. İş Mahkemesi");
  });

  it("says nothing when the value is already in the written form, empty, or has no rule", async () => {
    const o = await bagli();
    const { container } = render(
      <OturumSaglayici oturum={o}>
        <YazimNotu tur="dosya" alan="merci" deger="İstanbul 23. İş Mahkemesi" />
        <YazimNotu tur="dosya" alan="merci" deger="   " />
        <YazimNotu tur="dosya" alan="drive" deger="x" />
      </OturumSaglayici>,
    );
    expect(container.textContent).toBe("");
  });

  it("an edit form says nothing about the value the cell already holds", async () => {
    const o = await bagli();
    const { container } = render(
      <OturumSaglayici oturum={o}>
        <YazimNotu tur="gorev" alan="gorev" deger="CEVAP DİLEKÇESİ" mevcut="CEVAP DİLEKÇESİ" />
      </OturumSaglayici>,
    );
    expect(container.textContent).toBe("");
  });

  it("asks in the warn tone when the rules cannot decide, and does not hide the field", async () => {
    const o = await bagli();
    render(
      <OturumSaglayici oturum={o}>
        <YazimNotu tur="muvekkil" alan="ad" deger="1- ALİ VELİ 2- AYŞE VELİ" />
      </OturumSaglayici>,
    );
    const p = await screen.findByRole("status");
    expect(p.className).toContain("yazim-soru");
    expect(p.textContent).toMatch(/ayrı kayıtlar/);
  });

  it("outside a session it still shows the rule's answer without the team list", () => {
    render(<YazimNotu tur="muvekkil" alan="ad" deger="NUMAN ÖZBEY" />);
    expect(screen.getByRole("status").textContent).toBe("Şöyle kaydedilecek: Numan Özbey");
  });
});
