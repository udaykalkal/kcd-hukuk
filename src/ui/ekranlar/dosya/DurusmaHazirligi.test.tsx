// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { DurusmaHazirligi } from "./DurusmaHazirligi";
import type { SiraSatiri } from "./siradaki";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const SIRA: SiraSatiri[] = [{ anahtar: "durusma:E-0001", tur: "durusma", kayit: "E-0001", zaman: "26 Kas 11:00", ne: "Konya 1. İş", alt: "", ton: "deniz" as never, gun: 3 }];

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const cizim = (t: SahteOturum) => (
  <OturumSaglayici oturum={t.oturum}>
    <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
  </OturumSaglayici>
);

describe("2.24 hearing preparation ticks survive", () => {
  it("a tick is kept with the office, not in the browser tab: it is there after the page is mounted again", async () => {
    const t = await hazir();
    const goster = (anahtar: string) => (
      <OturumSaglayici oturum={t.oturum}>
        <DurusmaHazirligi key={anahtar} kisi="AY" no="D-0001" sira={SIRA} isSayisi={2} belgeSayisi={1} git={() => undefined} />
      </OturumSaglayici>
    );
    const ilk = render(goster("a"));
    fireEvent.click(await screen.findByRole("checkbox", { name: /Duruşma evrakını incele/ }));
    await waitFor(() => expect((screen.getByRole("checkbox", { name: /Duruşma evrakını incele/ }) as HTMLInputElement).checked).toBe(true));
    // nothing was put into the tab's session memory
    expect(sessionStorage.length).toBe(0);
    ilk.unmount();
    sessionStorage.clear();
    render(goster("b"));
    await waitFor(() => expect((screen.getByRole("checkbox", { name: /Duruşma evrakını incele/ }) as HTMLInputElement).checked).toBe(true));
    expect((screen.getByRole("checkbox", { name: /Açık işleri gözden geçir/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("1 / 3");
    void cizim; void act;
  });

  it("another hearing of the same file starts with its own empty list", async () => {
    const t = await hazir();
    const yeni: SiraSatiri[] = [{ ...(SIRA[0] as SiraSatiri), anahtar: "durusma:E-0002", kayit: "E-0002" }];
    const a = render(<OturumSaglayici oturum={t.oturum}><DurusmaHazirligi kisi="AY" no="D-0001" sira={SIRA} isSayisi={0} belgeSayisi={0} git={() => undefined} /></OturumSaglayici>);
    fireEvent.click(await screen.findByRole("checkbox", { name: /Açık işleri gözden geçir/ }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("1 / 3"));
    a.unmount();
    render(<OturumSaglayici oturum={t.oturum}><DurusmaHazirligi kisi="AY" no="D-0001" sira={yeni} isSayisi={0} belgeSayisi={0} git={() => undefined} /></OturumSaglayici>);
    expect(screen.getByRole("status").textContent).toContain("0 / 3");
  });
});

describe("19-UA-06 / 19-UA-10 Hazırlık does not repeat the header and has no filled button", () => {
  const goster = async () => {
    const t = await hazir();
    return render(<OturumSaglayici oturum={t.oturum}><DurusmaHazirligi kisi="AY" no="D-0001" sira={SIRA} isSayisi={2} belgeSayisi={1} git={() => undefined} /></OturumSaglayici>);
  };
  it("the file code and the hearing the header strip already shows are not written again", async () => {
    const g = await goster();
    await screen.findByRole("checkbox", { name: /Duruşma evrakını incele/ });
    expect(g.container.textContent).not.toContain("D-0001");
    expect(g.container.textContent).not.toContain("Konya 1. İş");
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });
  it("no filled (primary) button: the page's own button leads", async () => {
    const g = await goster();
    await screen.findByRole("checkbox", { name: /Duruşma evrakını incele/ });
    expect(g.container.querySelector(".btn.primary")).toBeNull();
    expect(screen.getByRole("button", { name: "Hazırlık notu ekle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Görev ekle" })).toBeTruthy();
  });
  it("with no hearing ahead one calm line says so", async () => {
    const t = await hazir();
    render(<OturumSaglayici oturum={t.oturum}><DurusmaHazirligi kisi="AY" no="D-0001" sira={[]} isSayisi={0} belgeSayisi={0} git={() => undefined} /></OturumSaglayici>);
    expect(screen.getByText("Yeni duruşma tarihi görünmüyor.")).toBeTruthy();
  });
});

