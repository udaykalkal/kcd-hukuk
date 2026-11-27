// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SureBlok } from "./SureBlok";
import { TebligatFormu } from "./SureFormlari";

const SIMDI = new Date("2026-11-01T07:00:00.000Z");
afterEach(() => cleanup());

const yaz = (etiket: string, v: string) => fireEvent.change(screen.getByLabelText(etiket), { target: { value: v } });
const turu = () => screen.queryByLabelText("Tebliğ türü") as HTMLSelectElement | null;
const hesapla = () => fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));

describe("the file screen and the starting event", () => {
  const ac = () =>
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SIMDI} />
      </OturumSaglayici>,
    );

  it("UETS chosen first, then işe iade davası: no way of service, the day is named, 16.11.2026", () => {
    ac();
    yaz("Kural", "hmk_istinaf");
    yaz("Tebliğ türü", "uets");
    yaz("Kural", "ise_iade_dava");
    expect(turu()).toBeNull();
    yaz("Son tutanak günü", "2026-11-02");
    hesapla();
    expect(screen.getAllByText("16.11.2026").length).toBeGreaterThan(0);
    expect(screen.queryByText("23.11.2026")).toBeNull();
    expect(screen.queryByText(/UETS: ulaşma/)).toBeNull();
  });

  it("a rule that may start either way is reset to Fiziki; a service rule keeps the lawyer's choice", () => {
    ac();
    yaz("Kural", "hmk_istinaf");
    yaz("Tebliğ türü", "uets");
    yaz("Kural", "cmk_itiraz");
    expect(turu()?.value).toBe("fiziki");
    yaz("Tebliğ türü", "uets");
    expect(turu()?.value).toBe("uets");
    yaz("Kural", "hmk_istinaf");
    expect(turu()?.value).toBe("uets");
    yaz("Kural", "cmk_itiraz");
    expect(turu()?.value).toBe("fiziki");
  });

  it("the tebligat form asks the event's own day for a period that does not start with this tebligat", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <TebligatFormu dosya="D-0118" simdi={SIMDI} onBitti={() => {}} onKapat={() => {}} ardisik={false} onArdisik={() => {}} />
      </OturumSaglayici>,
    );
    yaz("Tebliğ günü", "2026-11-09");
    yaz("Nasıl geldi?", "UETS");
    yaz("Kural", "ise_iade_dava");
    expect(screen.queryByText("Güvenli son gün")).toBeNull();
    yaz("Son tutanak günü", "2026-11-02");
    expect(screen.getAllByText("16.11.2026").length).toBeGreaterThan(0);
  });
});
