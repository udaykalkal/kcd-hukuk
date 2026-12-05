// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { KararEkle, kararKunyeMetni } from "./KararEkle";

afterEach(cleanup);

const BASLIK = "T.C. YARGITAY 3. Hukuk Dairesi 2022/5678 E., 2023/910 K. 03.05.2023 tarihli karar. Kiracının tahliyesi istenmiştir.";

function ac(secenek: { dosyaNo?: string; emsalaEkle?: (k: string) => Promise<boolean> } = {}) {
  const plug = ictihatSahte();
  const eklenen: string[] = [];
  const kapat = vi.fn();
  render(<KararEkle plug={plug} onKapat={kapat} onEklendi={(k) => eklenen.push(k)} {...secenek} />);
  return { plug, eklenen, kapat };
}

describe("Karar ekle", () => {
  it("names a decision the way lawyers cite it", () => {
    expect(kararKunyeMetni({ mahkeme: "Yargıtay", daire: "9. Hukuk Dairesi", esas: "2023/1234", karar: "2024/567", tarih: "2024-03-12" })).toBe("Yargıtay 9. Hukuk Dairesi · 2023/1234 E., 2024/567 K. · 12.03.2024");
    expect(kararKunyeMetni({ mahkeme: "Anayasa Mahkemesi", daire: "", esas: "2018/12345", karar: "", tarih: "" })).toBe("Anayasa Mahkemesi · 2018/12345 E.");
  });

  it("a file: the window says that Drive may keep a converted copy, before and after the file is chosen", async () => {
    ac();
    const soz = /dönüştürülmüş kopyası ofisin Drive.ında kalır/;
    expect(screen.queryByText(soz)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    expect(screen.getByText(soz)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Karar dosyası"), { target: { files: [new File(["deneme"], "karar.pdf", { type: "application/pdf" })] } });
    await screen.findByText(/karar\.pdf/);
    expect(screen.getByText(soz)).toBeTruthy();
  });

  it("pasted text: the künye is read and shown editable, then Ekle puts the decision into the search", async () => {
    const { plug, eklenen, kapat } = ac();
    expect((screen.getByRole("button", { name: "Künyeyi oku" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Karar metni"), { target: { value: BASLIK } });
    fireEvent.click(screen.getByRole("button", { name: "Künyeyi oku" }));
    expect(((await screen.findByLabelText("Esas no")) as HTMLInputElement).value).toBe("2022/5678");
    expect((screen.getByLabelText("Karar no") as HTMLInputElement).value).toBe("2023/910");
    expect((screen.getByLabelText("Daire") as HTMLInputElement).value).toBe("3. Hukuk Dairesi");
    expect((screen.getByLabelText("Mahkeme") as HTMLInputElement).value).toBe("Yargıtay");
    expect((screen.getByLabelText(/Karar tarihi/) as HTMLInputElement).value).toBe("03.05.2023");
    // the lawyer corrects a field before adding
    fireEvent.change(screen.getByLabelText("Daire"), { target: { value: "13. Hukuk Dairesi" } });
    fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    expect(eklenen).toEqual(["Yargıtay 13. Hukuk Dairesi · 2022/5678 E., 2023/910 K. · 03.05.2023"]);
    // searchable at once, marked as the office's own source
    const r = await plug.ara({ q: "tahliyesi" });
    expect(r.ok && r.deger.map((k) => [k.kaynak, k.mahkeme])).toEqual([["ofis", "Yargıtay 13. Hukuk Dairesi"]]);
  });

  it("warns when the same decision is already there and does not add it twice", async () => {
    const plug = ictihatSahte();
    await plug.kararEkle({ metin: BASLIK });
    const eklenen: string[] = [];
    render(<KararEkle plug={plug} onKapat={() => undefined} onEklendi={(k) => eklenen.push(k)} />);
    fireEvent.change(screen.getByLabelText("Karar metni"), { target: { value: BASLIK } });
    fireEvent.click(screen.getByRole("button", { name: "Künyeyi oku" }));
    expect((await screen.findByRole("alert")).textContent).toContain("zaten kayıtlı");
    expect((screen.getByRole("button", { name: "Ekle" }) as HTMLButtonElement).disabled).toBe(true);
    expect(eklenen).toEqual([]);
    // changing a number clears the warning: it is another decision then
    fireEvent.change(screen.getByLabelText("Karar no"), { target: { value: "2023/911" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect((screen.getByRole("button", { name: "Ekle" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("a file from the computer is sent as it is and read by the relay; a file in Drive is sent by its id", async () => {
    const { plug } = ac();
    const oku = vi.spyOn(plug, "kararOnizle");
    fireEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    expect((screen.getByRole("button", { name: "Künyeyi oku" }) as HTMLButtonElement).disabled).toBe(true);
    const girdi = screen.getByLabelText("Karar dosyası") as HTMLInputElement;
    fireEvent.change(girdi, { target: { files: [new File(["%PDF-1.4 sahte"], "karar.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByText(/karar\.pdf/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Künyeyi oku" }));
    expect(((await screen.findByLabelText("Esas no")) as HTMLInputElement).value).toBe("2023/1234");
    expect(oku.mock.calls[0]?.[0].dosya).toMatchObject({ ad: "karar.pdf", mime: "application/pdf", icerik: btoa("%PDF-1.4 sahte") });
    // without a session there is no Drive: only the computer is offered
    expect(screen.queryByRole("button", { name: "Drive'dan seç" })).toBeNull();
  });

  it("a file that is too large is refused before it travels", () => {
    ac();
    fireEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    const buyuk = new File(["x"], "buyuk.pdf", { type: "application/pdf" });
    Object.defineProperty(buyuk, "size", { value: 16 * 1024 * 1024 });
    fireEvent.change(screen.getByLabelText("Karar dosyası"), { target: { files: [buyuk] } });
    expect(screen.getByRole("alert").textContent).toContain("çok büyük");
  });

  it("künye only: the fields start empty, Ekle waits for the court and a number, and the decision is found by its numbers", async () => {
    const { plug, eklenen } = ac();
    fireEvent.click(screen.getByRole("button", { name: "Yalnız künye" }));
    fireEvent.click(screen.getByRole("button", { name: "Devam" }));
    expect((await screen.findByText(/yalnız numaralarıyla bulunur/)) ).toBeTruthy();
    expect((screen.getByRole("button", { name: "Ekle" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Mahkeme"), { target: { value: "Danıştay" } });
    fireEvent.change(screen.getByLabelText("Esas no"), { target: { value: "2021/321" } });
    fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(eklenen).toEqual(["Danıştay · 2021/321 E."]));
    const r = await plug.ara({ q: "2021/321" });
    expect(r.ok && r.deger.length).toBe(1);
  });

  it("from a dosya the decision is also written to the dosya's Emsal list; a decision already in the source can be tied to the dosya alone", async () => {
    const emsal: string[] = [];
    const plug = ictihatSahte();
    await plug.kararEkle({ metin: BASLIK });
    const eklenen: string[] = [];
    const kapat = vi.fn();
    render(<KararEkle plug={plug} dosyaNo="D-0001" onKapat={kapat} onEklendi={(k) => eklenen.push(k)} emsalaEkle={async (k) => (emsal.push(k), true)} />);
    fireEvent.change(screen.getByLabelText("Karar metni"), { target: { value: BASLIK } });
    fireEvent.click(screen.getByRole("button", { name: "Künyeyi oku" }));
    fireEvent.click(await screen.findByRole("button", { name: "Yalnız bu dosyanın emsallerine ekle" }));
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    expect(emsal).toEqual(["Yargıtay 3. Hukuk Dairesi · 2022/5678 E., 2023/910 K. · 03.05.2023"]);
    expect(eklenen).toEqual([]);
  });

  it("a new decision from a dosya goes to both places", async () => {
    const emsal: string[] = [];
    const { eklenen, kapat } = ac({ dosyaNo: "D-0001", emsalaEkle: async (k) => (emsal.push(k), true) });
    fireEvent.change(screen.getByLabelText("Karar metni"), { target: { value: BASLIK } });
    fireEvent.click(screen.getByRole("button", { name: "Künyeyi oku" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    expect(emsal).toHaveLength(1);
    expect(eklenen).toHaveLength(1);
  });
});
