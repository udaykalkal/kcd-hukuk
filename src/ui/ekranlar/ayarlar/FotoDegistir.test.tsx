// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

const FOTO = "data:image/jpeg;base64,QUJDREVGRw==";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#ayarlar";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(yonetici = false): Promise<SahteOturum> {
  const t = sahteOturum({ anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
const dosyaVer = (girdi: HTMLElement, f: File) => fireEvent.change(girdi, { target: { files: [f] } });
const ekipHucre = (t: SahteOturum, kisa: string) => {
  const g = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "EKİP") as string[][];
  const sut = (g[0] ?? []).indexOf("FOTOĞRAF");
  return g.find((r) => r[0] === kisa)?.[sut];
};

describe("Ayarlar › Ben › Fotoğraf", () => {
  it("offers 'Fotoğrafı değiştir'; 'Varsayılana dön' only when the person has their own photo, and it clears it", async () => {
    const t = await hazir();
    ac(t);
    expect(await screen.findByRole("button", { name: "Fotoğrafı değiştir" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Varsayılana dön" })).toBeNull();
    await t.oturum.komut("ekipFoto", { komutId: "f1", kisaAd: "AY", foto: FOTO });
    fireEvent.click(await screen.findByRole("button", { name: "Varsayılana dön" }));
    await waitFor(() => expect(ekipHucre(t, "AY")).toBe(""));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Varsayılana dön" })).toBeNull());
  });

  it("17-U-05 (R5): a team cell holding a reference is a photo of their own: the avatar asks the route for it, and 'Varsayılana dön' is offered", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "EKİP") as string[][];
    const sut = (g[0] ?? []).indexOf("FOTOĞRAF");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "EKİP", g.findIndex((r) => r[0] === "AY") + 1, sut + 1, "foto:abc12345");
    await t.oturum.baglan();
    ac(t);
    expect(await screen.findByRole("button", { name: "Varsayılana dön" })).toBeTruthy();
    await waitFor(() => expect(document.querySelector(".ayar-profil img")?.getAttribute("src")).toBe("/aktarici/foto/abc12345"));
  });

  it("refuses an SVG, a file that only claims to be a picture, and an oversize file, in plain Turkish; nothing is written", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Fotoğrafı değiştir" }));
    const girdi = await screen.findByLabelText("Resim dosyası");
    expect(girdi.getAttribute("accept")).toBe("image/jpeg,image/png,image/webp");
    dosyaVer(girdi, new File(["<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>"], "a.svg", { type: "image/svg+xml" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Yalnız JPEG, PNG veya WebP/);
    dosyaVer(girdi, new File(["bu bir resim değil"], "a.png", { type: "image/png" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/gerçek bir JPEG, PNG veya WebP/));
    const buyuk = new File(["x"], "b.jpg", { type: "image/jpeg" });
    Object.defineProperty(buyuk, "size", { value: 6 * 1024 * 1024 });
    dosyaVer(girdi, buyuk);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/5 MB/));
    expect((screen.getByRole("button", { name: "Kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    expect(ekipHucre(t, "AY")).toBe("");
  });
});

describe("Ayarlar › Ofis: the team's pictures", () => {
  const BURO = JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ofis", saglayici: "claude", giris: "agentsiz", kisi: "" });
  it("a yönetici sees the person's picture in the team list and may put a photo back to the default", async () => {
    const y = await hazir(true);
    await y.oturum.komut("ekipFoto", { komutId: "f1", kisaAd: "AY", foto: FOTO });
    localStorage.setItem("kcd2:tercihler", BURO);
    ac(y);
    expect(await screen.findByText(/Selim Kaya · SK/)).toBeTruthy();
    expect(document.querySelectorAll(".ayar-sat .avt").length).toBe(2);
    fireEvent.click(await screen.findByRole("button", { name: "Fotoğrafı varsayılana döndür" }));
    await waitFor(() => expect(ekipHucre(y, "AY")).toBe(""));
  });
  it("an ordinary person has no such button", async () => {
    const t = await hazir(false);
    await t.oturum.komut("ekipFoto", { komutId: "f1", kisaAd: "AY", foto: FOTO });
    localStorage.setItem("kcd2:tercihler", BURO);
    ac(t);
    expect(await screen.findByText(/Selim Kaya · SK/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Fotoğrafı varsayılana döndür" })).toBeNull();
  });
});
