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
