// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { ListeKarti } from "../../ds";
import { IctihatYonetimi } from "./IctihatYonetimi";

afterEach(cleanup);

const kur = (plug = ictihatSahte()) => {
  render(<ListeKarti etiket="Yönetim araçları"><IctihatYonetimi plug={plug} /></ListeKarti>);
  return plug;
};

describe("Ayarlar › Yönetim: İçtihat", () => {
  it("two rows in the one list: the sources and the update, each with its state, no lone Aç button", async () => {
    kur();
    const satir = await screen.findByRole("button", { name: /İçtihat kaynakları/ });
    await waitFor(() => expect(satir.textContent).toContain("Henüz aranabilir kaynak yok"));
    expect(screen.getByRole("button", { name: /İçtihat güncelleme/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
  });

  it("İçtihat kaynakları opens the download window: a source is downloaded and the row then counts it as ready", async () => {
    const f = kur();
    fireEvent.click(await screen.findByRole("button", { name: /İçtihat kaynakları/ }));
    const pencere = await screen.findByRole("dialog", { name: "İçtihat kaynakları" });
    const grup = await within(pencere).findByRole("group", { name: "Yargıtay" });
    expect(within(grup).getByText(/3,3 GB/)).toBeTruthy();
    fireEvent.click(within(grup).getByRole("button", { name: "İndir" }));
    expect((await within(pencere).findByRole("status")).textContent).toContain("dosya 1/2");
    await act(async () => {
      f.ilerlet();
      f.ilerlet();
    });
    await waitFor(() => expect(within(pencere).getByText(/Hazır · /)).toBeTruthy(), { timeout: 5000 });
    fireEvent.click(within(pencere).getByRole("button", { name: "Pencereyi kapat" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /İçtihat kaynakları/ }).textContent).toContain("1 kaynak hazır"));
  });

  it("İçtihat güncelleme opens the sources with Şimdi güncelle for one that has a fetcher", async () => {
    const f = ictihatSahte();
    await f.indir("yargitay");
    await act(async () => {
      f.ilerlet();
      f.ilerlet();
    });
    kur(f);
    fireEvent.click(await screen.findByRole("button", { name: /İçtihat güncelleme/ }));
    const pencere = await screen.findByRole("dialog", { name: "Kaynaklar" });
    expect(await within(pencere).findByRole("button", { name: /Şimdi güncelle/ })).toBeTruthy();
  });
});
