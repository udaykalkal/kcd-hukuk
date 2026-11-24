// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { KagitDosya, Taslak } from "../../../alan/belge/sorgular";
import { BelgePencere } from "./BelgePencere";
import { taslakAc, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const TASLAK: Taslak = {
  id: "b1",
  dosyaNo: "D-0118",
  ad: "Taslak",
  sablon: "Şablonsuz",
  talimat: "",
  paragraflar: [{ id: "a1", rol: "govde", metin: "Metin" }],
  surumler: [{ no: 1, kim: "oturum", ne: "İlk taslak", zaman: "2026-11-22" }],
};

function pencere() {
  return render(
    <BelgePencere taslak={TASLAK} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} />,
  );
}

const KAGIT: KagitDosya = {
  tur: "dava",
  kayitNo: "D-0118",
  merci: "",
  esas: "",
  konu: "",
  muvekkil: "",
  sifat: "",
  karsi: "",
  sorumlu: "",
};

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return null;
  return (
    <BelgePencere taslak={taslak} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} />
  );
}

function govde(): string {
  return document.body.textContent ?? "";
}

afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

describe("belge penceresi kayıt durumu", () => {
  it("says the draft is not saved while writing is off, and never claims Kaydedildi", () => {
    pencere();
    expect(screen.getByRole("status").textContent).toBe("Kaydedilmedi. Yazma kapalı.");
    expect(govde()).toContain("Taslak yalnız bellekte durur. Sayfa yenilenince silinir.");
    expect(govde()).toMatch(/revizyon kontrolü doğrulanmadan/);
    // not connected: nothing reaches Drive and nothing is printed; the Word download is a local file and stays open
    for (const ad of ["Drive’a kaydet", "Yazdır"]) {
      expect(screen.getByRole("button", { name: ad }).hasAttribute("disabled")).toBe(true);
    }
    expect(screen.getByRole("button", { name: "Dışa aktar (Word)" }).hasAttribute("disabled")).toBe(false);
    expect(govde().includes("Kaydedildi.")).toBe(false);
  });

  it("keeps Kaydedilmedi after a folder is chosen and after a local Gönderildi mark", () => {
    const acilan = taslakAc(KAGIT, "Şablonsuz", "Kısa not", "2026-11-22", "oturum");
    render(<Bagli id={acilan.id} />);
    fireEvent.change(screen.getByLabelText("Klasör"), { target: { value: "fld-1" } });
    expect(screen.getByRole("status").textContent).toBe("Kaydedilmedi. Klasör seçildi; dosya okunmadı.");
    expect(govde()).toMatch(/Dosya yüklenmedi/);
    expect(govde().includes("Kaydedildi.")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Gönderildi" }));
    expect(govde()).toMatch(/başvuru yapılmadı/i);
    fireEvent.click(screen.getByRole("button", { name: "İşaretle" }));
    expect(screen.getByRole("status").textContent).toBe("Kaydedilmedi. Klasör seçildi; dosya okunmadı.");
    expect(govde()).toMatch(/Başvuru yapılmadı/);
    expect(govde().includes("Kaydedildi.")).toBe(false);
    expect(govde().toLocaleLowerCase("tr").includes("dilekçe kaydedildi")).toBe(false);
    expect(govde().toLocaleLowerCase("tr").includes("başvuru yapıldı")).toBe(false);
  });

  it("keeps the template text when Şablon ekle is pressed", () => {
    pencere();
    fireEvent.click(screen.getByRole("button", { name: "Şablon ekle" }));
    expect(govde()).toContain("Metin");
    expect(screen.getByRole("status").textContent).toContain("Kaydedilmedi");
    expect(govde().includes("Kaydedildi.")).toBe(false);
  });
});
