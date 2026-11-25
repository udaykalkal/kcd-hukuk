// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { kurusMetni, paraBicimle, paraKurus, ParaAlani } from "./ParaAlani";
import { TarihAlani, tarihCoz, tarihMetni } from "./TarihAlani";

afterEach(cleanup);

function Para({ ilk = "" }: { ilk?: string }) {
  const [d, setD] = useState(ilk);
  return (
    <>
      <label htmlFor="p">Tutar</label>
      <ParaAlani id="p" deger={d} onDegis={setD} />
      <output data-testid="kurus">{String(paraKurus(d))}</output>
    </>
  );
}

function Tarih({ ilk = "", simdi }: { ilk?: string; simdi?: Date }) {
  const [d, setD] = useState(ilk);
  return (
    <>
      <label htmlFor="t">Tarih</label>
      <TarihAlani id="t" deger={d} onDegis={setD} {...(simdi ? { simdi } : {})} />
      <output data-testid="iso">{d}</output>
    </>
  );
}

const yaz = (alan: HTMLElement, v: string) => fireEvent.change(alan, { target: { value: v } });

describe("ParaAlani", () => {
  it("groups the lira while typing and keeps two decimals at most", () => {
    render(<Para />);
    const a = screen.getByLabelText("Tutar") as HTMLInputElement;
    yaz(a, "12500");
    expect(a.value).toBe("12.500");
    yaz(a, "12.500,");
    expect(a.value).toBe("12.500,");
    yaz(a, "12.500,5");
    expect(a.value).toBe("12.500,5");
    yaz(a, "12.500,567");
    expect(a.value).toBe("12.500,56");
    expect(screen.getByTestId("kurus").textContent).toBe("1250056");
  });

  it("deleting one digit of 12.500 gives 1.250, not 12,50", () => {
    render(<Para ilk="12.500" />);
    const a = screen.getByLabelText("Tutar") as HTMLInputElement;
    yaz(a, "12.50");
    expect(a.value).toBe("1.250");
  });

  it("drops letters and shows the TL suffix", () => {
    render(<Para />);
    const a = screen.getByLabelText("Tutar") as HTMLInputElement;
    yaz(a, "ab1c2");
    expect(a.value).toBe("12");
    expect(screen.getByText("TL")).toBeTruthy();
  });

  it("pasting 12500 and 12.500,5 and 12500.5 gives grouped amounts", () => {
    render(<Para />);
    const a = screen.getByLabelText("Tutar") as HTMLInputElement;
    for (const [yapistir, beklenen] of [["12500", "12.500"], ["12.500,5", "12.500,5"], ["12500.5", "12.500,5"], ["₺ 1.250.000", "1.250.000"]] as const) {
      fireEvent.paste(a, { clipboardData: { getData: () => yapistir } });
      expect(a.value).toBe(beklenen);
      yaz(a, "");
    }
  });

  it("paraKurus and kurusMetni agree", () => {
    expect(paraKurus("12.500,5")).toBe(1250050);
    expect(paraKurus("")).toBeNull();
    expect(paraKurus("12,")).toBe(1200);
    expect(kurusMetni(1250000)).toBe("12.500,00");
    expect(paraBicimle("0")).toBe("0");
  });
});

describe("TarihAlani", () => {
  it("puts the dots in while digits are typed and gives the ISO day", () => {
    render(<Tarih />);
    const a = screen.getByLabelText("Tarih") as HTMLInputElement;
    yaz(a, "01122026");
    expect(a.value).toBe("01.12.2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-12-01");
  });

  it("shows an existing ISO day as GG.AA.YYYY and takes an ISO paste", () => {
    render(<Tarih ilk="2026-11-25" />);
    const a = screen.getByLabelText("Tarih") as HTMLInputElement;
    expect(a.value).toBe("25.11.2026");
    yaz(a, "2027-01-05");
    expect(screen.getByTestId("iso").textContent).toBe("2027-01-05");
  });

  it("an impossible day is named and gives no value; 29.02 follows the leap-year rule", () => {
    render(<Tarih />);
    const a = screen.getByLabelText("Tarih") as HTMLInputElement;
    yaz(a, "31.04.2026");
    expect(screen.getByRole("alert").textContent).toContain("diye bir gün yok");
    expect(screen.getByTestId("iso").textContent).toBe("");
    yaz(a, "29.02.2025");
    expect(screen.getByTestId("iso").textContent).toBe("");
    yaz(a, "29.02.2028");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("iso").textContent).toBe("2028-02-29");
    expect(tarihCoz("29.02.2024")).toBe("2024-02-29");
    expect(tarihCoz("29.02.2100")).toBe("");
    expect(tarihCoz("29.02.2000")).toBe("2000-02-29");
  });

  it("half-typed text is not shouted at until the field is left", () => {
    render(<Tarih />);
    const a = screen.getByLabelText("Tarih") as HTMLInputElement;
    yaz(a, "12.1");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.blur(a);
    expect(screen.getByRole("alert").textContent).toContain("GG.AA.YYYY");
  });

  it("Bugün and Yarın fill the field from the given clock, also over a month end", () => {
    render(<Tarih simdi={new Date("2026-11-30T09:00:00Z")} />);
    fireEvent.click(screen.getByRole("button", { name: "Bugün" }));
    expect(screen.getByTestId("iso").textContent).toBe("2026-11-30");
    fireEvent.click(screen.getByRole("button", { name: "Yarın" }));
    expect(screen.getByTestId("iso").textContent).toBe("2026-12-01");
    expect((screen.getByLabelText("Tarih") as HTMLInputElement).value).toBe("01.12.2026");
  });

  it("the small calendar opens on the typed month and picks a day", () => {
    render(<Tarih ilk="2026-02-10" simdi={new Date("2026-11-30T09:00:00Z")} />);
    fireEvent.click(screen.getByRole("button", { name: "Takvimden seç" }));
    expect(screen.getByRole("grid", { name: "Şubat 2026" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki ay" }));
    fireEvent.click(screen.getByRole("gridcell", { name: "31 Mart 2026" }));
    expect(screen.getByTestId("iso").textContent).toBe("2026-03-31");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("a value set from outside replaces the text; the field has no native date input", () => {
    const { container } = render(<Tarih ilk="2026-11-25" />);
    expect(container.querySelector('input[type="date"]')).toBeNull();
    expect(tarihMetni("2026-11-25")).toBe("25.11.2026");
  });
});
