// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { gazeteGetir } from "../../../servis/gazete";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { GorevFormu, ToplantiFormu } from "../dosya/IsFormlari";
import { SureFormu } from "../dosya/SureFormlari";

vi.mock("../../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../../servis/gazete")>()), gazeteGetir: vi.fn() }));

const GOREV_TAKVIMI = "kcdgorev@group.calendar.example.test";
const DURUSMA_TAKVIMI = "kcd.durusma@example.test";
const AYH = "ayh@group.calendar.example.test";

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  // 2.21: Bugün opens on one day; these tests act on rows of the coming days, so they start on the 14-day view
  localStorage.setItem("kcd2:bugunGorunum", "hafta");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(duzen?: (t: SahteOturum) => void): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true });
  duzen?.(t);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

const goster = (t: SahteOturum, icerik: React.ReactNode) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      {icerik}
    </OturumSaglayici>,
  );
const bitti = () => undefined;

async function gorevEkle(t: SahteOturum, dosya: string, ek?: () => void) {
  goster(t, <GorevFormu dosya={dosya} onBitti={bitti} onKapat={bitti} />);
  fireEvent.change(screen.getByLabelText("Ne yapılacak?"), { target: { value: "Dilekçeyi yaz" } });
  fireEvent.change(screen.getByLabelText("Son gün"), { target: { value: "2026-11-25" } });
  ek?.();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaydet" }));
  });
}

describe("Takvime ekle: the line in the forms", () => {
  it("a görev added with the line on reaches the görev calendar with the sorumlu invited; the line names the calendar", async () => {
    const t = await hazir();
    goster(t, <GorevFormu dosya="D-0001" onBitti={bitti} onKapat={bitti} />);
    expect((screen.getByLabelText("Takvime ekle") as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText("Önce gün seçin")).toBeTruthy();
    cleanup();
    await gorevEkle(t, "D-0001");
    await waitFor(() => expect(t.takvim.olaylar(GOREV_TAKVIMI)).toHaveLength(1));
    expect(t.takvim.olaylar(GOREV_TAKVIMI)[0]).toMatchObject({ baslik: "Görev · Dilekçeyi yaz · Kurgu Ltd", tumGun: true, katilimcilar: ["ayse@example.test"] });
  });

  it("with a day chosen the line says where it goes; switching it off leaves the calendar alone and the choice is remembered", async () => {
    const t = await hazir();
    goster(t, <GorevFormu dosya="D-0001" onBitti={bitti} onKapat={bitti} />);
    fireEvent.change(screen.getByLabelText("Son gün"), { target: { value: "2026-11-25" } });
    expect(screen.getByText("Örnek Hukuk Bürosu görev takvimine yazılır")).toBeTruthy();
    cleanup();
    await gorevEkle(t, "D-0001", () => fireEvent.click(screen.getByLabelText("Takvime ekle")));
    expect(t.takvim.olaylar(GOREV_TAKVIMI)).toEqual([]);
    expect(localStorage.getItem("kcd2:takvim-secimi:gorev")).toBe("0");
    cleanup();
    goster(t, <GorevFormu dosya="D-0001" onBitti={bitti} onKapat={bitti} />);
    fireEvent.change(screen.getByLabelText("Son gün"), { target: { value: "2026-11-25" } });
    expect((screen.getByLabelText("Takvime ekle") as HTMLInputElement).checked).toBe(false);
  });

  it("a teammate chosen under Davetliler is invited besides the sorumlu", async () => {
    const t = await hazir();
    await gorevEkle(t, "D-0001", () => {
      fireEvent.click(screen.getByRole("button", { name: /Davetliler/ }));
      fireEvent.click(screen.getByLabelText(/\bSK\b/));
    });
    await waitFor(() => expect(t.takvim.olaylar(GOREV_TAKVIMI)).toHaveLength(1));
    expect([...(t.takvim.olaylar(GOREV_TAKVIMI)[0]?.katilimcilar ?? [])].sort()).toEqual(["ayse@example.test", "selim@example.test"]);
  });

  it("a toplantı goes to the duruşma calendar", async () => {
    const t = await hazir();
    goster(t, <ToplantiFormu dosya="D-0001" onBitti={bitti} onKapat={bitti} />);
    fireEvent.change(screen.getByLabelText("Toplantı"), { target: { value: "Müvekkille görüşme" } });
    fireEvent.change(screen.getByLabelText("Tarih"), { target: { value: "2026-11-25" } });
    fireEvent.change(screen.getByLabelText("Saat"), { target: { value: "10:00" } });
    expect((screen.getByLabelText("Takvime ekle") as HTMLInputElement).checked).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Toplantıyı kaydet" }));
    });
    await waitFor(() => expect(t.takvim.olaylar(DURUSMA_TAKVIMI)).toHaveLength(1));
    expect(t.takvim.olaylar(DURUSMA_TAKVIMI)[0]).toMatchObject({ baslik: "Toplantı · Müvekkille görüşme · Kurgu Ltd", tumGun: false });
    expect(t.takvim.olaylar(GOREV_TAKVIMI)).toEqual([]);
  });

  it("a süre is an all-day entry on its safe day", async () => {
    const t = await hazir();
    goster(t, <SureFormu dosya="D-0001" simdi={new Date("2026-11-23T07:00:00Z")} onBitti={bitti} onKapat={bitti} />);
    expect((screen.getByLabelText("Takvime ekle") as HTMLInputElement).checked).toBe(true);
    const sure = await t.oturum.komut("sureBelirle", { komutId: "x", kaynak: "elle", dosya: "D-0001", baslik: "Cevap süresi", sonGun: "2026-12-17", neden: "Tebliğden", takvim: "ekle" });
    expect(sure.yanit.durum).toBe("yazildi");
    expect(t.takvim.olaylar(GOREV_TAKVIMI)[0]).toMatchObject({ baslik: "Süre · Cevap süresi · Kurgu Ltd", tumGun: true, baslangic: "2026-12-17" });
  });

  it("a dosya of the second büro goes to that büro's calendar; one whose calendar cannot be written says so", async () => {
    const yaz = await hazir((t) => {
      t.sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, 8, "AYH");
      t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", 4, 4, "VAR");
      t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", 5, 4, "VAR");
    });
    await gorevEkle(yaz, "D-0001");
    await waitFor(() => expect(yaz.takvim.olaylar(AYH)).toHaveLength(1));
    cleanup();
    const salt = await hazir((t) => t.sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, 8, "AYH"));
    goster(salt, <GorevFormu dosya="D-0001" onBitti={bitti} onKapat={bitti} />);
    fireEvent.change(screen.getByLabelText("Son gün"), { target: { value: "2026-11-25" } });
    expect(screen.getByRole("status").textContent).toBe("AYH bürosunun yazılabilir takvimi yok: kayıt saklanır, takvime yazılmaz (Ayarlar › Ofis › Büro).");
    // never ticked but impossible: the box is unticked and cannot be ticked
    const kutu = screen.getByLabelText("Takvime ekle (kapalı)") as HTMLInputElement;
    expect(kutu.checked).toBe(false);
    expect(kutu.disabled).toBe(true);
  });
});

describe("Takvime ekle: the row", () => {
  it("shows the mark, and 'Yalnız takvimden çıkar' cancels the entry, 'Takvime ekle' makes it again", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25", takvim: "ekle" });
    expect(t.takvim.olaylar(GOREV_TAKVIMI)).toHaveLength(1);
    t.ileri(120_000);
    location.hash = "#bugun";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    const ajanda = await screen.findByRole("region", { name: "Ajanda" });
    await within(ajanda).findByRole("button", { name: "Dilekçeyi yaz işlemleri" });
    fireEvent.click(await screen.findByRole("button", { name: "Dilekçeyi yaz işlemleri" }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Yalnız takvimden çıkar" }));
    });
    await waitFor(() => expect(t.takvim.olaylar(GOREV_TAKVIMI)).toEqual([]));
    t.ileri(120_000);
    fireEvent.click(await screen.findByRole("button", { name: "Dilekçeyi yaz işlemleri" }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Takvime ekle" }));
    });
    await waitFor(() => expect(t.takvim.olaylar(GOREV_TAKVIMI)).toHaveLength(1));
  });

  it("a write that failed shows 'Takvime yazılamadı · yeniden dene', and clicking it tries again", async () => {
    const t = await hazir();
    t.takvim.hataVer("baglanti_yok", 1);
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25", takvim: "ekle" });
    expect(t.takvim.olaylar(GOREV_TAKVIMI)).toEqual([]);
    t.ileri(120_000);
    location.hash = "#bugun";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Dilekçeyi yaz işlemleri" }));
    await act(async () => {
      fireEvent.click(await screen.findByRole("menuitem", { name: "Takvime yazılamadı · yeniden dene" }));
    });
    await waitFor(() => expect(t.takvim.olaylar(GOREV_TAKVIMI)).toHaveLength(1));
  });
});
