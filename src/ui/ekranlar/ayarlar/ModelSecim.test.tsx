// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { ModelSecici } from "./ModelSecici";

afterEach(cleanup);
const grup = (anahtar: string, ad: string, modeller: string[]) => ({ anahtar, kapsam: anahtar.startsWith("ofis") ? "ofis" as const : "kendi" as const, ad, saglayici: "x", son4: "1111", varsayilan: modeller[0] as string, modeller });

async function hazirla() {
  const k = await kur();
  const kisi = k.o.al().profil?.eposta || k.o.al().profil?.kisa || "";
  await k.o.komut("ayarYaz", { komutId: "m1", anahtar: "asistanModelleri", deger: JSON.stringify({ hizli: { anahtar: "ofis:1", model: "m-hizli" }, ayrintili: { anahtar: "ofis:1", model: "m-ayrinti" } }) });
  await k.o.komut("ayarYaz", { komutId: "m2", anahtar: `modelYildizlari.${kisi.toLowerCase()}`, deger: JSON.stringify([{ anahtar: "kendi:2", model: "m-yildiz" }]) });
  k.o.modelSecenekleri = async () => tamam({ saglayici: "x", modeller: [], varsayilan: "", gruplar: [grup("ofis:1", "Ofis anahtarı", ["m-hizli", "m-ayrinti"]), grup("kendi:2", "İkinci anahtar", ["m-yildiz", "m-diger"])] });
  render(<OturumSaglayici oturum={k.o}><ModelSecici dar /></OturumSaglayici>);
  const sec = (await screen.findByRole("combobox", { name: "Model" })) as HTMLSelectElement;
  return { k, sec };
}

describe("choosing the model wherever AI is used (publish 2.8)", () => {
  it("lists the office's one model and the starred model of another key, opens on the default and keeps what is chosen", async () => {
    const { k, sec } = await hazirla();
    const metinler = [...sec.options].map((o) => o.textContent);
    expect(metinler.join("|")).toMatch(/Büro modeli \(varsayılan\).*İkinci anahtar/);
    expect(metinler.join("|")).not.toMatch(/Hızlı|Ayrıntılı|m-diger|m-hizli/);
    expect(sec.value).toBe("ofis:1|m-ayrinti");
    // no depth to choose anywhere (05.12.2026)
    expect(screen.queryByRole("combobox", { name: "Efor" })).toBeNull();
    fireEvent.change(sec, { target: { value: "kendi:2|m-yildiz" } });
    await waitFor(() => expect(k.o.al().modelSecimi).toMatchObject({ anahtar: "kendi:2", model: "m-yildiz" }));
    fireEvent.change(sec, { target: { value: "ofis:1|m-ayrinti" } });
    await waitFor(() => expect(k.o.al().modelSecimi).toMatchObject({ anahtar: "ofis:1", model: "m-ayrinti" }));
    fireEvent.change(sec, { target: { value: "kendi:2|m-yildiz" } });
    await waitFor(() => expect(k.o.al().modelSecimi).toMatchObject({ anahtar: "kendi:2", model: "m-yildiz" }));
    expect(sec.value).toBe("kendi:2|m-yildiz");
    // not stored: the default is what comes back after a reload
    expect(k.o.al().modelVarsayilan.model).toBe("");
    // one control: making it the default is a line of the same list, not a button beside it
    expect(screen.queryByRole("button", { name: "Varsayılan yap" })).toBeNull();
    fireEvent.change(sec, { target: { value: "__varsayilan__" } });
    await waitFor(() => expect(k.o.al().modelVarsayilan).toMatchObject({ anahtar: "kendi:2", model: "m-yildiz" }));
  });
});
