// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hataMetni } from "../../../cekirdek/hata";
import { ModelHataKarti, modelHataEylemi } from "./ModelHataKarti";

afterEach(cleanup);
describe("ModelHataKarti", () => {
  it("shows the true reason and a button that fits the cause", () => {
    const yeniden = vi.fn();
    const { rerender } = render(<ModelHataKarti kod="gizlenmemis_numara" />);
    expect(screen.getByRole("alert").textContent).toContain(hataMetni("gizlenmemis_numara"));
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ModelHataKarti kod="anahtar_red" />);
    expect(screen.getByRole("link", { name: /Ayarlar › Asistan/ }).getAttribute("href")).toBe("#ayarlar?g=asistan");
    rerender(<ModelHataKarti kod="claude_ulasilamadi" onYeniden={yeniden} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    expect(yeniden).toHaveBeenCalledOnce();
    expect(modelHataEylemi("model_yarim")).toBe("yok");
  });
});
