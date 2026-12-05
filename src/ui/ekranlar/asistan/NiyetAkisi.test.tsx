// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle, taslaklarOku, taslakYaz } from "../belge/taslakDurum";

/** 2.32: what the assistant does with a sentence, seen on the screen. Made-up office, made-up model. */
const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sohbetDeposu.temizle();
  taslaklariTemizle();
  location.hash = "";
});
afterEach(cleanup);

const ILK = ["ANKARA 1. ASLİYE HUKUK MAHKEMESİNE", "Müvekkilimizin alacağı ödenmemiştir.", "Davanın kabulünü isteriz."];
const KAGIT = ILK.join("\n\n");

async function kur(yanitlar: readonly string[], hash = "#asistan") {
  const istekler: string[] = [];
  let n = 0;
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (...a: unknown[]) => { istekler.push(JSON.stringify(a)); const text = yanitlar[Math.min(n, yanitlar.length - 1)] as string; n += 1; return { text, model: "sahte" }; } } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = hash;
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
  return { t, istekler } satisfies { t: SahteOturum; istekler: string[] };
}

const bekle = () => act(async () => { await new Promise((r) => setTimeout(r, 12)); });
const yaz = (soz: string) => fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: soz } });
async function gonder(soz?: string) {
  if (soz !== undefined) yaz(soz);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  await bekle();
  await bekle();
}
const bas = async (b: HTMLElement) => { await act(async () => { fireEvent.click(b); }); await bekle(); };

/** A paper made from an answer, open beside the conversation. */
async function kagitAc() {
  yaz("/dilekçe");
  fireEvent.keyDown(screen.getByLabelText("Asistana yazın"), { key: "Enter" });
  fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" }));
  await gonder("Bir belge yaz.");
  await bas(screen.getByRole("button", { name: "Belge olarak aç" }));
}
const bolme = () => screen.getByRole("complementary", { name: "Belge penceresi" });
const sohbette = (ad: string) => screen.queryAllByRole("button", { name: ad }).filter((b) => !bolme().contains(b));
const metin = () => taslaklarOku()[0]!.paragraflar.map((p) => p.metin);

describe("a change asked of the open paper with nothing selected", () => {
  it("is asked of the whole paper, shows what changes, and touches only the changed paragraph", async () => {
    const yeni = [ILK[0], ILK[1], "Davanın kabulünü, alacağın yasal faiziyle ödenmesini isteriz."].join("\n\n");
    const { istekler } = await kur([KAGIT, yeni]);
    await kagitAc();
    const t = taslaklarOku()[0]!;
    await act(async () => { taslakYaz({ ...t, paragraflar: t.paragraflar.map((p, i) => (i === 0 ? { ...p, hiza: "orta" as const } : p)) }); });
    await gonder("faiz talebi ekle");
    expect(istekler).toHaveLength(2);
    expect(istekler[1]).toContain("DÜZENLENECEK SEÇİM");
    expect(istekler[1]).toContain("belgenin tamamıdır");
    // nothing changes until the lawyer presses
    expect(metin().join("\n")).not.toContain("yasal faiziyle");
    expect(sohbette("Belgeyi bununla değiştir")).toHaveLength(0);
    await bas(sohbette("Taslağa uygula")[0]!);
    await waitFor(() => expect(metin().join("\n")).toContain("yasal faiziyle"));
    expect(metin().filter((p) => p.trim())).toEqual([ILK[0], ILK[1], "Davanın kabulünü, alacağın yasal faiziyle ödenmesini isteriz."]);
    expect(taslaklarOku()[0]!.paragraflar[0]).toMatchObject({ hiza: "orta" });
    await bas(sohbette("Geri al")[0]!);
    await waitFor(() => expect(metin().join("\n")).not.toContain("yasal faiziyle"));
  });

  it("an answer that is only a piece of the paper never replaces the paper", async () => {
    await kur([KAGIT, "Yasal faiz de istenir."]);
    await kagitAc();
    await gonder("faiz talebi ekle");
    expect(sohbette("Taslağa uygula")).toHaveLength(0);
    expect(sohbette("Belgeyi bununla değiştir")).toHaveLength(0);
    expect(screen.getByText(/Yanıt belgenin tamamı değil/)).toBeTruthy();
    expect(metin().filter((p) => p.trim())).toEqual(ILK);
  });
});

describe("a record asked in a sentence", () => {
  it("opens that form filled in, sends nothing to the model and writes nothing; a second send asks the model", async () => {
    const { istekler } = await kur(["Peki."]);
    await gonder("yarına görev ekle: müvekkili ara");
    const pencere = screen.getByRole("dialog");
    expect(within(pencere).getByDisplayValue("müvekkili ara")).toBeTruthy();
    expect(istekler).toHaveLength(0);
    await bas(within(pencere).getByRole("button", { name: "Pencereyi kapat" }));
    expect((screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement).value).toBe("yarına görev ekle: müvekkili ara");
    expect(screen.getByText(/formu açıldı/)).toBeTruthy();
    await gonder();
    expect(istekler).toHaveLength(1);
  });
});

describe("“no, I only asked”", () => {
  it("takes the job back, and the next send is a question", async () => {
    const { istekler } = await kur(["Peki."]);
    await gonder("cevap dilekçesi yaz");
    expect(istekler).toHaveLength(0);
    await act(async () => { fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" }); });
    yaz("hayır, sadece soruyorum: cevap süresi kaç gün?");
    await bekle();
    await gonder();
    expect(istekler).toHaveLength(1);
    expect(istekler[0]).toContain("Soruyu yanıtla");
  });
});

describe("on a file's own page", () => {
  it("a paper that is only kept ready out of sight does not stop a new one from being asked", async () => {
    await kur([KAGIT], "#dosyalar?k=D-0001");
    await kagitAc();
    await bas(screen.getByRole("button", { name: /Dosyaya dön/ }));
    await gonder("tahliye taahhütnamesi hazırla");
    expect(screen.getByRole("menuitem", { name: "Şablonsuz" })).toBeTruthy();
  });
});
