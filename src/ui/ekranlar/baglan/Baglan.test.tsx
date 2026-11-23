// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Oturum } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BaglanPaneli } from "./Baglan";

afterEach(cleanup);

function kur(kaynakVar = true, haric: string[] = []): { o: Oturum; f: { cagriSayisi(): number } } {
  const t = sahteOturum({ kaynakYok: !kaynakVar, haric });
  return { o: t.oturum, f: t.sheets };
}

async function ac(o: Oturum) {
  render(
    <OturumSaglayici oturum={o}>
      <BaglanPaneli />
    </OturumSaglayici>,
  );
  await waitFor(() => expect(o.al().acilis).not.toBeNull());
}

describe("connect panel", () => {
  it("asks for the connection file on a new device", async () => {
    const { o } = kur();
    await ac(o);
    expect(screen.getByText("Bağlantı dosyasını seçin")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tablolara bağlan" })).toBeNull();
  });

  it("refuses text that is not a file link and says so", async () => {
    const { o } = kur();
    await ac(o);
    fireEvent.change(screen.getByLabelText("Bağlantı dosyası bağlantısı"), { target: { value: "merhaba" } });
    fireEvent.click(screen.getByRole("button", { name: "Seç" }));
    expect((await screen.findByRole("alert")).textContent).toContain("geçersiz dosya kimliği");
  });

  it("connects on the button only, ticks, lists each file, then asks who is at the keyboard", async () => {
    const { o, f } = kur();
    await ac(o);
    fireEvent.change(screen.getByLabelText("Bağlantı dosyası bağlantısı"), { target: { value: `https://docs.google.com/spreadsheets/d/${SAHTE_BAGLANTI_DOSYASI}/edit` } });
    fireEvent.click(screen.getByRole("button", { name: "Seç" }));
    const dugme = await screen.findByRole("button", { name: "Tablolara bağlan" });
    expect(f.cagriSayisi()).toBe(0);
    await act(async () => {
      fireEvent.click(dugme);
    });
    await screen.findByText("Tablolara bağlı.");
    expect(screen.getByText("Müvekkiller")).toBeTruthy();
    expect(screen.getByText(/1 satır · 2 tablo/)).toBeTruthy();
    expect(screen.getByRole("form", { name: "Kim çalışıyor" })).toBeTruthy();
    expect((document.body.textContent ?? "").includes("gizli1")).toBe(false);
  });

  it("shows the dry-connect report with totals and no cell values", async () => {
    const { o } = kur();
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    await ac(o);
    const r = screen.getByRole("region", { name: "Kuru bağlantı raporu" });
    expect(r.textContent).toContain("6 dosya");
    expect(r.textContent).toContain("0 bulgu");
    expect(r.textContent).toContain("Okumada sorun bulunmadı.");
    expect(r.textContent).toContain("Masraf defteri: 1 satır · 0 emekli · 0 numarasız");
    expect(r.textContent).not.toContain("Kurgu Ltd");
    expect(screen.getByRole("button", { name: "Raporu kopyala" })).toBeTruthy();
  });

  it("copies the report text when asked, and says when it could not", async () => {
    const { o } = kur();
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    await ac(o);
    let yazilan = "";
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => void (yazilan = t) }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Raporu kopyala" }));
    await screen.findByText(/Kopyalandı/);
    expect(yazilan).toContain("Tablolara bağlı: 6 dosya");
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => Promise.reject(new Error("izin yok")) }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Raporu kopyala" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Kopyalanamadı");
  });

  it("selects the person with e-mail and password and then shows who works", async () => {
    const { o } = kur();
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    await ac(o);
    fireEvent.change(screen.getByLabelText("E-posta"), { target: { value: "ayse@example.test" } });
    fireEvent.change(screen.getByLabelText("Şifre"), { target: { value: "yanlis1" } });
    fireEvent.click(screen.getByRole("button", { name: "Seç" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Şifre bu hesapla eşleşmiyor");
    fireEvent.change(screen.getByLabelText("Şifre"), { target: { value: "gizli1" } });
    fireEvent.click(screen.getByRole("button", { name: "Seç" }));
    await screen.findByText("AY");
    expect(screen.queryByRole("form", { name: "Kim çalışıyor" })).toBeNull();
    expect(screen.queryByLabelText("Şifre")).toBeNull();
  });

  it("says Google is not signed in, and shows nothing, when no source can serve", async () => {
    const { o } = kur(false);
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await ac(o);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tablolara bağlan" }));
    });
    expect((await screen.findByRole("alert")).textContent).toContain("Google girişi yapılmadı");
    expect(screen.queryByText("Tablolara bağlı.")).toBeNull();
  });

  it("shows a failed file with its own retry while the others read", async () => {
    const { o } = kur(true, ["gelirTablosuId00000001"]);
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    await ac(o);
    const satir = screen.getByText("Gelir").closest("li");
    expect(satir?.textContent).toContain("Yeniden dene");
    expect(screen.getByText("Dosya listesi").closest("li")?.textContent).toContain("satır");
  });
});
