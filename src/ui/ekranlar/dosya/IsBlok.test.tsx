// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { DosyaSayfa } from "./Dosya";

const SAAT = new Date("2026-11-22T09:00:00.000Z");

function ofis(): OfisIzgara {
  return {
    davalar: [["KCD NO", "DAVA KONUSU", "DURUM"], ["D-0118", "İstinaf", "Açık"]],
    icra: [],
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: [],
    durusmalar: [],
  };
}

afterEach(() => cleanup());

describe("görev ve not on the case page", () => {
  it("shows no invented row and keeps the save closed", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <DosyaSayfa no="D-0118" okuma={ofis()} simdi={SAAT} giris="agentsiz" />
      </OturumSaglayici>,
    );
    fireEvent.click(screen.getByRole("tab", { name: /^İş/ }));
    expect(screen.getByText("Bu dosyada açık görev yok.")).toBeTruthy();
    expect(screen.getByText("Bu dosyada not yok.")).toBeTruthy();
    expect(screen.getAllByText("Kaydedilmedi. Kaydetmek için önce büroyu açın ve adınızı seçin.").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("textbox", { name: "Görev" }), { target: { value: "Dilekçeyi hazırla" } });
    fireEvent.click(screen.getByRole("button", { name: "Görevi tut" }));
    expect(screen.getByText("Dilekçeyi hazırla")).toBeTruthy();
    expect(screen.getAllByText("Kaydedilmedi. Kaydetmek için önce büroyu açın ve adınızı seçin.").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("textbox", { name: "Not" }), { target: { value: "Kısa not" } });
    fireEvent.click(screen.getByRole("button", { name: "Notu tut" }));
    expect(screen.getByText("Kısa not")).toBeTruthy();
  });
});
