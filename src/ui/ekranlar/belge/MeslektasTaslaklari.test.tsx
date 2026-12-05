// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../../../cekirdek/sifreli";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { taslakSahte } from "../../../oturum/sahteTaslak";
import { OturumSaglayici } from "../../kancalar";
import { MeslektasTaslaklari } from "./MeslektasTaslaklari";
import { taslaklarOku, taslaklariTemizle } from "./taslakDurum";

const SIMDI = new Date("2026-11-23T07:00:00Z");
const kayit = JSON.stringify({ v: 1, acildi: SIMDI.getTime(), taslak: { id: "b1", dosyaNo: "D-0001", ad: "Delil listesi", sablon: "Şablonsuz", talimat: "", paragraflar: [{ id: "p1", rol: "govde", metin: "Sözleşme ve ekleri." }], surumler: [], drive: { no: 1, url: "https://drive.example/x", ad: "x.docx" } } });
const meslektas = { id: `t${"0c".repeat(16)}`, sahip: "selim@example.test", dosyaNo: "D-0001", ad: "Delil listesi", guncel: SIMDI.toISOString(), surum: 1, arsiv: false, kayit };

beforeEach(() => anahtarDeposuKoy(bellekAnahtarDeposu()));
afterEach(() => {
  cleanup();
  taslaklariTemizle();
  anahtarDeposuKoy(undefined);
});

async function ac(taslak: ReturnType<typeof taslakSahte> | undefined, dosyaNo = "D-0001") {
  const s = sahteOturum({ kimlik: "ayse@example.test", ...(taslak ? { taslak } : {}) });
  await isaretciSec(s.depo, "baglantiDosyasiId000001", () => "u0", SIMDI);
  await act(async () => void (await s.oturum.ac()));
  const onKopya = vi.fn();
  render(
    <OturumSaglayici oturum={s.oturum}>
      <MeslektasTaslaklari dosyaNo={dosyaNo} simdi={SIMDI} onKopya={onKopya} />
    </OturumSaglayici>,
  );
  await waitFor(() => expect(s.oturum.al().profil?.kisa).toBe("AY"));
  return { s, onKopya };
}

describe("2.29: a colleague's draft of the case", () => {
  it("is listed with who wrote it, is read only, and becomes an own copy only when asked", async () => {
    const uzak = taslakSahte(() => "ayse@example.test", [meslektas]);
    const { onKopya } = await ac(uzak);
    fireEvent.click(await screen.findByText("Delil listesi"));
    expect(await screen.findByText("Sözleşme ve ekleri.")).toBeTruthy();
    expect(screen.getByText(/Selim Kaya .* yalnız okuma/)).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(taslaklarOku()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Kopyamı aç" }));
    const kopya = taslaklarOku()[0]!;
    expect(onKopya).toHaveBeenCalledWith(kopya.id);
    expect([kopya.ad, kopya.dosyaNo, kopya.drive]).toEqual(["Delil listesi (kopya)", "D-0001", undefined]);
    expect(uzak.yazma).toBe(0);
  });

  it("nothing is shown for another case, for my own drafts, or where no server keeps drafts", async () => {
    await ac(taslakSahte(() => "ayse@example.test", [meslektas, { ...meslektas, id: `t${"0d".repeat(16)}`, sahip: "ayse@example.test", dosyaNo: "D-0002" }]), "D-0002");
    expect(screen.queryByText("Meslektaşların taslakları")).toBeNull();
    cleanup();
    await ac(undefined);
    expect(screen.queryByText("Meslektaşların taslakları")).toBeNull();
  });

  it("says so when the list cannot be read", async () => {
    const uzak = taslakSahte(() => "ayse@example.test", [meslektas]);
    uzak.kopuk = true;
    await ac(uzak);
    expect(await screen.findByText("Meslektaşların taslakları şu an okunamadı.")).toBeTruthy();
  });
});
