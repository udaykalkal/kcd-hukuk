// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { YeniBelgeFormu } from "./YeniBelge";

afterEach(cleanup);

describe("Yeni › Belge: why the button is dimmed is written next to it", () => {
  it("without a dosya the reason shows as a line, and the button stays dimmed", () => {
    render(<YeniBelgeFormu dosya={null} zaman="2026-11-26T08:00:00Z" kim="AY" onAc={() => undefined} onBitti={() => undefined} onKapat={() => undefined} />);
    expect((screen.getByRole("button", { name: "Taslağı başlat" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Önce hangi dosya olduğunu seçin.")).toBeTruthy();
  });
});
