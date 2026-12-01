// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SureBlok } from "../dosya/SureBlok";
import { SureFormu } from "../dosya/SureFormlari";
import { SureSayfa } from "../hukuk/SureSayfa";

afterEach(() => cleanup());
const SIMDI = new Date("2026-11-01T07:00:00Z");
const yaz = (etiket: string, v: string) => fireEvent.change(screen.getByLabelText(etiket), { target: { value: v } });
const HINT = "Tebliğ türünü seçin.";

describe("2.15 no way of service is chosen for the lawyer", () => {
  it("Hukuk screen: the field starts at Seçin, no last day until a type is picked, then the same day as the file screen", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}><SureSayfa simdi={SIMDI} /></OturumSaglayici>);
    yaz("Süre", "hmk_istinaf");
    const tur = screen.getByLabelText("Tebliğ türü") as HTMLSelectElement;
    expect(tur.value).toBe("");
    expect(tur.options[0]?.textContent).toBe("Seçin");
    yaz("Tebliğ günü", "02.11.2026");
    expect(document.querySelector(".hk-buyuk")).toBeNull();
    expect(screen.getByText(HINT)).toBeTruthy();
    yaz("Tebliğ türü", "fiziki");
    const hukuk = document.querySelector(".hk-buyuk")?.textContent;
    expect(hukuk).toBeTruthy();
    expect(screen.queryByText(HINT)).toBeNull();
    cleanup();

    render(<OturumSaglayici oturum={sahteOturum().oturum}><SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SIMDI} /></OturumSaglayici>);
    yaz("Kural", "hmk_istinaf");
    const tur2 = screen.getByLabelText("Tebliğ türü") as HTMLSelectElement;
    expect(tur2.value).toBe("");
    expect(tur2.options[0]?.textContent).toBe("Seçin");
    yaz("Tebliğ günü", "2026-11-02");
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.queryByText("Güvenli son gün")).toBeNull();
    expect(screen.getByText(HINT)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    yaz("Tebliğ türü", "fiziki");
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    const dosya = screen.getByText("Güvenli son gün").nextElementSibling?.textContent;
    expect(dosya).toBe(hukuk);
  });

  it("Yeni Süre form: nothing is calculated or saved before a type is picked", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}><SureFormu dosya="D-0118" simdi={SIMDI} onBitti={() => {}} onKapat={() => {}} ardisik={false} onArdisik={() => {}} /></OturumSaglayici>);
    yaz("Kural", "hmk_istinaf");
    yaz("Tebliğ günü", "2026-11-02");
    fireEvent.click(screen.getByRole("button", { name: "Son günü hesapla" }));
    expect(screen.queryByText("Güvenli son gün")).toBeNull();
    expect(screen.getAllByText(HINT).length).toBeGreaterThan(0);
    expect((screen.getByRole("button", { name: "Süreyi kaydet" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
