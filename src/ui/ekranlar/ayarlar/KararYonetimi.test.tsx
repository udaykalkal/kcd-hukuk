// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { ListeKarti } from "../../ds";
import { KararYonetimi } from "./KararYonetimi";

afterEach(cleanup);

async function hazir() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  return f;
}
const BASLIK = "T.C. YARGITAY 3. Hukuk Dairesi 2022/5678 E., 2023/910 K. 03.05.2023 tarihli karar. Kiracının tahliyesi istenmiştir.";

async function kararAc(f: Awaited<ReturnType<typeof hazir>>) {
  render(<ListeKarti etiket="Yönetim araçları"><KararYonetimi plug={f} /></ListeKarti>);
  fireEvent.click(await screen.findByRole("button", { name: /İçtihat kararları/ }));
  const p = await screen.findByRole("dialog", { name: "İçtihat kararları" });
  fireEvent.change(await within(p).findByLabelText("Ne arıyorsunuz"), { target: { value: "tahliyesi" } });
  fireEvent.click(within(p).getByRole("button", { name: "Ara" }));
  const liste = await within(p).findByRole("list", { name: "Sonuçlar" });
  fireEvent.click(within(liste).getByRole("button", { name: "Kararı aç" }));
  return await screen.findByRole("dialog", { name: /3\. Hukuk Dairesi/ });
}

describe("Ayarlar › Yönetim: İçtihat kararları", () => {
  it("the yönetici takes an office decision out of the search; it is not deleted", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    const d = await kararAc(f);
    fireEvent.click(within(d).getByRole("button", { name: "Aramadan çıkar" }));
    expect((await screen.findByText("Karar aramadan çıkarıldı. Kayıt silinmedi.")).tagName).toBe("P");
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
    expect((await f.karar("ofis:1")).ok).toBe(true);
  });

  it("Düzelt: corrects the künye and the text; the old one is archived (not deleted), the corrected one is searchable", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    const d = await kararAc(f);
    fireEvent.click(within(d).getByRole("button", { name: "Düzelt" }));
    const p = await screen.findByRole("dialog", { name: "Kararı düzelt" });
    expect((within(p).getByRole("button", { name: "Düzelt" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(p).getByLabelText("Karar no"), { target: { value: "2023/911" } });
    fireEvent.change(within(p).getByLabelText("Karar metni"), { target: { value: "Düzeltilmiş metin: tahliyesi istenmiştir." } });
    fireEvent.click(within(p).getByRole("button", { name: "Düzelt" }));
    expect((await screen.findByText(/Karar düzeltildi:/)).textContent).toContain("2023/911 K.");
    expect(screen.queryByRole("dialog", { name: "Kararı düzelt" })).toBeNull();
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
    expect((await f.karar("ofis:1")).ok).toBe(true);
    const ara = await f.ara({ q: "tahliyesi" });
    expect(ara.ok && ara.deger.filter((k) => k.kaynak === "ofis").map((k) => k.karar)).toEqual(["2023/911"]);
  });
});
