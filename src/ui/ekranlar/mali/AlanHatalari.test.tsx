// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { GorevFormu } from "../dosya/IsFormlari";
import { MasrafFormuGovde, TahsilatFormuGovde } from "./MaliFormlari";

afterEach(cleanup);
const ac = (f: React.ReactElement) => render(<OturumSaglayici oturum={sahteOturum().oturum}>{f}</OturumSaglayici>);

describe("19-SON-05: a required field is told at the field, in words", () => {
  it("Görev: an empty 'Ne yapılacak?' says so under itself, leaves when typing, and the form is not sent", () => {
    let bitti = 0;
    ac(<GorevFormu dosya="D-0001" onBitti={() => { bitti++; }} onKapat={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaydet" }));
    const hata = screen.getByRole("alert");
    expect(hata.textContent).toBe("Ne yapılacağını yazın");
    const alan = screen.getByLabelText("Ne yapılacak?");
    expect(alan.getAttribute("aria-invalid")).toBe("true");
    expect(alan.getAttribute("aria-describedby")).toBe(hata.id);
    fireEvent.change(alan, { target: { value: "Cevap dilekçesi" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(bitti).toBe(0);
  });

  it("Tahsilat and Masraf: an empty amount says 'Tutarı yazın' under the amount field", () => {
    for (const [f, ad, id] of [[<TahsilatFormuGovde key="t" muvekkil="M-0001" bugun="2026-11-23" onBitti={() => undefined} onKapat={() => undefined} />, "Tahsilatı kaydet", "th-tutar"], [<MasrafFormuGovde key="m" muvekkil="M-0001" bugun="2026-11-23" onBitti={() => undefined} onKapat={() => undefined} />, "Masrafı kaydet", "mh-tutar"]] as const) {
      const g = ac(f);
      fireEvent.click(screen.getByRole("button", { name: ad }));
      expect(screen.getByRole("alert").textContent).toBe("Tutarı yazın");
      const alan = document.getElementById(id)!;
      expect(alan.getAttribute("aria-invalid")).toBe("true");
      fireEvent.change(alan, { target: { value: "100" } });
      expect(screen.queryByRole("alert")).toBeNull();
      g.unmount();
    }
  });
});
