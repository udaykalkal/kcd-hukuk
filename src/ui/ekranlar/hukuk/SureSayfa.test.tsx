// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SureSayfa } from "./SureSayfa";
import { sureHesabi } from "./sureHesabi";

afterEach(() => cleanup());

const ac = () =>
  render(
    <OturumSaglayici oturum={sahteOturum().oturum}>
      <SureSayfa simdi={new Date("2026-11-01T07:00:00Z")} />
    </OturumSaglayici>,
  );
const sec = (id: string) => fireEvent.change(screen.getByLabelText("Süre"), { target: { value: id } });
const turu = () => screen.queryByLabelText("Tebliğ türü") as HTMLSelectElement | null;
const turSec = (v: string) => fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: v } });
const gunYaz = (etiket: string) => fireEvent.change(screen.getByLabelText(etiket), { target: { value: "02.11.2026" } });
const sonGun = () => document.querySelector(".hk-buyuk")?.textContent;

describe("Hukuk › Süre hesabı and the starting event", () => {
  it("UETS chosen first, then işe iade davası: no way of service, the day is named, 16.11.2026", () => {
    ac();
    turSec("uets");
    sec("ise_iade_dava");
    expect(turu()).toBeNull();
    gunYaz("Son tutanak günü");
    expect(sonGun()).toBe("16.11.2026");
  });

  it("19-UB-10: 'not yet confirmed by a lawyer' is an amber line above the date, said once, not small grey text under it", () => {
    ac();
    turSec("uets");
    sec("ise_iade_dava");
    gunYaz("Son tutanak günü");
    const uyari = document.querySelector(".hk-onay-uyari") as HTMLElement;
    expect(uyari.textContent).toContain("henüz bir avukat tarafından onaylanmadı");
    const buyuk = document.querySelector(".hk-buyuk") as HTMLElement;
    expect(uyari.compareDocumentPosition(buyuk) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // above the date
    expect([...document.querySelectorAll(".hk-son p")].filter((p) => (p.textContent ?? "").includes("henüz bir avukat"))).toHaveLength(1);
  });

  it("a service period starts empty (Seçin), and keeps the lawyer's choice after other rules were chosen", () => {
    ac();
    expect(turu()?.value).toBe("");
    turSec("uets");
    sec("ise_iade_dava");
    sec("cmk_itiraz");
    sec("hmk_istinaf");
    expect(turu()?.value).toBe("uets");
    gunYaz("Ulaşma günü");
    expect(sonGun()).toBe("20.11.2026");
  });

  it("a rule that may start either way begins at Fiziki every time it is chosen; UETS only by hand", () => {
    ac();
    sec("cmk_itiraz");
    expect(turu()?.value).toBe("fiziki");
    gunYaz("Tebliğ günü");
    expect(sonGun()).toBe("16.11.2026");
    turSec("uets");
    expect(screen.getByLabelText("Ulaşma günü")).toBeTruthy();
    expect(sonGun()).not.toBe("16.11.2026");
    sec("hmk_istinaf");
    sec("cmk_itiraz");
    expect(turu()?.value).toBe("fiziki");
    expect(sonGun()).toBe("16.11.2026");
  });

  it("the calculation the screen and the UYAP window share saves it as paper service", () => {
    const h = sureHesabi({ kuralId: "ise_iade_dava", tebligat: "uets", gun: "02.11.2026", n: "", birim: "gun", ivedi: false, tutuklu: false }, "2026-11-01");
    expect(h.son).toBe("16.11.2026");
    expect(h.girdi).toMatchObject({ sonGun: "2026-11-16", tebligat: "fiziki" });
  });
});
