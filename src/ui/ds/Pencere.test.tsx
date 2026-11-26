// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Pencere } from "./Pencere";

afterEach(cleanup);

/** An outer window with a button that opens an inner window on top of it (as "Sunuldu olarak işaretle" opens over the preview). */
function Ust({ dis, ic }: { dis: () => void; ic: () => void }) {
  const [acik, setAcik] = useState(false);
  return (
    <Pencere baslik="Dış" onKapat={dis}>
      <button type="button" onClick={() => setAcik(true)}>aç</button>
      {acik ? <Pencere baslik="İç" onKapat={() => { ic(); setAcik(false); }}>içerik</Pencere> : null}
    </Pencere>
  );
}

describe("Pencere stacked windows", () => {
  it("Escape closes only the top window, then the next one on the second press", () => {
    const dis = vi.fn();
    const ic = vi.fn();
    render(<Ust dis={dis} ic={ic} />);
    fireEvent.click(screen.getByText("aç"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(ic).toHaveBeenCalledTimes(1);
    expect(dis).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dis).toHaveBeenCalledTimes(1);
    expect(ic).toHaveBeenCalledTimes(1);
  });

  it("a click outside the inner window closes only the inner one", () => {
    const dis = vi.fn();
    const ic = vi.fn();
    render(<Ust dis={dis} ic={ic} />);
    fireEvent.click(screen.getByText("aç"));
    const icPencere = screen.getByRole("dialog", { name: "İç" });
    fireEvent.click(icPencere.parentElement as HTMLElement);
    expect(ic).toHaveBeenCalledTimes(1);
    expect(dis).not.toHaveBeenCalled();
  });
});
