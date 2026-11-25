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
    expect(await screen.findByText(/Henüz aranabilir kaynak yok/)).toBeTruthy();
    expect(screen.queryByRole("form", { name: "İçtihat ara" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Yargıtay" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Yönetici" }));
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
    fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
    const d = await screen.findByRole("dialog", { name: /3\. Hukuk Dairesi · 2025\/10 E\., 2026\/5 K\. · 12\.01\.2026/ });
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

  async function hazirKur() {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    return f;
  }

  it("Enter in the search box runs the search", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    const kutu = await screen.findByLabelText("Ne arıyorsunuz");
    fireEvent.change(kutu, { target: { value: "kira bedelinin" } });
    fireEvent.submit(kutu.closest("form")!);
    expect(await screen.findByRole("list", { name: "Sonuçlar" })).toBeTruthy();
    expect(screen.getByText(/^\d+ karar · uygunluk puanına göre sıralı$/)).toBeTruthy();
  });

  it("each state has its own sentence: not searched yet, waiting, failed, no source", async () => {
    const f = await hazirKur();
    let birak: () => void = () => undefined;
    const yavas = { ...f, ara: (i: Parameters<typeof f.ara>[0]) => new Promise<Awaited<ReturnType<typeof f.ara>>>((coz) => { birak = () => void f.ara(i).then(coz); }) };
    const { unmount } = render(<Ictihat plug={yavas} />);
    expect(await screen.findByText(/Henüz arama yapmadınız/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect(await screen.findByText("Aranıyor…")).toBeTruthy();
    await act(async () => { birak(); });
    await waitFor(() => expect(screen.queryByText("Aranıyor…")).toBeNull());
    unmount();

    const bozuk = { ...f, ara: async () => ({ ok: false as const, kod: "ictihat_ulasilamiyor" as const }) };
    render(<Ictihat plug={bozuk} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Arama olmadı: İçtihat hizmetine ulaşılamıyor");
    cleanup();

    render(<Ictihat plug={ictihatSahte()} />);
    expect(await screen.findByText(/Henüz aranabilir kaynak yok/)).toBeTruthy();
  });

  it("the decision window counts matches in the text", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
    const d = await screen.findByRole("dialog");
    fireEvent.change(within(d).getByLabelText("Metinde ara"), { target: { value: "kira" } });
    expect(within(d).getByLabelText("Eşleşme sayısı").textContent).toMatch(/^1 \/ [1-9]\d*$/);
    expect(d.querySelectorAll("mark").length).toBeGreaterThan(0);
    expect(within(d).getByRole("button", { name: "Künyeyi kopyala" })).toBeTruthy();
  });

  it("sources management is behind a Yönetici button, not on the lawyer's page", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    await screen.findByLabelText("Ne arıyorsunuz");
    expect(screen.queryByText(/Kaynaklar \(yönetici\)/)).toBeNull();
    expect(screen.queryByRole("group", { name: "Yargıtay" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yönetici" }));
    const pencere = await screen.findByRole("dialog", { name: /İçtihat kaynakları/ });
    expect(within(pencere).getByRole("group", { name: "Yargıtay" })).toBeTruthy();
  });

  it("only ready sources are offered as filter chips", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    const cipler = await screen.findByRole("group", { name: "Aranacak kaynaklar" });
    expect(within(cipler).getByRole("button", { name: "Yargıtay" })).toBeTruthy();
    expect(cipler.textContent).not.toMatch(/hazır değil|hazırlanıyor/);
    expect(within(cipler).getAllByRole("button").length).toBe(1);
  });
});
