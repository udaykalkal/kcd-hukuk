// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { OturumSaglayici } from "../../kancalar";
import { DurusmaFormu } from "./DurusmaFormlari";

afterEach(() => cleanup());

describe("the move form and a day before today", () => {
  it("offers Yine de kaydet, asks again when the day changes, and saves once ticked", async () => {
    const t = await kur();
    let bitti = false;
    render(
      <OturumSaglayici oturum={t.o}>
        <DurusmaFormu dosya="D-0118" ilk={{ tarih: "2026-12-03", saat: "10:30", sekil: "", yer: "", not: "" }} duzenle={{ kayitNo: "E-0501-k2", mod: "tarih" }} simdi={new Date("2026-11-23T07:00:00Z")} onBitti={() => (bitti = true)} onKapat={() => {}} ardisik={false} onArdisik={() => {}} />
      </OturumSaglayici>,
    );
    const gun = (v: string) => fireEvent.change(screen.getByLabelText("Tarih"), { target: { value: v } });
    const kaydet = () => act(async () => void fireEvent.click(screen.getByRole("button", { name: "Kaydet" })));
    const tarihler = () => (t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR") as string[][]).map((r) => r.join("|")).join("\n");

    // a Saturday is asked about and ticked, then the day becomes one before today: the tick does not carry over
    gun("2026-12-05");
    await kaydet();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Yine de kaydet" }));
    gun("2026-11-16");
    expect(screen.queryByRole("checkbox", { name: "Yine de kaydet" })).toBeNull();
    await kaydet();
    const kutu = (await screen.findByRole("checkbox", { name: "Yine de kaydet" })) as HTMLInputElement;
    expect(kutu.checked).toBe(false);
    expect(bitti).toBe(false);
    expect(tarihler()).not.toContain("16.11.2026");
    fireEvent.click(kutu);
    await kaydet();
    expect(bitti).toBe(true);
    expect(tarihler()).toContain("16.11.2026");
  });
});
