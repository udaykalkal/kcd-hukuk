// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SenaryoKiyasi, type Senaryo } from "./SenaryoKiyasi";

afterEach(cleanup);
function Form({ s }: { s: Senaryo<{ tutar: string }> }) {
  const [tutar, koy] = useState(s.ilk?.tutar ?? "");
  return <>
    {s.acik && <output aria-label={s.ad}>{tutar}</output>}
    {s.etkin && <input aria-label="Tutar" value={tutar} onChange={e => koy(e.target.value)} />}
    {!s.acik && <button onClick={() => s.baslat({ tutar })}>Karşılaştır</button>}
  </>;
}
it("seeds B from A and keeps edits independent through switches and the return to a single calculation", () => {
  render(<SenaryoKiyasi<{ tutar: string }>>{s => <Form key={s.ad} s={s} />}</SenaryoKiyasi>);
  const alan = () => screen.getByLabelText<HTMLInputElement>("Tutar");
  fireEvent.change(alan(), { target: { value: "100" } });
  fireEvent.click(screen.getByText("Karşılaştır"));
  expect(alan().value).toBe("100");
  fireEvent.change(alan(), { target: { value: "200" } });
  expect(screen.getByLabelText("A").textContent).toBe("100");
  expect(screen.getByLabelText("B").textContent).toBe("200");
  fireEvent.click(screen.getByRole("button", { name: "A senaryosu" }));
  expect(alan().value).toBe("100");
  fireEvent.click(screen.getByText("Tek hesaba dön"));
  expect(alan().value).toBe("100");
  expect(screen.queryByLabelText("B")).toBeNull();
});
