// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MesajKarti } from "./YanitKartlari";
import type { WebSonucu } from "../../../cekirdek/web";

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

  it("when another key searched for the chosen one, the line says whose", () => {
    render(<MesajKarti m={cevap({ arandi: true, anahtarAdi: "Claude", kaynaklar: KAYNAKLAR })} eylem={eylem} />);
    expect(screen.getByText("Web'de arandı (Claude anahtarıyla)")).toBeTruthy();
  });

  it("an answer that did not search says nothing about the web", () => {
    render(<MesajKarti m={cevap({ arandi: false, kaynaklar: [] })} eylem={eylem} />);
    expect(document.body.textContent).not.toMatch(/Web/);
    cleanup();
    render(<MesajKarti m={cevap(undefined)} eylem={eylem} />);
    expect(document.body.textContent).not.toMatch(/Web/);
  });

  it("2.22.2: with no key that can search, the lawyer is told to add one under every such answer, whatever the question", () => {
    for (const soru of ["İnternette ara: güncel asgari ücret", "whats the temperature today ın istanbul", "TBK 117 ne diyor"]) {
      render(<MesajKarti m={cevap({ arandi: false, yok: true, aramaYok: true, kaynaklar: [] }, soru)} eylem={eylem} />);
      expect(screen.getByText("Web araması için Ayarlar’dan bir Tavily anahtarı ekleyin; yanıt web araması olmadan verildi.")).toBeTruthy();
      cleanup();
    }
  });

  it("2.22.3: a search key that could not search says why", () => {
    for (const [neden, soz] of [["anahtar_red", "Tavily anahtarı kabul edilmedi"], ["limit", "Tavily arama sınırı dolmuş görünüyor"], ["bos", "Web’de sonuç bulunamadı"], ["ulasilamadi", "Tavily’ye ulaşılamadı"], ["soz_yok", "Soruda aranacak bir söz kalmadı"]] as const) {
      render(<MesajKarti m={cevap({ arandi: false, yok: true, aramaYok: true, neden, kaynaklar: [] })} eylem={eylem} />);
      expect(document.body.textContent).toContain(soz);
      cleanup();
    }
  });
});
