// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MesajKarti } from "./YanitKartlari";
import { webIstegiMi } from "./WebSatiri";
import type { WebSonucu } from "../../../google/claude";

afterEach(cleanup);
const eylem = { kopyala: false, kopyalandi: false, onKopyala: () => undefined };
const KAYNAKLAR = [
  { baslik: "Resmî Gazete ilanı", adres: "https://www.resmigazete.gov.tr/ilan", alan: "resmigazete.gov.tr" },
  { baslik: "Çalışma Bakanlığı", adres: "https://www.csgb.gov.tr/a", alan: "csgb.gov.tr" },
];
const cevap = (web: WebSonucu | undefined, baslik = "Asgari ücret nedir") => ({ kim: "model" as const, metin: "Yanıt metni", at: 1, ek: { okunan: [], acilabilir: false, baslik, ...(web ? { web } : {}) } });

describe("2.22.1: the quiet line under an answer that searched the web", () => {
  it("'Web'de arandı' with each source as a link (title and domain) that opens in a new tab", () => {
    render(<MesajKarti m={cevap({ arandi: true, kaynaklar: KAYNAKLAR })} eylem={eylem} />);
    expect(screen.getByText("Web'de arandı")).toBeTruthy();
    const bag = screen.getByRole("link", { name: /Resmî Gazete ilanı/ });
    expect(bag.getAttribute("href")).toBe("https://www.resmigazete.gov.tr/ilan");
    expect(bag.getAttribute("target")).toBe("_blank");
    expect(bag.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText("resmigazete.gov.tr")).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("an answer that did not search says nothing about the web", () => {
    render(<MesajKarti m={cevap({ arandi: false, kaynaklar: [] })} eylem={eylem} />);
    expect(document.body.textContent).not.toMatch(/Web/);
    cleanup();
    render(<MesajKarti m={cevap(undefined)} eylem={eylem} />);
    expect(document.body.textContent).not.toMatch(/Web/);
  });

  it("a key with no search says so plainly, but only when the question asked for the web", () => {
    render(<MesajKarti m={cevap({ arandi: false, yok: true, kaynaklar: [] }, "İnternette ara: güncel asgari ücret")} eylem={eylem} />);
    expect(screen.getByText("Bu anahtarla web'de arama yapılamıyor.")).toBeTruthy();
    cleanup();
    render(<MesajKarti m={cevap({ arandi: false, yok: true, kaynaklar: [] }, "TBK 117 ne diyor")} eylem={eylem} />);
    expect(document.body.textContent).not.toMatch(/web/i);
    expect(webIstegiMi("Web'de ara")).toBe(true);
    expect(webIstegiMi("Hukuki hüküm nedir")).toBe(false);
  });
});
