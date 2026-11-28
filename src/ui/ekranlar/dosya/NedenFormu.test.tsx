// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NedenFormu } from "./NedenFormu";

afterEach(cleanup);

describe("a form that asks for a reason", () => {
  it("shows what to look at first, only when there is something", () => {
    const g = render(<NedenFormu baslik="Dosyayı kapat" dugme="Kapat" mesgul={false} onGonder={async () => true} onKapat={() => undefined} uyari="Bu dosyada 1 açık süre var." />);
    expect(screen.getByRole("alert").textContent).toContain("1 açık süre");
    g.rerender(<NedenFormu baslik="Dosyayı kapat" dugme="Kapat" mesgul={false} onGonder={async () => true} onKapat={() => undefined} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
