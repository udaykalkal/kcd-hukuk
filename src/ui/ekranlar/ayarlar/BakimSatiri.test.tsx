// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bakimOku, bakimYaz } from "../../../cekirdek/bakim";
import { yedekSahte, type SahteYedek } from "../../../oturum/sahteYedek";
import { ListeKarti } from "../../ds";
import { BakimSatiri } from "./BakimSatiri";
import { useYedekDurumu } from "./useYedekDurumu";

const saat = () => new Date("2026-11-23T07:00:00Z");
afterEach(() => {
  cleanup();
  bakimYaz(false);
});

function Dene({ kapi }: { kapi: SahteYedek | null }) {
  return (
    <ListeKarti etiket="Bakım">
      <BakimSatiri d={useYedekDurumu(kapi)} />
    </ListeKarti>
  );
}
const satir = () => screen.getByRole("button", { name: /Bakım anahtarı/ });
async function ac(kapi: SahteYedek) {
  render(<Dene kapi={kapi} />);
  await waitFor(() => expect(satir().textContent).not.toContain("Okunuyor"));
  fireEvent.click(satir());
  return within(screen.getByRole("dialog", { name: "Bakım anahtarı" }));
}

describe("Ayarlar › Veri ve bakım: the maintenance switch", () => {
  it("is off to start with; starting it freezes writes and the row says so; finishing it lets writes go again", async () => {
    const kapi = yedekSahte({ saat });
    const p = await ac(kapi);
    expect(satir().textContent).toContain("Kapalı");
    expect(p.getByText(/Açıkken kimse kayıt yazamaz/)).toBeTruthy();
    fireEvent.click(p.getByRole("button", { name: "Bakımı başlat" }));
    await waitFor(() => expect(satir().textContent).toContain("Açık: yazmalar durduruldu"));
    expect(kapi.cagri).toContain("bakim:true");
    expect(bakimOku()).toBe(true);
    fireEvent.click(p.getByRole("button", { name: "Bakımı bitir" }));
    await waitFor(() => expect(satir().textContent).toContain("Kapalı"));
    expect(kapi.cagri).toContain("bakim:false");
    expect(bakimOku()).toBe(false);
  });

  it("after a half-finished restore, ending maintenance warns and takes a second press", async () => {
    const kapi = yedekSahte({ saat, durum: { bakim: { acik: true, neden: "geri_yukleme", kim: "ayse@example.test", zaman: "2026-11-23T06:00:00Z" } } });
    const p = await ac(kapi);
    expect(p.getByRole("alert").textContent).toMatch(/Geri yükleme yarıda kaldı/);
    fireEvent.click(p.getByRole("button", { name: "Bakımı bitir" }));
    expect(kapi.cagri).not.toContain("bakim:false");
    fireEvent.click(p.getByRole("button", { name: "Yine de bitir" }));
    await waitFor(() => expect(kapi.cagri).toContain("bakim:false"));
  });

  it("says so when the state cannot be read, and offers another try; nothing can be switched blind", async () => {
    const kapi = yedekSahte({ saat });
    kapi.hata.durum = "baglanti_yok";
    render(<Dene kapi={kapi} />);
    await waitFor(() => expect(satir().textContent).toContain("Durum okunamadı"));
    fireEvent.click(satir());
    const p = within(screen.getByRole("dialog", { name: "Bakım anahtarı" }));
    expect(p.queryByRole("button", { name: /Bakımı/ })).toBeNull();
    delete kapi.hata.durum;
    fireEvent.click(p.getByRole("button", { name: "Yeniden dene" }));
    expect(await p.findByRole("button", { name: "Bakımı başlat" })).toBeTruthy();
  });

  it("is not drawn where the host has no backups", () => {
    render(<Dene kapi={null} />);
    expect(screen.queryByText("Bakım anahtarı")).toBeNull();
  });
});
