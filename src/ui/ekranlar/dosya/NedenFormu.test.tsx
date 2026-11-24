// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { TahsilatFormu } from "../mali/MaliFormlari";
import { NedenFormu } from "./NedenFormu";

afterEach(cleanup);

describe("form windows on the shared Pencere", () => {
  it("NedenFormu: the title bar has a Kapat button that calls onKapat", () => {
    const onKapat = vi.fn();
    render(<NedenFormu baslik="Dosyayı kapat" dugme="Kapat" mesgul={false} onGonder={async () => true} onKapat={onKapat} />);
    expect(screen.getByRole("heading", { level: 2, name: "Dosyayı kapat" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(onKapat).toHaveBeenCalled();
  });

  it("TahsilatFormu: the title bar has a Kapat button that calls onKapat", () => {
    const onKapat = vi.fn();
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <TahsilatFormu muvekkiller={[]} bugun="2026-11-23" onKapat={onKapat} />
      </OturumSaglayici>,
    );
    expect(screen.getByRole("dialog", { name: "Tahsilat ekle" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(onKapat).toHaveBeenCalled();
  });
});
