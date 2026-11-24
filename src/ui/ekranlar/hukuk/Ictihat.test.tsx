// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { Ictihat } from "./Ictihat";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("İçtihat", () => {
  it("with no service set up, asks for the address and the key and keeps them on this device", () => {
    render(<Ictihat />);
    const f = screen.getByRole("form", { name: "İçtihat hizmeti" });
    expect((within(f).getByRole("button", { name: "Bağlan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Erişim anahtarı"), { target: { value: "gizli" } });
    expect((within(f).getByRole("button", { name: "Bağlan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("nothing is searchable until a source is downloaded; the download shows its progress; then a search finds and opens a decision", async () => {
    const f = ictihatSahte();
    render(<Ictihat plug={f} />);
    expect(await screen.findByText("Aramak için yukarıdan en az bir kaynak indirin.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "İçtihat ara" })).toBeNull();
    const grup = await screen.findByRole("group", { name: "Yargıtay" });
    expect(within(grup).getByText(/3,3 GB/)).toBeTruthy();
    fireEvent.click(within(grup).getByRole("button", { name: "İndir" }));
    expect((await screen.findByRole("status")).textContent).toContain("dosya 1/2");
    await act(async () => {
      f.ilerlet();
      f.ilerlet();
    });
    // the page reads the list again every few seconds while a download runs
    await waitFor(() => expect(screen.getByRole("form", { name: "İçtihat ara" })).toBeTruthy(), { timeout: 5000 });
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira bedelinin" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    expect(within(liste).getByText(/3\. Hukuk Dairesi/)).toBeTruthy();
    fireEvent.click(within(liste).getByRole("button", { name: "Kararı aç" }));
    const d = await screen.findByRole("dialog");
    expect(d.textContent).toContain("kiracının itirazı yerindedir");
  });

  it("a search with no match says so", async () => {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    render(<Ictihat plug={f} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "zamanaşımı" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect(await screen.findByText("Bu aramayla karar bulunamadı.")).toBeTruthy();
  });

  it("an unreachable service is said in plain words", async () => {
    const kopuk = { ...ictihatSahte(), durum: async () => ({ ok: false as const, kod: "ictihat_ulasilamiyor" as const }) };
    render(<Ictihat plug={kopuk} />);
    expect((await screen.findByRole("alert")).textContent).toContain("İçtihat hizmetine ulaşılamıyor");
  });
});
