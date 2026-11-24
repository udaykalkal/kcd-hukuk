// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { IctihatPlug } from "../../../servis/ictihat";
import { ictihatSahte } from "../../../servis/ictihat";
import { IctihatArama } from "./IctihatArama";

afterEach(cleanup);

async function hazir() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  const d = await f.durum();
  return { f, kaynaklar: d.ok ? d.deger : [] };
}

describe("İçtihat search: a slow source", () => {
  it("shows the seconds waited and Vazgeç; Vazgeç aborts the request and a late answer leaves nothing behind", async () => {
    const { f, kaynaklar } = await hazir();
    let sinyal: AbortSignal | undefined;
    let gec: () => void = () => undefined;
    const yavas: IctihatPlug = {
      ...f,
      ara: (i) => {
        sinyal = i.sinyal;
        return new Promise((coz) => { gec = () => void f.ara(i).then(coz); });
      },
    };
    render(<IctihatArama plug={yavas} kaynaklar={kaynaklar} />);
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const durum = await screen.findByRole("status");
    expect(durum.textContent).toMatch(/Aranıyor… \d+ sn/);
    expect(sinyal?.aborted).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(sinyal?.aborted).toBe(true);
    expect(screen.queryByText("Aranıyor…")).toBeNull();
    expect(screen.getByText("Arama durduruldu.")).toBeTruthy();
    // the service answers after all: the list does not appear
    await act(async () => { gec(); });
    expect(screen.queryByRole("list", { name: "Sonuçlar" })).toBeNull();
    // and the lawyer can search again
    expect((screen.getByRole("button", { name: "Ara" }) as HTMLButtonElement).disabled).toBe(false);
  });
});
