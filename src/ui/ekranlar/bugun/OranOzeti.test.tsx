// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

/** What the relay answers a member (contract C-3.6): a summary and nothing else. */
const OZET = { ozet: { tablolar: [{ ad: "yasal-faiz", bekleyen: 2 }, { ad: "tufe", bekleyen: 1 }], sonKontrol: "2026-11-30T09:00:00Z" } };

function sahteGetir(govde: unknown, durum = 200) {
  return vi.fn(async (girdi: unknown) => (String(girdi).includes("/aktarici/oran/durum") ? new Response(JSON.stringify(govde), { status: durum, headers: { "content-type": "application/json" } }) : new Response("{}", { status: 404 })));
}

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum({ kimlik: "ayse@example.test", anahtarlar: { yonetici: false } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum, hash = "#bugun") => {
  location.hash = hash;
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
};

describe("16-U-05 · pending official rates, read-only for a member", () => {
  it("asks nothing where there is no relay (a copy that is not signed in at the host)", async () => {
    const getir = sahteGetir(OZET);
    vi.stubGlobal("fetch", getir);
    const t = sahteOturum({ anahtarlar: { yonetici: false } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    await screen.findByRole("region", { name: "Ajanda" });
    expect(getir.mock.calls.filter((c) => String(c[0]).includes("/aktarici/oran/durum"))).toHaveLength(0);
    expect(screen.queryByText(/Resmî oranlar onay bekliyor/)).toBeNull();
  });

  it("Bugün shows one quiet line naming the tables that wait for the administrator, with no button to approve", async () => {
    vi.stubGlobal("fetch", sahteGetir(OZET));
    ac(await hazir());
    // 2.21: the line is one item of the "Dikkat bekleyenler" list (a link to the tables, no button to approve)
    const satir = await screen.findByText(/Resmî oranlar onay bekliyor/);
    const oge = satir.closest("li") as HTMLElement;
    expect(oge.textContent).toMatch(/Yasal faiz/);
    expect(oge.textContent).toMatch(/TÜFE/);
    expect(oge.querySelector("button")).toBeNull();
  });

  it("nothing is drawn when no table waits, or when the answer is the administrator's own shape", async () => {
    vi.stubGlobal("fetch", sahteGetir({ ozet: { tablolar: [], sonKontrol: "" } }));
    ac(await hazir());
    await screen.findByRole("region", { name: "Ajanda" });
    expect(screen.queryByText(/Resmî oranlar onay bekliyor/)).toBeNull();
    cleanup();
    vi.stubGlobal("fetch", sahteGetir({ acik: true, oneriler: [] }));
    ac(await hazir());
    await screen.findByRole("region", { name: "Ajanda" });
    expect(screen.queryByText(/Resmî oranlar onay bekliyor/)).toBeNull();
  });

  it("a calculator that reads a pending table carries an amber line; one that does not, none", async () => {
    vi.stubGlobal("fetch", sahteGetir(OZET));
    ac(await hazir(), "#hukuk");
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Faiz/ }));
    expect(await screen.findByText(/Yasal faiz tablosunda yönetici onayı bekleyen yeni bir oran var/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Fazla mesai/ }));
    await screen.findByRole("heading", { name: "Fazla mesai" });
    expect(screen.queryByText(/yönetici onayı bekleyen yeni bir oran var/)).toBeNull();
  }, 20_000); // this test opens the whole Hukuk page and a calculator: about 2.5 s alone, over the default 5 s when the machine is busy
});
