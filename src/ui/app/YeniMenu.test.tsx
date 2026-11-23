// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { YeniMenu } from "./YeniMenu";

afterEach(cleanup);

describe("Yeni", () => {
  it("opens a sheet and does not say it saved", () => {
    render(<YeniMenu acik baslangic="" onKapat={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Dosya" }));
    expect(screen.getByRole("status").textContent).toContain("Kaydedilmedi");
    expect(screen.getByRole("status").textContent).toContain("Dosya");
    expect((document.body.textContent ?? "").includes("Kaydedildi.")).toBe(false);
  });
});
