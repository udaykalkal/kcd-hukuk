// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { dosyaGecmisi, dosyaMesajiEkle, dosyaSohbetiOku, dosyaSohbetiniSec, dosyaSohbetiniTazele, dosyaEtkinAnahtar, sohbetCalisiyor, sohbetDinle } from "../belge/sohbetDurum";
import { SohbetGecmisi } from "./SohbetGecmisi";

afterEach(cleanup);
const ben = (metin: string, at: number) => ({ kim: "ben" as const, metin, at });
const model = (metin: string, at: number) => ({ kim: "model" as const, metin, at });

describe("a file opened again starts with an empty conversation; the earlier ones stay under Geçmiş", () => {
  it("the earlier conversation is not in the panel any more, but is listed, newest first, and reopens", () => {
    dosyaMesajiEkle("G-1", ben("Eski soru bir", 1_000));
    dosyaMesajiEkle("G-1", model("Eski cevap", 2_000));
    dosyaSohbetiniTazele("G-1");
    expect(dosyaSohbetiOku("G-1")).toEqual([]);
    dosyaMesajiEkle("G-1", ben("İkinci soru", 5_000));
    dosyaSohbetiniTazele("G-1");
    expect(dosyaSohbetiOku("G-1")).toEqual([]);
    expect(dosyaGecmisi("G-1").map((s) => s.ilkSoru)).toEqual(["İkinci soru", "Eski soru bir"]);
    dosyaSohbetiniSec("G-1", dosyaGecmisi("G-1")[1]!.anahtar);
    expect(dosyaSohbetiOku("G-1").map((m) => m.metin)).toEqual(["Eski soru bir", "Eski cevap"]);
    // the one that was open is now in the list, nothing was deleted
    expect(dosyaGecmisi("G-1").map((s) => s.ilkSoru)).toEqual(["İkinci soru"]);
  });

  it("an empty fresh conversation is reused, not piled up", () => {
    dosyaMesajiEkle("G-2", ben("Soru", 1));
    dosyaSohbetiniTazele("G-2");
    const a = dosyaEtkinAnahtar("G-2");
    dosyaSohbetiniTazele("G-2");
    expect(dosyaEtkinAnahtar("G-2")).toBe(a);
  });

  it("a turn still running when the file is left keeps its own conversation: the answer lands there and it is listed first", () => {
    dosyaMesajiEkle("G-3", ben("Uzun soru", 10));
    const anahtar = dosyaEtkinAnahtar("G-3");
    sohbetCalisiyor(anahtar, true);
    dosyaSohbetiniTazele("G-3");
    dosyaMesajiEkle("G-3", ben("Yeni soru", 99_000));
    dosyaSohbetiniTazele("G-3");
    dosyaMesajiEkle("G-3", model("Geç gelen cevap", 20), anahtar);
    const g = dosyaGecmisi("G-3");
    expect(g[0]).toMatchObject({ ilkSoru: "Uzun soru", calisiyor: true });
    sohbetCalisiyor(anahtar, false);
    dosyaSohbetiniSec("G-3", anahtar);
    expect(dosyaSohbetiOku("G-3").map((m) => m.metin)).toEqual(["Uzun soru", "Geç gelen cevap"]);
  });

  it("Geçmiş lists each earlier conversation with its first line and date; one tap reopens it", () => {
    function Panel() {
      const n = useSyncExternalStore(sohbetDinle, () => dosyaSohbetiOku("G-4").length, () => 0);
      return <div><SohbetGecmisi kayitNo="G-4" /><output aria-label="mesaj sayisi">{n}</output></div>;
    }
    dosyaMesajiEkle("G-4", ben("Kira alacağı için ne yapılır", new Date("2026-11-20T10:05:00").getTime()));
    dosyaMesajiEkle("G-4", model("Şunlar", new Date("2026-11-20T10:06:00").getTime()));
    dosyaSohbetiniTazele("G-4");
    render(<Panel />);
    expect(screen.getByLabelText("mesaj sayisi").textContent).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Geçmiş" }));
    const satir = screen.getByRole("menuitem", { name: /Kira alacağı için ne yapılır/ });
    expect(satir.textContent).toMatch(/20\.11\.2026/);
    act(() => { fireEvent.click(satir); });
    expect(screen.getByLabelText("mesaj sayisi").textContent).toBe("2");
  });

  it("a conversation picked outside the file (Son konuşmalar) is the one the next opening shows, once", () => {
    dosyaMesajiEkle("G-6", ben("Seçilecek", 1));
    dosyaSohbetiniTazele("G-6");
    dosyaSohbetiniSec("G-6", "G-6", true);
    dosyaSohbetiniTazele("G-6");
    expect(dosyaSohbetiOku("G-6").map((m) => m.metin)).toEqual(["Seçilecek"]);
    dosyaSohbetiniTazele("G-6");
    expect(dosyaSohbetiOku("G-6")).toEqual([]);
  });

  it("nothing is drawn when the file has no earlier conversation", () => {
    render(<SohbetGecmisi kayitNo="G-5" />);
    expect(screen.queryByRole("button", { name: "Geçmiş" })).toBeNull();
  });
});
