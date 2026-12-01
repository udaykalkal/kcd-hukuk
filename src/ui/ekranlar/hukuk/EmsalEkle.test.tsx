// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ictihatSahte } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { Emsal } from "./Emsal";

afterEach(cleanup);

describe("Hukuk › Emsal › Emsal ekle", () => {
  it("is off without the search service; with it, a decision is picked, a dosya is picked and the decision lands in that dosya's list", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    const simdi = new Date("2026-11-23T07:00:00Z");
    const goster = (plug?: ReturnType<typeof ictihatSahte>) => (
      <OturumSaglayici oturum={t.oturum}>
        <Emsal okuma={izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))} simdi={simdi} {...(plug ? { plug } : {})} />
      </OturumSaglayici>
    );
    const { rerender } = render(goster());
    expect(screen.queryByRole("button", { name: "Emsal ekle" })).toBeNull();
    rerender(goster(f));
    fireEvent.click(screen.getByRole("button", { name: "Emsal ekle" }));
    const pencere = await screen.findByRole("dialog", { name: "Emsal ekle" });
    expect((within(pencere).getByRole("button", { name: "Ekle" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(pencere).getByLabelText("Karar ara"), { target: { value: "kira" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Ara" }));
    fireEvent.click(await within(pencere).findByRole("button", { name: /3\. Hukuk Dairesi/ }));
    fireEvent.change(within(pencere).getByLabelText("Hangi dosyanın emsali?"), { target: { value: "D-0001" } });
    fireEvent.click(await within(pencere).findByRole("option"));
    fireEvent.click(within(pencere).getByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Emsal ekle" })).toBeNull());
    const satirlar = (izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))?.emsaller ?? []).slice(1).map((r) => r.join("|"));
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0]).toContain("D-0001");
    expect(satirlar[0]).toContain("3. Hukuk Dairesi");
  });

  it("a save that only waits on the list closes the window too (nothing typed is lost) and the decision is on the waiting list", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Emsal okuma={izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))} simdi={new Date("2026-11-23T07:00:00Z")} plug={f} />
      </OturumSaglayici>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Emsal ekle" }));
    const pencere = await screen.findByRole("dialog", { name: "Emsal ekle" });
    fireEvent.change(within(pencere).getByLabelText("Karar ara"), { target: { value: "kira" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Ara" }));
    fireEvent.click(await within(pencere).findByRole("button", { name: /3\. Hukuk Dairesi/ }));
    fireEvent.change(within(pencere).getByLabelText("Hangi dosyanın emsali?"), { target: { value: "D-0001" } });
    fireEvent.click(await within(pencere).findByRole("option"));
    t.hava.yazHatasi = true;
    fireEvent.click(within(pencere).getByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Emsal ekle" })).toBeNull());
    expect(t.oturum.al().bekleyen).toHaveLength(1);
  });
});
