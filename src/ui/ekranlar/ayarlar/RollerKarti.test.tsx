// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ModelGrubu } from "../../../oturum/oturum";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { RollerKarti } from "./RollerKarti";

afterEach(cleanup);

const ofis: ModelGrubu = { anahtar: "ofis:1", kapsam: "ofis", ad: "Ofis anahtarı", saglayici: "anthropic", son4: "1234", varsayilan: "claude-haiku-4-5", modeller: ["claude-haiku-4-5", "claude-sonnet-4-5"] };
const grok: ModelGrubu = { anahtar: "ofis:2", kapsam: "ofis", ad: "Ücretsiz anahtar", saglayici: "groq", son4: "9999", varsayilan: "llama-3", modeller: ["llama-3"] };

async function hazir(ayar?: unknown, gruplar: ModelGrubu[] = [ofis, grok]) {
  const k = await kur({}, undefined, { yonetici: true });
  if (ayar !== undefined) await k.o.komut("ayarYaz", { komutId: "r0", anahtar: "asistanModelleri", deger: JSON.stringify(ayar) });
  render(<OturumSaglayici oturum={k.o}><RollerKarti gruplar={gruplar} /></OturumSaglayici>);
  return { k };
}
const yazili = (k: Awaited<ReturnType<typeof kur>>) => {
  const a = k.o.al().magaza?.baglanti?.ayarlar["asistanModelleri"];
  return (typeof a === "string" ? JSON.parse(a) : a) as { roller?: { id: string; ad: string; varsayilanEfor: string; adaylar: { saglayici: string; model: string; ucretli: boolean }[] }[]; hizli?: unknown };
};

describe("19-UB-06: roles on the settings screen", () => {
  it("2.30: the old pair shows as the office's one model with its cost; no Hızlı or Ayrıntılı is named", async () => {
    await hazir({ hizli: { anahtar: "ofis:1", model: "claude-haiku-4-5" }, ayrintili: { anahtar: "ofis:1", model: "claude-sonnet-4-5" } });
    const tek = await screen.findByRole("button", { name: /^Büro modeli/ });
    expect(tek.textContent).toContain("Ücretli"); // converted entries start paid
    expect(tek.textContent).toMatch(/sonnet/i);
    expect(document.body.textContent).not.toMatch(/Hızlı|Ayrıntılı/);
  });

  it("a new role: name, a model from the office's own keys (starts Ücretli), saved as roles", async () => {
    const { k } = await hazir({ hizli: { anahtar: "ofis:1", model: "claude-haiku-4-5" } });
    fireEvent.click(screen.getByRole("button", { name: "Rol ekle" }));
    const pen = await screen.findByRole("dialog", { name: "Rol ekle" });
    const kaydet = within(pen).getByRole("button", { name: "Kaydet" }) as HTMLButtonElement;
    expect(kaydet.disabled).toBe(true); // a name and a model first
    fireEvent.change(within(pen).getByLabelText("Rolün adı"), { target: { value: "Derin çalışma" } });
    fireEvent.change(within(pen).getByRole("combobox", { name: "Model ekle" }), { target: { value: "llama" } });
    fireEvent.click(within(pen).getByRole("option", { name: /Llama/i }));
    expect(within(pen).getByRole("button", { name: /Ücretli, ücretsiz olarak işaretle/ })).toBeTruthy(); // never free by itself
    expect(kaydet.disabled).toBe(false);
    fireEvent.click(within(pen).getByRole("button", { name: /Ücretli, ücretsiz olarak işaretle/ }));
    fireEvent.click(kaydet);
    await waitFor(() => expect(yazili(k).roller?.map((r) => r.id)).toEqual(["hizli", "derin-calisma"]));
    const yeni = yazili(k).roller?.find((r) => r.id === "derin-calisma");
    expect(yeni?.adaylar).toEqual([{ saglayici: "groq", model: "llama-3", ucretli: false }]);
    expect(yazili(k).hizli).toEqual({ anahtar: "ofis:1", model: "claude-haiku-4-5" }); // the lawyer's picker still reads this
  });

  it("the order of the models is changed with the arrows", async () => {
    const { k } = await hazir({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [{ saglayici: "anthropic", model: "claude-haiku-4-5", ucretli: true }, { saglayici: "groq", model: "llama-3", ucretli: false }] }] });
    fireEvent.click(await screen.findByRole("button", { name: /^Büro modeli/ }));
    const pen = await screen.findByRole("dialog", { name: "Rolü düzenle" });
    fireEvent.click(within(pen).getByRole("button", { name: "Llama 3 yukarı" }));
    fireEvent.click(within(pen).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(yazili(k).roller?.[0]?.adaylar.map((a) => a.model)).toEqual(["llama-3", "claude-haiku-4-5"]));
  });

  it("a role is removed only after a second press that names it", async () => {
    const { k } = await hazir({ roller: [{ id: "a", ad: "Ara", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "llama-3", ucretli: false }] }, { id: "b", ad: "Bora", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "llama-3", ucretli: false }] }] });
    fireEvent.click(await screen.findByRole("button", { name: /^Ara/ }));
    const pen = await screen.findByRole("dialog", { name: "Rolü düzenle" });
    fireEvent.click(within(pen).getByRole("button", { name: "Rolü sil" }));
    expect(yazili(k).roller).toHaveLength(2);
    fireEvent.click(within(pen).getByRole("button", { name: "Evet, rolü sil" }));
    await waitFor(() => expect(yazili(k).roller?.map((r) => r.id)).toEqual(["b"]));
  });

  it("shows nothing when the office has no key and no role", async () => {
    await hazir(undefined, [{ ...ofis, kapsam: "kendi", anahtar: "kendi:1" }]);
    expect(screen.queryByRole("button", { name: "Rol ekle" })).toBeNull();
  });
});
