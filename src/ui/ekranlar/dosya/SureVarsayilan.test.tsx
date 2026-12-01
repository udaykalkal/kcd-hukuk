// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SureSayfa } from "../hukuk/SureSayfa";
import { useSureHesap } from "./SureHesap";

afterEach(() => cleanup());
const SAAT = new Date("2026-11-01T07:00:00Z");

function Kosum({ kural }: { kural: string }) {
  const h = useSureHesap(SAAT);
  return (
    <div>
      <button type="button" onClick={() => { h.setKuralId(kural); h.setBaslangic("2026-11-02"); h.setTebligat("uets"); }}>hazirla</button>
      <button type="button" onClick={h.hesapla}>hesapla</button>
      <output aria-label="tur">{h.tebligat}</output>
      <output aria-label="son">{h.sonuc && "guvenli" in h.sonuc ? h.sonuc.guvenli.split("-").reverse().join(".") : ""}</output>
    </div>
  );
}

describe("2.6 both deadline screens start from the same way of service", () => {
  it("the same rule and day give the same last day on the Hukuk screen and the file screen", () => {
    const hukuk = render(<OturumSaglayici oturum={sahteOturum().oturum}><SureSayfa simdi={SAAT} /></OturumSaglayici>);
    fireEvent.change(screen.getByLabelText("Süre"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15: nothing is chosen for the lawyer
    fireEvent.change(screen.getByLabelText("Ulaşma günü"), { target: { value: "02.11.2026" } });
    const hukukSon = document.querySelector(".hk-buyuk")?.textContent;
    expect(hukukSon).toBeTruthy();
    hukuk.unmount();
    render(<Kosum kural="hmk_istinaf" />);
    fireEvent.click(screen.getByText("hazirla"));
    fireEvent.click(screen.getByText("hesapla"));
    expect(screen.getByLabelText("tur").textContent).toBe("uets");
    expect(screen.getByLabelText("son").textContent).toBe(hukukSon);
  });
});
