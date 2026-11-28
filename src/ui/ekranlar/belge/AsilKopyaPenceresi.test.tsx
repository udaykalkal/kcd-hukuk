// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { zipYap } from "../../../servis/disaAktar";
import { AsilKopyaPenceresi } from "./AsilKopyaPenceresi";

/** Publish 1.3: a copy of the office's own file with typed changes, downloaded. All made up. */
const b = (s: string) => new TextEncoder().encode(s);
const udf = zipYap([["content.xml", b('<template><content><![CDATA[Davacı: Eski Kişi\n]]></content><elements><paragraph><content startOffset="0" length="18" /></paragraph></elements></template>')]]);

function sec(ad = "dilekce.udf", veri: Uint8Array = udf) {
  const f = new File([veri as BlobPart], ad);
  Object.defineProperty(f, "arrayBuffer", { value: async () => veri.slice().buffer });
  fireEvent.change(screen.getByLabelText("Asıl belge (Word ya da UDF)"), { target: { files: [f] } });
}
const yaz = (eski: string, yeni: string) => {
  fireEvent.change(screen.getByLabelText("1. eski yazı"), { target: { value: eski } });
  fireEvent.change(screen.getByLabelText("1. yeni yazı"), { target: { value: yeni } });
};
const indir = () => fireEvent.click(screen.getByRole("button", { name: "Kopyayı indir" }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Asıl belgeden kopya", () => {
  it("downloads the copy and says what was left out", async () => {
    const adres = vi.fn(() => "blob:x");
    Object.assign(URL, { createObjectURL: adres, revokeObjectURL: vi.fn() });
    const tik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<AsilKopyaPenceresi onKapat={() => undefined} />);
    sec();
    yaz("Eski Kişi", "Yeni Kişi");
    indir();
    await waitFor(() => expect(tik).toHaveBeenCalled());
    expect((await screen.findByRole("status")).textContent).toContain("dilekce - kopya.udf");
  });

  it("gives no copy when the old words are not in the file", async () => {
    const tik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<AsilKopyaPenceresi onKapat={() => undefined} />);
    sec();
    yaz("Olmayan", "Yeni");
    indir();
    expect((await screen.findByRole("alert")).textContent).toContain("Belgede bulunamadı: Olmayan");
    expect(tik).not.toHaveBeenCalled();
  });

  it("refuses an old Word file", () => {
    render(<AsilKopyaPenceresi onKapat={() => undefined} />);
    sec("eski.doc", b("x"));
    expect(screen.getByRole("alert").textContent).toContain(".docx");
  });
});

describe("a model with marked fields", () => {
  const model = zipYap([["content.xml", b('<template><content><![CDATA[{{Müvekkil adı}} {{Ücret:tutar}}\n]]></content><elements><paragraph><content startOffset="0" length="31" /></paragraph></elements></template>')]]);

  it("asks for every field, writes an amount in figures and words, and downloads", async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });
    const tik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<AsilKopyaPenceresi onKapat={() => undefined} />);
    sec("model.udf", model);
    const ad = await screen.findByLabelText("Müvekkil adı");
    expect(screen.queryByLabelText("1. eski yazı")).toBeNull();
    const dugme = screen.getByRole("button", { name: "Belgeyi indir" }) as HTMLButtonElement;
    fireEvent.change(ad, { target: { value: "Örnek Kişi" } });
    expect(dugme.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Ücret"), { target: { value: "25000" } });
    expect(screen.getByText("25.000,00 TL (yirmi beş bin Türk Lirası)")).toBeTruthy();
    expect(dugme.disabled).toBe(false);
    fireEvent.click(dugme);
    await waitFor(() => expect(tik).toHaveBeenCalled());
  });
});
