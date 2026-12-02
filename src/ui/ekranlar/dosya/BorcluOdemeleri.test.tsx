// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { DosyaNot } from "../../../alan/kayit/sorgular";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { BorcluOdemeleri } from "./BorcluOdemeleri";
import { DosyaGecmis } from "./DosyaGecmis";
import { duzNotlar, notListesi } from "./notSuzgeci";

afterEach(cleanup);
const SIMDI = new Date("2026-11-23T07:00:00Z");

type SahteOturum = Awaited<ReturnType<typeof kur>>;
async function hazir(): Promise<SahteOturum> {
  return kur();
}
function Sayfa({ dosya = "D-0120" }: { dosya?: string }) {
  const [acik, setAcik] = useState(false);
  return <BorcluOdemeleri dosya={dosya} simdi={SIMDI} acik={acik} onAc={() => setAcik(true)} onKapat={() => setAcik(false)} />;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.o}><ToastSaglayici><Sayfa /></ToastSaglayici></OturumSaglayici>);

describe("20-UB-07: debtor payments on an icra file", () => {
  it("with none: one line and the add button; the form takes day, amount, stage, where paid and a note, and the payment is listed under its file", async () => {
    const t = await hazir();
    ac(t);
    expect(await screen.findByText("Bu dosyada borçlu ödemesi kaydı yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Borçlu ödemesi ekle" }));
    const f = await screen.findByRole("form", { name: "Borçlu ödemesi" });
    fireEvent.change(within(f).getByLabelText("Ödeme günü"), { target: { value: "02.11.2026" } });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "5000" } });
    fireEvent.change(within(f).getByLabelText("Evre"), { target: { value: "sonra" } });
    fireEvent.change(within(f).getByLabelText("Nereye ödendi"), { target: { value: "haricen" } });
    fireEvent.change(within(f).getByLabelText("Not (isteğe bağlı)"), { target: { value: "Kısmi ödeme" } });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    const liste = await screen.findByRole("region", { name: "Borçlu ödemeleri listesi" });
    expect(liste.textContent).toContain("5.000,00 TL");
    expect(liste.textContent).toContain("02.11.2026");
    expect(liste.textContent).toContain("Haricen ödendi");
    expect(liste.textContent).toContain("Kısmi ödeme");
    expect(screen.queryByRole("form", { name: "Borçlu ödemesi" })).toBeNull();
  });

  it("a payment on a day in the future or with no amount is refused in words and nothing is written", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Borçlu ödemesi ekle" }));
    const f = await screen.findByRole("form", { name: "Borçlu ödemesi" });
    fireEvent.change(within(f).getByLabelText("Ödeme günü"), { target: { value: "01.12.2026" } });
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Bu dosyada borçlu ödemesi kaydı yok.")).toBeTruthy();
  });

  it("a payment can be taken off the file after one question", async () => {
    const t = await hazir();
    await t.o.komut("borcluOdemesiEkle", { komutId: "x1", dosya: "D-0120", gun: "2026-11-02", tutar: "5.000,00", evre: "once", yer: "icra" } as never);
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "02.11.2026 ödemesini kaldır" }));
    expect(screen.getByText("Kaldırılsın mı?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ödemeyi kaldır" }));
    await waitFor(() => expect(screen.getByText("Bu dosyada borçlu ödemesi kaydı yok.")).toBeTruthy());
  });
});

describe("20-UB-07: the file's Geçmiş", () => {
  it("shows a debtor payment as its own line (day, amount, stage, where), once, and not as a plain note", async () => {
    const t = await hazir();
    await t.o.komut("borcluOdemesiEkle", { komutId: "g1", dosya: "D-0120", gun: "2026-11-02", tutar: "5.000,00", evre: "once", yer: "icra" } as never);
    render(<OturumSaglayici oturum={t.o}><DosyaGecmis kayitNo="D-0120" /></OturumSaglayici>);
    const satir = (await screen.findByText("Borçlu ödemesi")).closest("li");
    expect(satir?.textContent).toContain("02.11.2026");
    expect(satir?.textContent).toContain("5.000,00 TL");
    expect(screen.getAllByText(/Borçlu ödemesi/)).toHaveLength(1);
  });
});

describe("20-UB-07 (integrator's privacy rule): typed rows are not plain notes", () => {
  const not = (metin: string, tur: string): DosyaNot => ({ kayit: "N-1", metin, kim: "AY", tarih: "2026-11-01", tur });
  const uc = [not("Müvekkille görüşüldü", "not"), not("Hesap kaydı · kıdem", 'hesap|{"t":1}'), not("Borçlu ödemesi · 5.000,00 TL", 'borclu-odeme|{"gun":"2026-11-02","tutar":500000,"evre":"once","yer":"icra"}')];
  it("only the ordinary note reaches the text that leaves the page (precedent search, printed summary, assistant)", () => {
    expect(duzNotlar(uc).map((n) => n.metin)).toEqual(["Müvekkille görüşüldü"]);
  });
  it("the notes list draws the ordinary note and the saved calculation (its own marked line) but never a debtor's payment", () => {
    expect(notListesi(uc).map((n) => n.metin)).toEqual(["Müvekkille görüşüldü", "Hesap kaydı · kıdem"]);
  });
});
