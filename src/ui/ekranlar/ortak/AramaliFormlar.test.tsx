// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu } from "../mali/MaliFormlari";
import { DurusmaEkleFormu } from "../takvim/DurusmaFormlari";
import { aramaliSec } from "./aramaliSecYardim";

/** 19-UB-14: the long picks of the money and hearing forms are the shared searchable picker: nothing chosen for the lawyer, typing narrows. */

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const MUVEKKILLER = [{ kayit: "M-0001", ad: "Kurgu Ltd" }, { kayit: "M-0042", ad: "Ikinci A.Ş." }, { kayit: "M-0043", ad: "Kardeşler İnşaat" }];

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const goster = (t: SahteOturum, ic: React.ReactNode) => render(<OturumSaglayici oturum={t.oturum}>{ic}</OturumSaglayici>);

const FORMLAR: [string, string, (k: () => void) => React.ReactNode][] = [
  ["Müvekkil", "Tahsilat ekle", (k) => <TahsilatFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={k} />],
  ["Müvekkil", "Masraf ekle", (k) => <MasrafFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={k} />],
  ["Müvekkil", "Anlaşma ekle", (k) => <AnlasmaFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={k} />],
  ["Dosya", "Yeni duruşma", (k) => <DurusmaEkleFormu onKapat={k} />],
];

describe("19-UB-14: forms use the searchable picker", () => {
  for (const [etiket, form, yap] of FORMLAR) {
    it(`${form}: nothing is chosen for you, and it is a search field, not a drop-down`, async () => {
      const t = await hazir();
      goster(t, yap(() => undefined));
      const alan = screen.getByRole("combobox", { name: etiket }) as HTMLInputElement;
      expect(alan.tagName).toBe("INPUT");
      expect(alan.value).toBe("");
      expect(screen.queryByRole("listbox")).toBeNull(); // opened only on a press or on typing
    });
  }

  it("Tahsilat ekle: typing narrows the clients and pressing a row chooses it", async () => {
    const t = await hazir();
    goster(t, <TahsilatFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={() => undefined} />);
    const alan = screen.getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement;
    fireEvent.change(alan, { target: { value: "kar" } });
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => (o.querySelector(".as-ad")?.textContent ?? "") + (o.querySelector(".as-kod")?.textContent ?? ""))).toEqual(["Kardeşler İnşaatM-0043"]);
    fireEvent.change(alan, { target: { value: "M-004" } }); // the code finds a row too
    expect(within(screen.getByRole("listbox")).getAllByRole("option")).toHaveLength(2);
    aramaliSec("Müvekkil", "Ikinci");
    expect(alan.value).toBe("Ikinci A.Ş.");
    expect((screen.getByRole("button", { name: "Tahsilatı kaydet" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("Yeni duruşma: typing a client's name narrows the files", async () => {
    const t = await hazir();
    goster(t, <DurusmaEkleFormu onKapat={() => undefined} />);
    const alan = screen.getByRole("combobox", { name: "Dosya" });
    fireEvent.change(alan, { target: { value: "zzzz yok" } });
    expect(within(screen.getByRole("listbox", { name: "Dosya" })).queryAllByRole("option")).toHaveLength(0);
    fireEvent.change(alan, { target: { value: "D-0001" } });
    expect(within(screen.getByRole("listbox", { name: "Dosya" })).getAllByRole("option").length).toBeGreaterThan(0);
  });
});
