// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sorguListe";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { TopluPenceresi } from "./TopluPenceresi";

afterEach(cleanup);

const satir = (kayit: string, durum: string): Satir => ({ kayit, durum, sorumlu: "Ayşe Yılmaz", muvekkil: "Kurgu " + kayit } as unknown as Satir);
const liste = [satir("D-0001", "Derdest"), satir("D-0002", "Derdest")];

function ac() {
  const t = sahteOturum();
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <TopluPenceresi kayitlar={liste} sekme={"dava" as never} onKapat={() => undefined} />
    </OturumSaglayici>,
  );
}

describe("TopluPenceresi", () => {
  it("opens with no file ticked and the action off, then counts what is ticked", () => {
    ac();
    const kutular = screen.getAllByRole("checkbox").filter((k) => k.closest(".toplu-liste"));
    expect(kutular).toHaveLength(2);
    expect(kutular.every((k) => !(k as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByText(/Tümünü seç \(0 \/ 2\)/)).toBeTruthy();
    const dugme = screen.getByRole("button", { name: /^Kaydet/ }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    expect(dugme.textContent).toContain("0 dosya");
    const sec = screen.getByLabelText("Durum") as HTMLSelectElement;
    fireEvent.change(sec, { target: { value: sec.options[sec.options.length - 1]?.value ?? "" } });
    expect(dugme.disabled).toBe(true);
    fireEvent.click(kutular[0] as HTMLElement);
    expect(dugme.disabled).toBe(false);
    expect(dugme.textContent).toContain("1 dosya");
  });
});
