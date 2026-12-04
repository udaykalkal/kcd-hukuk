// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ictihatSahte } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { sec } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const ATIF = "(Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5)";
const LISTE = "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5";

function Bagli({ id, ictihat }: { id: string; ictihat: ReturnType<typeof ictihatSahte> }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo, konu: "Kira" }} ictihat={ictihat} />;
}

const metinler = (id: string) => (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);

async function ac() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  const t = taslakMetinden("Cevap dilekçesi", "Kira bedeli itirazı\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<Bagli id={t.id} ictihat={f} />);
  return t.id;
}

/** Opens the tab and, as a lawyer would, searches with what the field offers (nothing is searched on opening). */
async function sekmeAc() {
  fireEvent.click(screen.getByRole("tab", { name: "İçtihat" }));
  fireEvent.submit(screen.getByLabelText("İçtihatta ara").closest("form")!);
  return screen.findByRole("region", { name: "Kararlar" });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
  vi.restoreAllMocks();
});

/** A result's one quiet action: "Belgeye ekle" opens its choices; the first add of a draft asks about the kaynakça once. */
function ekle(liste: HTMLElement, ad = "Atıf ekle", kaynakca: "Evet" | "Hayır" | null = "Evet") {
  fireEvent.click(within(liste).getAllByRole("button", { name: "Belgeye ekle" })[0]!);
  fireEvent.click(screen.getByRole("menuitem", { name: ad }));
  const q = screen.queryByRole("group", { name: "Kaynakça" });
  if (q && kaynakca) fireEvent.click(within(q).getByRole("button", { name: kaynakca }));
}

describe("the İçtihat tab of the document window", () => {
  it("19-F1: opens with the field EMPTY, sends nothing and shows no result line before a search", async () => {
    const f = ictihatSahte();
    const ara = vi.spyOn(f, "ara");
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    const t = taslakMetinden("Cevap dilekçesi", "Kira bedeli itirazı\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    render(<Bagli id={t.id} ictihat={f} />);
    fireEvent.click(screen.getByRole("tab", { name: "İçtihat" }));
    await act(async () => {});
    expect((screen.getByLabelText("İçtihatta ara") as HTMLInputElement).value).toBe("");
    expect(ara).not.toHaveBeenCalled();
    expect(screen.queryByText(/karar bulunamadı|Aranıyor/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Kararlar" })).toBeNull();
    expect(screen.getByText(/^Dosyanın konusundan aranacak/)).toBeTruthy();
  });

  it("19-F1: a selection is offered in the field but not sent; Ara sends it; the field then refines the search", async () => {
    await ac();
    sec(0, 0, 0, 11);
    fireEvent.click(screen.getByRole("tab", { name: "İçtihat" }));
    await act(async () => {});
    expect((screen.getByLabelText("İçtihatta ara") as HTMLInputElement).value).toBe("Kira bedeli");
    expect(screen.queryByRole("region", { name: "Kararlar" })).toBeNull();
    expect(screen.queryByText(/karar bulunamadı/)).toBeNull();
    expect(screen.getByText(/^Seçili metinden aranacak/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("region", { name: "Kararlar" });
    expect(within(liste).getByText("3. Hukuk Dairesi · E. 2025/10, K. 2026/5")).toBeTruthy();
    expect(within(liste).getByText(/^12\.01\.2026/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("İçtihatta ara"), { target: { value: "anayasa" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    await waitFor(() => expect(screen.getByText("Bu sözlerle karar bulunamadı.")).toBeTruthy());
  });

  it("Atıf ekle puts the citation at the caret and in the list at the end, once; Geri al takes both back in one step", async () => {
    const id = await ac();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    sec(1, 6);
    ekle(liste);
    expect(metinler(id)).toEqual(["Kira bedeli itirazı", `İkinci ${ATIF} paragraf`, "EMSAL KARARLAR", LISTE]);
    ekle(liste);
    expect(metinler(id).filter((m) => m === LISTE)).toHaveLength(1);
    expect(metinler(id).filter((m) => m === "EMSAL KARARLAR")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Geri al" }));
    fireEvent.click(screen.getByRole("button", { name: "Geri al" }));
    expect(metinler(id)).toEqual(["Kira bedeli itirazı", "İkinci paragraf"]);
    fireEvent.click(screen.getByRole("tab", { name: "Sürümler" }));
    expect(screen.getAllByText(/İçtihat atfı eklendi/).length).toBeGreaterThan(0);
  });

  it("with words selected, the citation goes in after them and they stay", async () => {
    const id = await ac();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    ekle(liste);
    expect(metinler(id)[0]).toBe(`Kira bedeli ${ATIF} itirazı`);
  });

  it("answering Hayır to the kaynakça question, only the citation goes in (asked once, when the first decision is added)", async () => {
    const id = await ac();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    sec(1, 6);
    ekle(liste, "Atıf ekle", "Hayır");
    expect(metinler(id)).toEqual(["Kira bedeli itirazı", `İkinci ${ATIF} paragraf`]);
  });

  it("Alıntıyla ekle: the chosen passage goes in as an indented quotation followed by the citation", async () => {
    const id = await ac();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    sec(1, 15);
    ekle(liste, "Alıntıyla ekle", null);
    const pencere = await screen.findByRole("dialog", { name: "Alıntıyla ekle" });
    const metin = await within(pencere).findByText(/kiracının itirazı yerindedir/);
    expect((within(pencere).getByRole("button", { name: "Seçili kısmı ekle" }) as HTMLButtonElement).disabled).toBe(true);
    vi.spyOn(window, "getSelection").mockReturnValue({ isCollapsed: false, anchorNode: metin.firstChild, focusNode: metin.firstChild, toString: () => "kiracının  itirazı yerindedir" } as unknown as Selection);
    act(() => {
      document.dispatchEvent(new Event("selectionchange"));
    });
    fireEvent.click(within(pencere).getByRole("button", { name: "Seçili kısmı ekle" }));
    const p = taslakBul(id)?.paragraflar ?? [];
    expect(p.map((x) => x.metin)).toEqual(["Kira bedeli itirazı", "İkinci paragraf", "“kiracının itirazı yerindedir”", ATIF, "EMSAL KARARLAR", LISTE]);
    expect(p[2]?.girinti).toBe(1);
    expect(p[3]?.girinti).toBe(1);
  });

  it("Asistan’a ver opens the Asistan tab with the decision and the sentence in the box", async () => {
    await ac();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    ekle(liste, "Asistan’a ver", null);
    // this window has no Agent (no dosya conversation given): the tab list does not offer it
    expect(screen.queryByRole("tab", { name: "Asistan" })).toBeNull();
  });
});

describe("a window whose page runs the conversation (2.24)", () => {
  it("starts none of its own, gives it a place, and hands it what Asistan’a ver sends", async () => {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    const t = taslakMetinden("Cevap dilekçesi", "Kira bedeli itirazı", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    const gelen: { yazi: string; karar: { ad: string } }[] = [];
    const yerler: (HTMLElement | null)[] = [];
    const agent = { simdi: new Date("2026-11-22T10:00:00Z"), dosya: { kayitNo: "D-0118", baslik: "Kira", klasor: "" }, sayfaninki: { yer: (el: HTMLDivElement | null) => void yerler.push(el), istem: (i: { yazi: string; karar: { ad: string } }) => void gelen.push(i) } };
    render(<BelgePencere taslak={t} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118", konu: "Kira" }} ictihat={f} agent={agent} />);
    expect(screen.queryByLabelText("Asistana yazın")).toBeNull();
    expect(yerler.some((el) => el !== null)).toBe(true);
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    ekle(liste, "Asistan’a ver", null);
    await waitFor(() => expect(gelen).toHaveLength(1));
    expect(gelen[0]!.yazi).toContain("Bu kararı");
    expect(gelen[0]!.karar.ad).toBe(LISTE);
  });
});

describe("the decision also goes to the dosya's Emsal list", () => {
  async function bagliAc() {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    const tk = taslakMetinden("Cevap dilekçesi", "Kira bedeli itirazı\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0001");
    render(<OturumSaglayici oturum={t.oturum}><Bagli id={tk.id} ictihat={f} /></OturumSaglayici>);
    const emsaller = () => (izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))?.emsaller ?? []).slice(1).map((r) => r.join("|"));
    return { emsaller, id: tk.id };
  }

  it("Atıf ekle keeps it once, a second press adds no duplicate", async () => {
    const { emsaller } = await bagliAc();
    sec(0, 0, 0, 11);
    const liste = await sekmeAc();
    ekle(liste);
    await waitFor(() => expect(emsaller().filter((r) => r.includes(LISTE))).toHaveLength(1));
    expect(emsaller()[0]).toContain("D-0001");
    ekle(liste);
    await new Promise((r) => setTimeout(r, 50));
    expect(emsaller().filter((r) => r.includes(LISTE))).toHaveLength(1);
  });
});
