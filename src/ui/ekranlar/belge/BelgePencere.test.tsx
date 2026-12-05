// @vitest-environment jsdom
import { SablonSatiri } from "./BelgeParagraf";
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KagitDosya, Taslak } from "../../../alan/belge/sorgular";
import { tamam } from "../../../cekirdek/yanit";
import { belgeAgaciSahte } from "../../../oturum/sahteBelgeAgaci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import type { Oturum } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { secimBolumu, soruBolumu } from "./istemTest";
import { bloklar, girdiOlayi, odakla, sec, yaz } from "./kagitTest";
import { taslakAc, taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

type Secenek = NonNullable<Parameters<typeof sahteOturum>[0]>;
type Model = NonNullable<Secenek["model"]>;
type Drive = NonNullable<Awaited<ReturnType<Oturum["drive"]>>>;

const TASLAK: Taslak = {
  id: "b1",
  dosyaNo: "D-0118",
  ad: "Taslak",
  sablon: "Şablonsuz",
  talimat: "",
  paragraflar: [{ id: "a1", rol: "govde", metin: "Metin" }],
  surumler: [{ no: 1, kim: "oturum", ne: "İlk taslak", zaman: "2026-11-22" }],
};

const KAGIT: KagitDosya = { tur: "dava", kayitNo: "D-0118", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };

function Bagli({ id, mode = "page" }: { id: string; mode?: "page" | "dock" }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode={mode} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo }} />;
}

/** A two-paragraph draft of the dosya, shown from the store. */
function ac(mode: "page" | "dock" = "page", oturum?: ReturnType<typeof sahteOturum>["oturum"], dosyaNo = "D-0118") {
  const t = taslakMetinden("Cevap dilekçesi", "Birinci paragraf\n\nİkinci paragraf\n\nÜçüncü paragraf", "2026-11-22T10:00:00Z", "oturum", dosyaNo);
  const g = <Bagli id={t.id} mode={mode} />;
  render(oturum ? <OturumSaglayici oturum={oturum}>{g}</OturumSaglayici> : g);
  return t.id;
}

const metinler = (id: string) => (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);
const govde = () => document.body.textContent ?? "";

/** Types in the paragraph that shows this text: its text becomes `yeni`, as when the browser typed it. */
function duzenle(metin: string, yeni: string) {
  yaz(odakla(metin), yeni);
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

describe("belge penceresi başlık ve durum", () => {
  it("shows one status chip, no old sentence, a real Yazdır, and a Drive button that needs a connection", () => {
    render(<BelgePencere taslak={TASLAK} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} />);
    expect(govde()).toContain("Taslak · kaydedilmedi");
    for (const eski of ["Yazma kapalı", "Kaydedilmedi", "yalnız bellekte", "revizyon kontrolü", "Model çağrılmadı", "Karar arşivi", "Dosya yüklenmedi"]) expect(govde()).not.toContain(eski);
    expect(screen.queryByLabelText("Klasör")).toBeNull();
    expect(screen.queryByRole("tab", { name: "İçtihat" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Kaynaklar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Şablon ekle" })).toBeNull();
    expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    expect(screen.getByRole("menuitem", { name: "Yazdır" }).hasAttribute("disabled")).toBe(false);
    expect(govde().includes("Kaydedildi.")).toBe(false);
  });

  it("the dosya no is a link, except inside its own dosya", () => {
    const { rerender } = render(<BelgePencere taslak={TASLAK} mode="page" simdi="2026-11-22" kim="oturum" />);
    // point 9: the page's way back carries the code once; no second chip
    expect(screen.getAllByRole("link", { name: /D-0118/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /D-0118/ }).getAttribute("href")).toBe("#dosyalar?k=D-0118");
    rerender(<BelgePencere taslak={TASLAK} mode="dock" simdi="2026-11-22" kim="oturum" dosyadayiz />);
    expect(screen.queryByRole("link", { name: "D-0118" })).toBeNull();
    expect(screen.getByText("D-0118")).toBeTruthy();
  });

  it("renames in place: Enter saves, Escape cancels, an empty name changes nothing", () => {
    const id = ac();
    // 19-F1 (point 9): the page's title is the shell's; the name changes from the ⋯ menu
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Adı değiştir" }));
    const kutu = screen.getByLabelText("Belge adı");
    fireEvent.change(kutu, { target: { value: "Kira cevabı" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");
    const ac2 = () => { fireEvent.click(screen.getByRole("button", { name: "⋯" })); fireEvent.click(screen.getByRole("menuitem", { name: "Adı değiştir" })); };
    ac2();
    fireEvent.change(screen.getByLabelText("Belge adı"), { target: { value: "Vazgeçilen" } });
    fireEvent.keyDown(screen.getByLabelText("Belge adı"), { key: "Escape" });
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");

    ac2();
    fireEvent.change(screen.getByLabelText("Belge adı"), { target: { value: "   " } });
    fireEvent.blur(screen.getByLabelText("Belge adı"));
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");
  });
});

describe("kâğıdı düzenlemek", () => {
  it("typing writes the paragraph to the store at once, adds no version and shows the local-change chip; the page is not drawn again", () => {
    const id = ac();
    const once = taslakBul(id)?.surumler.length;
    const blok = bloklar()[1];
    duzenle("İkinci paragraf", "İkinci, değişti");
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci, değişti", "Üçüncü paragraf"]);
    expect(taslakBul(id)?.surumler.length).toBe(once);
    expect(govde()).toMatch(/Taslak · kaydedilmedi \d{2}[:.]\d{2}/);
    // the same element is still there: the caret of a real browser would not have moved
    expect(bloklar()[1]).toBe(blok);
  });

  it("the paper is one editable page; a draft without the new fields renders and is saved unchanged", () => {
    const eski = TASLAK.paragraflar;
    const { container } = render(<BelgePencere taslak={TASLAK} mode="page" simdi="2026-11-22" kim="oturum" />);
    expect(container.querySelectorAll("[contenteditable='true']")).toHaveLength(1);
    expect(screen.getByLabelText("Belge metni").getAttribute("contenteditable")).toBe("true");
    expect(bloklar().map((b) => b.textContent)).toEqual(["Metin"]);
    expect(TASLAK.paragraflar).toBe(eski);
    expect(TASLAK.paragraflar).toEqual([{ id: "a1", rol: "govde", metin: "Metin" }]);
    // reading the page back (an input without a change) writes nothing
    const yazildi = vi.fn();
    const dinle = taslaklariDinle(yazildi);
    fireEvent.input(screen.getByLabelText("Belge metni"));
    dinle();
    expect(yazildi).not.toHaveBeenCalled();
  });

  it("emptying a paragraph leaves it empty; a paragraph is removed from its handle, never the last one", () => {
    const id = ac();
    duzenle("İkinci paragraf", "");
    expect(metinler(id)).toEqual(["Birinci paragraf", "", "Üçüncü paragraf"]);
    sec(1, 0);
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı sil" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "Üçüncü paragraf"]);
    sec(0, 0);
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı sil" }));
    sec(0, 0);
    expect(screen.getByRole("button", { name: "Paragrafı sil" }).hasAttribute("disabled")).toBe(true);
    expect(metinler(id)).toEqual(["Üçüncü paragraf"]);
  });

  it("the handle of the paragraph that holds the caret moves it; the Stil list changes its role", () => {
    const id = ac();
    odakla("İkinci paragraf");
    const stil = screen.getByRole("combobox", { name: "Stil" });
    expect(within(stil).getAllByRole("option").map((o) => o.textContent)).toEqual(["Başlık", "Bölüm başlığı", "Gövde", "Madde", "Ek", "İmza"]);
    fireEvent.change(stil, { target: { value: "imza" } });
    expect(taslakBul(id)?.paragraflar[1]).toMatchObject({ rol: "imza", rolSecildi: true });
    expect(bloklar()[1]?.getAttribute("data-rol")).toBe("imza");
    expect(bloklar()[1]?.className).toContain("r");

    fireEvent.click(screen.getByRole("button", { name: "Yukarı taşı" }));
    expect(metinler(id)).toEqual(["İkinci paragraf", "Birinci paragraf", "Üçüncü paragraf"]);
    expect((document.getSelection()?.anchorNode?.parentElement as HTMLElement).closest("p")).toBe(bloklar()[0]);
    fireEvent.click(screen.getByRole("button", { name: "Aşağı taşı" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci paragraf", "Üçüncü paragraf"]);
  });

  it("Enter splits the paragraph at the caret and the caret goes to the new one", () => {
    const id = ac();
    odakla("İkinci paragraf", 6);
    expect(girdiOlayi("insertParagraph")).toBe(false);
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci", " paragraf", "Üçüncü paragraf"]);
    expect(taslakBul(id)?.paragraflar[2]?.rol).toBe("govde");
    expect(bloklar().map((b) => b.textContent)).toEqual(metinler(id));
    const s = document.getSelection();
    expect((s?.anchorNode?.parentElement as HTMLElement).closest("p")).toBe(bloklar()[2]);
    expect(s?.anchorOffset).toBe(0);
  });

  it("Backspace at the start of a paragraph joins it to the one above; in the middle of a word the browser deletes", () => {
    const id = ac();
    odakla("İkinci paragraf", 0);
    expect(girdiOlayi("deleteContentBackward")).toBe(false);
    expect(metinler(id)).toEqual(["Birinci paragrafİkinci paragraf", "Üçüncü paragraf"]);
    odakla("Üçüncü", 3);
    expect(girdiOlayi("deleteContentBackward")).toBe(true);
    expect(metinler(id)).toHaveLength(2);
  });

  it("a selection across paragraphs is deleted as one range and typing over it replaces it", () => {
    const id = ac();
    sec(0, 8, 2, 6);
    expect(girdiOlayi("deleteContentBackward")).toBe(false);
    expect(metinler(id)).toEqual(["Birinci  paragraf"]);
    sec(0, 0, 0, 7);
    expect(girdiOlayi("insertText", "Yedinci")).toBe(false);
    expect(metinler(id)[0]).toBe("Yedinci  paragraf");
  });
});

describe("biçim araçları", () => {
  const dugme = (ad: string) => screen.getByRole("button", { name: ad });

  it("every tool has a name and a title; a sunuldu paper has no toolbar and cannot be edited", () => {
    ac();
    for (const b of within(screen.getByRole("toolbar", { name: "Biçim araçları" })).getAllByRole("button")) {
      expect(b.getAttribute("aria-label")).toBeTruthy();
      expect(b.getAttribute("title")).toBeTruthy();
    }
    expect(screen.getByRole("combobox", { name: "Stil" }).getAttribute("title")).toBeTruthy();
    cleanup();
    const sunuldu: Taslak = { ...TASLAK, gonderim: { kanal: "UYAP", tarih: "2026-11-21" } };
    render(<BelgePencere taslak={sunuldu} mode="page" simdi="2026-11-22" kim="oturum" />);
    expect(screen.queryByRole("toolbar", { name: "Biçim araçları" })).toBeNull();
    expect(screen.getByLabelText("Belge metni").getAttribute("contenteditable")).toBe("false");
    expect(girdiOlayi("insertText", "x")).toBe(false);
  });

  it("K bolds the selected words: the store holds the runs, the text is unchanged, the button shows pressed; a second press removes it", () => {
    const id = ac();
    sec(0, 0, 0, 7);
    fireEvent.click(dugme("Kalın"));
    expect(taslakBul(id)?.paragraflar[0]).toMatchObject({ metin: "Birinci paragraf", parcalar: [{ metin: "Birinci", k: true }, { metin: " paragraf" }] });
    expect(bloklar()[0]?.innerHTML).toContain("<b>Birinci</b> paragraf");
    sec(0, 0, 0, 7);
    expect(dugme("Kalın").getAttribute("aria-pressed")).toBe("true");
    expect(dugme("İtalik").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(dugme("Kalın"));
    expect(taslakBul(id)?.paragraflar[0]?.parcalar).toBeUndefined();
  });

  it("the shortcuts bold, italicise and underline, and undo and redo", () => {
    const id = ac();
    sec(1, 0, 1, 6);
    fireEvent.keyDown(kagitEl(), { key: "b", ctrlKey: true });
    fireEvent.keyDown(kagitEl(), { key: "i", metaKey: true });
    fireEvent.keyDown(kagitEl(), { key: "u", ctrlKey: true });
    expect(taslakBul(id)?.paragraflar[1]?.parcalar).toEqual([{ metin: "İkinci", k: true, i: true, a: true }, { metin: " paragraf" }]);
    fireEvent.keyDown(kagitEl(), { key: "z", ctrlKey: true });
    expect(taslakBul(id)?.paragraflar[1]?.parcalar?.[0]).toEqual({ metin: "İkinci", k: true, i: true });
    fireEvent.keyDown(kagitEl(), { key: "z", ctrlKey: true, shiftKey: true });
    expect(taslakBul(id)?.paragraflar[1]?.parcalar?.[0]).toEqual({ metin: "İkinci", k: true, i: true, a: true });
  });

  it("Geri al and Yinele walk back through typing (grouped) and formatting", () => {
    const id = ac();
    expect(dugme("Geri al").hasAttribute("disabled")).toBe(true);
    duzenle("Birinci paragraf", "Birinci paragrafa");
    duzenle("Birinci paragrafa", "Birinci paragrafak");
    expect(metinler(id)[0]).toBe("Birinci paragrafak");
    sec(2, 0, 2, 6);
    fireEvent.click(dugme("Ortala"));
    expect(taslakBul(id)?.paragraflar[2]?.hiza).toBe("orta");
    fireEvent.click(dugme("Geri al"));
    expect(taslakBul(id)?.paragraflar[2]?.hiza).toBeUndefined();
    // the two typed letters were one step
    fireEvent.click(dugme("Geri al"));
    expect(metinler(id)[0]).toBe("Birinci paragraf");
    expect(dugme("Geri al").hasAttribute("disabled")).toBe(true);
    fireEvent.click(dugme("Yinele"));
    expect(metinler(id)[0]).toBe("Birinci paragrafak");
  });

  it("the paper shows the alignment the saved file will hold: a Gövde paragraph is justified on screen and the toolbar says so", () => {
    ac();
    sec(0, 1, 0, 1);
    // three short lines: the file reads the last three as a signature block and right-aligns them, so the paper does too
    expect(bloklar()[0]?.getAttribute("data-hiza")).toBeNull();
    expect(bloklar()[0]?.getAttribute("data-rolhiza")).toBe("sag");
    expect(dugme("Sağa hizala").getAttribute("aria-pressed")).toBe("true");
    // the lawyer makes it a Gövde: the file justifies it, so the paper and the toolbar do
    fireEvent.change(screen.getByRole("combobox", { name: "Stil" }), { target: { value: "govde" } });
    expect(bloklar()[0]?.getAttribute("data-rolhiza")).toBe("iki");
    expect(bloklar()[0]?.getAttribute("data-hiza")).toBeNull();
    expect(dugme("İki yana yasla").getAttribute("aria-pressed")).toBe("true");
    expect(dugme("Sola hizala").getAttribute("aria-pressed")).toBe("false");
    // a paragraph's own alignment wins on screen and in the file alike
    fireEvent.click(dugme("Ortala"));
    expect(dugme("Ortala").getAttribute("aria-pressed")).toBe("true");
    expect(dugme("İki yana yasla").getAttribute("aria-pressed")).toBe("false");
  });

  it("alignment, style, lists and indent change the paragraphs of the selection and draw the page", () => {
    const id = ac();
    sec(0, 1, 1, 2);
    fireEvent.click(dugme("Sağa hizala"));
    expect(taslakBul(id)?.paragraflar.map((p) => p.hiza)).toEqual(["sag", "sag", undefined]);
    expect(bloklar()[0]?.getAttribute("data-hiza")).toBe("sag");
    expect(dugme("Sağa hizala").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(dugme("Numaralı liste"));
    expect(taslakBul(id)?.paragraflar.map((p) => p.liste)).toEqual(["numara", "numara", undefined]);
    expect(bloklar()[1]?.getAttribute("data-no")).toBe("2.");
    fireEvent.click(dugme("Girintiyi artır"));
    expect(taslakBul(id)?.paragraflar.map((p) => p.girinti)).toEqual([1, 1, undefined]);
    fireEvent.click(dugme("Madde işaretli liste"));
    expect(taslakBul(id)?.paragraflar[0]?.liste).toBe("madde");
    fireEvent.click(dugme("Biçimi temizle"));
    expect(taslakBul(id)?.paragraflar.slice(0, 2).every((p) => p.hiza === undefined && p.liste === undefined && p.girinti === undefined)).toBe(true);
  });

  it("Enter in a list starts the same kind of list item; Enter on an empty item leaves the list", () => {
    const id = ac();
    sec(2, 0);
    fireEvent.click(dugme("Madde işaretli liste"));
    odakla("Üçüncü paragraf");
    girdiOlayi("insertParagraph");
    expect(taslakBul(id)?.paragraflar[3]).toMatchObject({ metin: "", liste: "madde" });
    girdiOlayi("insertParagraph");
    expect(taslakBul(id)?.paragraflar).toHaveLength(4);
    expect(taslakBul(id)?.paragraflar[3]?.liste).toBeUndefined();
  });

  it("pasted Word HTML keeps bold and a list and drops the font tag and the script; plain text splits on line breaks", () => {
    const id = ac();
    sec(2, 15);
    const html = '<p style="font-family:Calibri">Eklenen <b>kalın</b> <font face="Arial" color="red">yazı</font><script>alert(1)</script></p><ul><li>bir</li><li>iki</li></ul>';
    fireEvent.paste(kagitEl(), { clipboardData: { getData: (t: string) => (t === "text/html" ? html : "düz") } });
    const p = taslakBul(id)?.paragraflar ?? [];
    expect(p.map((x) => x.metin)).toEqual(["Birinci paragraf", "İkinci paragraf", "Üçüncü paragrafEklenen kalın yazı", "bir", "iki"]);
    expect(p[2]?.parcalar).toEqual([{ metin: "Üçüncü paragrafEklenen " }, { metin: "kalın", k: true }, { metin: " yazı" }]);
    expect(p[3]).toMatchObject({ liste: "madde" });
    expect(JSON.stringify(p)).not.toMatch(/alert|font|Calibri|script/);
    expect(kagitEl().innerHTML).not.toMatch(/<script|<font|style=/);

    fireEvent.paste(kagitEl(), { clipboardData: { getData: (t: string) => (t === "text/html" ? "" : "ilk satır\nikinci satır") } });
    expect(taslakBul(id)?.paragraflar.map((x) => x.metin).slice(-2)).toEqual(["ikiilk satır", "ikinci satır"]);
  });

  it("copy puts the marked text on the clipboard as HTML and as plain text", () => {
    ac();
    sec(0, 0, 0, 7);
    fireEvent.click(dugme("Kalın"));
    sec(0, 0, 1, 5);
    const veri: Record<string, string> = {};
    fireEvent.copy(kagitEl(), { clipboardData: { setData: (t: string, v: string) => { veri[t] = v; } } });
    expect(veri["text/plain"]).toBe("Birinci paragraf\nİkinc");
    expect(veri["text/html"]).toContain("<b>Birinci</b> paragraf");
    expect(veri["text/html"]).not.toContain("data-id");
  });
});

const kagitEl = () => screen.getByLabelText("Belge metni");

describe("the paragraph door is the one bubble (18-B-02)", () => {
  const model = (sample: Model["sample"]): Model => ({ sample });
  /** A session with a model, signed in, so the request passes the gate. */
  async function modelli(sample: Model["sample"]) {
    const t = sahteOturum({ model: model(sample) });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    return t.oturum;
  }

  it("is absent without a model, and the old Öner box is gone", () => {
    ac();
    odakla("Birinci paragraf");
    expect(screen.queryByRole("button", { name: "Paragrafı düzelt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Öner" })).toBeNull();
    expect(govde()).not.toContain("Model çağrılmadı");
  });

  it("streams the answer, can be stopped, and Uygula replaces the text", async () => {
    const istemler: string[] = [];
    let parca: (p: string) => void = () => undefined;
    let bitir: (y: { text: string; model: string }) => void = () => undefined;
    const o = await modelli((istem, secenek) => {
      istemler.push(istem);
      parca = secenek.akis ?? parca;
      return new Promise((coz) => {
        bitir = coz;
      });
    });
    const id = ac("page", o);
    odakla("İkinci paragraf");
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı düzelt" }));
    fireEvent.change(screen.getByLabelText("Asistana söyle"), { target: { value: "daha kısa yaz" } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Asistana söyle").closest("form") as HTMLElement);
    });
    await screen.findByText(/Yanıt bekleniyor/);
    await act(async () => {
      parca("Kısa");
    });
    // the half-written text is not shown as the new text (2.12): only the status line and Durdur
    expect(screen.queryByText("Kısa")).toBeNull();
    expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy();
    await act(async () => {
      bitir({ text: "Kısa ve resmî paragraf.", model: "sahte-model" });
    });
    await screen.findByText("Asistan önerisi · sahte-model");
    // 16-U-07: the question is the instruction only; the paragraph with its neighbours travels as the fenced selection
    expect(soruBolumu(istemler[0] ?? "")).toContain('"daha kısa yaz"');
    expect(soruBolumu(istemler[0] ?? "")).not.toContain("İkinci paragraf");
    expect(secimBolumu(istemler[0] ?? "")).toContain("[SEÇİLİ METİN]\nİkinci paragraf");
    expect(secimBolumu(istemler[0] ?? "")).toContain("Üçüncü paragraf");
    // the proposal is shown as old / new and nothing is changed yet
    expect(metinler(id)[1]).toBe("İkinci paragraf");
    fireEvent.click(screen.getByRole("button", { name: "Uygula" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "Kısa ve resmî paragraf.", "Üçüncü paragraf"]);
    expect(taslakBul(id)?.oneri).toBeUndefined();
  });

  it("Durdur ends the request and changes nothing; Vazgeç drops a proposal", async () => {
    const o = await modelli((_i, _s, sinyal) => new Promise((_coz, reddet) => sinyal?.addEventListener("abort", () => reddet(new Error("durduruldu")))));
    const id = ac("page", o);
    odakla("Birinci paragraf");
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı düzelt" }));
    fireEvent.change(screen.getByLabelText("Asistana söyle"), { target: { value: "x" } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Asistana söyle").closest("form") as HTMLElement);
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Durdur" }));
    });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull());
    expect(metinler(id)[0]).toBe("Birinci paragraf");
    expect(taslakBul(id)?.oneri).toBeUndefined();
  });
});

describe("the bubble on a paragraph: şablon denetimi, kısayol ve talimat geçmişi", () => {
  async function oturumlu(yanit: string) {
    const t = sahteOturum({ model: { sample: async () => ({ text: yanit, model: "sahte-model" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    return t.oturum;
  }
  async function agentDuzelt(metin: string, talimat: string) {
    odakla(metin);
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı düzelt" }));
    fireEvent.change(screen.getByLabelText("Asistana söyle"), { target: { value: talimat } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Asistana söyle").closest("form") as HTMLElement);
    });
    await screen.findByText("Asistan önerisi · sahte-model");
    fireEvent.click(screen.getByRole("button", { name: "Uygula" }));
  }
  function sablonlu(o: ReturnType<typeof sahteOturum>["oturum"]) {
    const t = taslakAc(KAGIT, "Dilekçe", "", "2026-11-22T10:00:00Z", "oturum");
    render(<OturumSaglayici oturum={o}><Bagli id={t.id} /></OturumSaglayici>);
    return t.id;
  }

  it("shows Şablona uygun after an edit that only fills an open part", async () => {
    const o = await oturumlu("1. Davalı borcunu ödemedi.");
    const id = sablonlu(o);
    expect(screen.queryByLabelText("Şablon denetimi")).toBeNull();
    await agentDuzelt("1. [DOLDURULACAK: açıklama]", "doldur");
    expect(metinler(id)).toContain("1. Davalı borcunu ödemedi.");
    expect(within(screen.getByLabelText("Şablon denetimi")).getByText("Şablona uygun")).toBeTruthy();
  });

  it("shows how many places left the şablon; Düzelt puts the fixed text back and Geri al takes that back", async () => {
    const o = await oturumlu("1. Davalı borcunu ödemedi.");
    const id = sablonlu(o);
    await agentDuzelt("1. [DOLDURULACAK: açıklama]", "doldur");
    // the lawyer then types over a fixed heading by hand
    duzenle("AÇIKLAMALAR", "Açıklamalar yapılmıştır");
    const satir = screen.getByLabelText("Şablon denetimi");
    expect(within(satir).getByText("Şablondan ayrıldı · 1 yer")).toBeTruthy();
    fireEvent.click(within(satir).getByRole("button", { name: "Düzelt" }));
    expect(metinler(id)).toContain("AÇIKLAMALAR");
    expect(metinler(id)).not.toContain("Açıklamalar yapılmıştır");
    expect(within(screen.getByLabelText("Şablon denetimi")).getByText("Şablona döndürüldü")).toBeTruthy();
    fireEvent.click(within(screen.getByLabelText("Şablon denetimi")).getByRole("button", { name: "Geri al" }));
    expect(metinler(id)).toContain("Açıklamalar yapılmıştır");
    expect(within(screen.getByLabelText("Şablon denetimi")).getByText("Şablondan ayrıldı · 1 yer")).toBeTruthy();
  });

  it("the line says how many places need a hand check and shows the text they had", () => {
    render(<SablonSatiri sapma={0} donuldu notlar={[{ yer: "Paragraf 4", mevcut: "Eski yazılan metin." }]} onDuzelt={() => {}} onGeriAl={() => {}} />);
    const satir = screen.getByLabelText("Şablon denetimi");
    expect(within(satir).getByText("· 1 yer elle kontrol edilmeli")).toBeTruthy();
    expect(within(satir).getByText("Paragraf 4, önceki metin: Eski yazılan metin.")).toBeTruthy();
  });

  it("Düzelt keeps the typed value of an open part (nothing to check by hand when the part is where it was)", async () => {
    const o = await oturumlu("1. Davalı borcunu ödemedi.");
    const id = sablonlu(o);
    await agentDuzelt("1. [DOLDURULACAK: açıklama]", "doldur");
    expect(metinler(id)).toContain("1. Davalı borcunu ödemedi.");
    expect(screen.queryByText(/elle kontrol edilmeli/)).toBeNull();
  });

  it("shows no şablon line for a draft without a şablon", async () => {
    const o = await oturumlu("Kısa.");
    ac("page", o);
    await agentDuzelt("İkinci paragraf", "kısalt");
    expect(screen.queryByLabelText("Şablon denetimi")).toBeNull();
  });

  it("a paper written after a şablon with no marked place takes a proposal, and shows no şablon line", async () => {
    const o = await oturumlu("Davacı bedeli ayrı ayrı bildirmiştir.");
    const id = ac("page", o);
    // as drafts saved before 2.33 hold it: the whole of an unmarked template as a pattern the paper never followed
    act(() => taslakYaz({ ...taslakBul(id)!, kalip: [{ id: "1", rol: "govde", metin: "Sayın ilgili," }, { id: "2", rol: "govde", metin: "Bilgilerinize sunarız." }] }));
    await agentDuzelt("İkinci paragraf", "daha resmi yaz");
    expect(screen.queryByText("Bu öneri şablonun sabit metnini değiştiriyor.")).toBeNull();
    expect(metinler(id)).toContain("Davacı bedeli ayrı ayrı bildirmiştir.");
    expect(screen.queryByLabelText("Şablon denetimi")).toBeNull();
  });

  it("the bubble refuses a proposal that would change the fixed text of the şablon", async () => {
    const o = await oturumlu("Açıklamalar yapılmıştır");
    const id = sablonlu(o);
    odakla("AÇIKLAMALAR");
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı düzelt" }));
    fireEvent.change(screen.getByLabelText("Asistana söyle"), { target: { value: "değiştir" } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Asistana söyle").closest("form") as HTMLElement);
    });
    await screen.findByText("Asistan önerisi · sahte-model");
    fireEvent.click(screen.getByRole("button", { name: "Uygula" }));
    expect(screen.getByText("Bu öneri şablonun sabit metnini değiştiriyor.")).toBeTruthy();
    expect(metinler(id)).toContain("AÇIKLAMALAR");
  });

  it("Ctrl+J opens the bubble on the paragraph under the caret, and the handle tells the shortcut", async () => {
    const o = await oturumlu("x");
    ac("page", o);
    odakla("İkinci paragraf");
    expect(screen.queryByRole("toolbar", { name: "Seçili metin için Asistan" })).toBeNull();
    expect(screen.getByRole("button", { name: "Paragrafı düzelt" }).getAttribute("title")).toContain("Ctrl+J");
    fireEvent.keyDown(kagitEl(), { key: "j", code: "KeyJ", ctrlKey: true });
    expect(screen.getByRole("toolbar", { name: "Seçili metin için Asistan" })).toBeTruthy();
  });

  it("keeps the last instructions per person across a reload, and the bubble offers them again", async () => {
    const o = await oturumlu("Yeni metin.");
    ac("page", o);
    await agentDuzelt("Birinci paragraf", "daha kısa yaz");
    expect(JSON.parse(localStorage.getItem("kcd2:agentTalimat:ayse@example.test") ?? "[]")).toEqual(["daha kısa yaz"]);
    cleanup();
    ac("page", o);
    odakla("İkinci paragraf");
    fireEvent.click(screen.getByRole("button", { name: "Paragrafı düzelt" }));
    expect(within(screen.getByRole("toolbar", { name: "Seçili metin için Asistan" })).getByRole("button", { name: "daha kısa yaz" })).toBeTruthy();
  });
});

describe("yan panel", () => {
  it("Kontrol lists a gap and a foreign-script word; a button opens that paragraph", () => {
    const t = taslakMetinden("Dilekçe", "Başlık\n\nTarih [DOLDURULACAK: olay tarihi] gelmedi.\n\nDavalı 한국어 yazdı.", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    render(<Bagli id={t.id} />);
    fireEvent.click(screen.getByRole("button", { name: "olay tarihi" }));
    expect(document.getSelection()?.anchorNode?.parentElement?.closest("p")).toBe(bloklar()[1]);
    fireEvent.click(screen.getByRole("button", { name: /Türkçe dışı harf: 한국어/ }));
    expect(document.getSelection()?.anchorNode?.parentElement?.closest("p")).toBe(bloklar()[2]);
  });

  it("19-F1 (point 9): every open gap is ONE row (name + input); a kind with three places says '(3 yer)'; no capitals heading, one apply button", () => {
    const t = taslakMetinden("Dilekçe", "Başlık\n\n1. [DOLDURULACAK: cevap]\n\n2. [DOLDURULACAK: cevap]\n\n3. [DOLDURULACAK: cevap]\n\nTarih [DOLDURULACAK: olay tarihi]", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    render(<Bagli id={t.id} />);
    expect(screen.queryByText(/^Boşluk:/)).toBeNull();
    expect(screen.queryByText("Alanlar", { selector: "h3" })).toBeNull();
    expect(screen.getByRole("button", { name: "cevap (3 yer)" })).toBeTruthy();
    expect(document.querySelectorAll('input[id$="-cevap"]')).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Alanları metne uygula" })).toHaveLength(1);
  });

  it("Kontrol says so when there is nothing to check; Sürümler takes a version on request", () => {
    const id = ac();
    expect(screen.getByText("Açık alan veya yazı uyarısı bulunmadı. Hukuki içerik ayrıca incelenmelidir.")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Sürümler" }));
    const once = taslakBul(id)?.surumler.length ?? 0;
    // 19-F1: one quiet action asks for the optional name in place, then saves
    fireEvent.click(screen.getByRole("button", { name: "Sürüm al" }));
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(taslakBul(id)?.surumler.length).toBe(once + 1);
  });

  it("19-UA-03: the tabs are Metin, Kontrol and Belge; in the dock they sit above the paper", () => {
    ac("dock");
    const sekmeler = screen.getAllByRole("tab").map((s) => s.textContent);
    expect(sekmeler).toEqual(["Metin", "Kontrol", "Sürümler"]);
  });
});

describe("işlemler", () => {
  it("İndir lists the three formats; when no office server can make the PDF, it says so and offers Yazdır", async () => {
    ac();
    // 2.21: İndir is a button of the header with the three formats inside
    fireEvent.click(screen.getByRole("button", { name: "İndir" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Word (.docx)", "UYAP (.udf)", "PDF"]);
    const yazdir = vi.spyOn(window,"print").mockImplementation(()=>{});
    fireEvent.click(screen.getByRole("menuitem", { name: "PDF" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(await screen.findByText(/^PDF yapılamadı\./)).toBeTruthy();
    expect(yazdir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    expect(yazdir).toHaveBeenCalledOnce();
    yazdir.mockRestore();
  });

  it("2.26: PDF downloads the file the office server made of the paper as it stands", async () => {
    const istenen: string[][] = [];
    const sunucu = { ...belgeAgaciSahte([], []), pdf: async (s: readonly { parcalar: { metin: string }[] }[]) => (istenen.push(s.map((x) => x.parcalar.map((p) => p.metin).join(""))), tamam(new TextEncoder().encode("%PDF-x"))) };
    const o = sahteOturum({ belgeler: sunucu });
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });
    const inen: string[] = [];
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { inen.push(this.download); });
    ac("page", o.oturum);
    fireEvent.click(screen.getByRole("button", { name: "İndir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "PDF" }));
    await waitFor(() => expect(inen).toEqual(["Cevap dilekçesi.pdf"]));
    expect(istenen).toEqual([["Birinci paragraf", "İkinci paragraf", "Üçüncü paragraf"]]);
    expect(govde()).not.toContain("PDF yapılamadı");
    tikla.mockRestore();
  });

  it("in the dock only Drive’a kaydet and ⋯ show; ⋯ holds İndir, Yazdır and the rest", () => {
    ac("dock");
    expect(screen.queryByRole("button", { name: "İndir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yazdır" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    const adlar = screen.getAllByRole("menuitem").map((m) => m.textContent);
    expect(adlar).toEqual(["İndir", "Yazdır", "Başka dosyaya taşı", "Belge işlemleri", "Sunuldu olarak işaretle", "Tam sayfa", "Taslağı sil"]);
  });

  it("a menu closes on Escape and on an outside click, and the arrow keys move between items", () => {
    ac();
    const dugme = screen.getByRole("button", { name: "⋯" });
    fireEvent.click(dugme);
    const ogeler = screen.getAllByRole("menuitem");
    expect(document.activeElement).toBe(ogeler[0]);
    fireEvent.keyDown(ogeler[0] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(ogeler[1]);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(dugme);
    fireEvent.click(dugme);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Yazdır puts only the paper in the page while printing", () => {
    ac();
    let basilan = "";
    const yaz = vi.fn(() => {
      basilan = document.querySelector(".bw-yazdir-kok")?.textContent ?? "";
    });
    Object.defineProperty(window, "print", { value: yaz, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Yazdır" }));
    expect(yaz).toHaveBeenCalledTimes(1);
    expect(basilan).toBe("Birinci paragrafİkinci paragrafÜçüncü paragraf");
    expect(document.querySelector(".bw-yazdir-kok")).toBeNull();
  });

  it("Taslağı sil asks once, inline, and deletes only on Sil", () => {
    const id = ac();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Taslağı sil" }));
    expect(govde()).toContain("Bu taslak silinecek; öteki bilgisayarlarınızdan da kalkar, büro kayıtlarında arşivli bir kopyası kalır.");
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(taslakBul(id)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Taslağı sil" }));
    fireEvent.click(screen.getByRole("button", { name: "Sil" }));
    expect(taslakBul(id)).toBeUndefined();
  });

  it("Sunuldu olarak işaretle: channel, today's date, a note; the chip then says Sunuldu and nothing was filed", () => {
    const id = ac();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Sunuldu olarak işaretle" }));
    const pencere = screen.getByRole("dialog", { name: "Sunuldu olarak işaretle" });
    expect((within(pencere).getByLabelText("Tarih") as HTMLInputElement).value).toBe("22.11.2026");
    expect(pencere.textContent).toContain("Bu yalnız bir işarettir; program UYAP'a başvuru yapmaz.");
    fireEvent.change(within(pencere).getByLabelText("Evrak no (isteğe bağlı)"), { target: { value: "2026/55" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "İşaretle" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(taslakBul(id)?.gonderim).toMatchObject({ tarih: "2026-11-22", evrakNo: "2026/55" });
    expect(govde()).toMatch(/Sunuldu · .+ · 22\.11\.2026/);
    expect(govde().toLocaleLowerCase("tr").includes("başvuru yapıldı")).toBe(false);
  });

  it("a date in the future is refused in the window", () => {
    ac();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Sunuldu olarak işaretle" }));
    fireEvent.change(screen.getByLabelText("Tarih"), { target: { value: "01.01.2030" } });
    fireEvent.click(screen.getByRole("button", { name: "İşaretle" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("a draft opened with the old template flow shows no fake proposal", () => {
    const t = taslakAc(KAGIT, "Şablonsuz", "Kısa not", "2026-11-22", "oturum");
    render(<Bagli id={t.id} />);
    expect(govde()).not.toContain("Model çağrılmadı");
    expect(screen.queryByRole("button", { name: "Uygula" })).toBeNull();
  });
});

describe("Drive’a kaydet", () => {
  async function bagliOturum(drive: Drive, ek: Parameters<typeof sahteOturum>[0] = {}) {
    const t = sahteOturum(ek);
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("ayarYaz", { komutId: "a1", anahtar: "driveYerleri", deger: JSON.stringify({ dosyasiz: "klasor-1" }) });
    return { ...t.oturum, drive: async () => drive };
  }
  const yukleyen = (yuklenen: string[]): Drive => ({
    yukle: async (g) => (yuklenen.push(g.ad), { ok: true, deger: { id: "f1", ad: g.ad, mime: g.mime, url: "https://drive.example/f1" } }),
    oku: async () => ({ ok: false, kod: "baglanti_yok" }),
    listele: async () => ({ ok: false, kod: "baglanti_yok" }),
    kopyala: async () => ({ ok: false, kod: "baglanti_yok" }),
    copeAt: async () => ({ ok: false, kod: "baglanti_yok" }),
  });

  it("asks the format and the place, saves, adds a version and the chip links to the file", async () => {
    const yuklenen: string[] = [];
    const id = ac("page", await bagliOturum(yukleyen(yuklenen)), "D-0001");
    const once = taslakBul(id)?.surumler.length ?? 0;
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    const pencere = screen.getByRole("dialog", { name: "Drive’a kaydet" });
    expect(pencere.textContent).toContain("D-0001 klasörüne");
    expect(within(pencere).getByRole("button", { name: "Word (.docx)" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(pencere).getByRole("button", { name: "UYAP (.udf)" }));
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    await screen.findByText(/Drive'a kaydedildi: .*\.udf/);
    expect(yuklenen).toHaveLength(1);
    expect(yuklenen[0]).toMatch(/\.udf$/);
    expect(taslakBul(id)?.surumler.length).toBe(once + 1);
    const baglanti = screen.getByRole("link", { name: "Drive'da · v1" });
    expect(baglanti.getAttribute("href")).toBe("https://drive.example/f1");
    // a later change makes the chip say Taslak again
    duzenle("Birinci paragraf", "Değişti");
    expect(screen.queryByRole("link", { name: "Drive'da · v1" })).toBeNull();
    expect(govde()).toMatch(/Taslak · kaydedilmedi \d/);
  });

  it("2.26: saved as PDF, the file in Drive is the one the office server made; with no PDF nothing is uploaded", async () => {
    const yuklenen: { ad: string; mime: string; metin: string }[] = [];
    const d: Drive = { ...yukleyen([]), yukle: async (g) => (yuklenen.push({ ad: g.ad, mime: g.mime, metin: new TextDecoder().decode(g.bayt) }), { ok: true, deger: { id: "f1", ad: g.ad, mime: g.mime, url: "https://drive.example/f1" } }) };
    let yapar = false;
    const sunucu = { ...belgeAgaciSahte([], []), pdf: async () => (yapar ? tamam(new TextEncoder().encode("%PDF-ofis")) : { ok: false as const, kod: "pdf_yapilamadi" as const }) };
    const id = ac("page", await bagliOturum(d, { belgeler: sunucu }), "D-0001");
    const kaydet = async () => {
      await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
      fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
      const pencere = screen.getByRole("dialog", { name: "Drive’a kaydet" });
      fireEvent.click(within(pencere).getByRole("button", { name: "PDF" }));
      await act(async () => {
        fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
      });
    };
    await kaydet();
    expect((await screen.findByText(/^Kaydedilmedi\. PDF yapılamadı\./)).textContent).toContain("Belge bu cihazda duruyor.");
    expect(yuklenen).toEqual([]);
    expect(taslakBul(id)?.drive).toBeUndefined();
    yapar = true;
    await kaydet();
    await screen.findByText(/Drive'a kaydedildi: .*\.pdf/);
    expect(yuklenen).toEqual([{ ad: expect.stringMatching(/\.pdf$/), mime: "application/pdf", metin: "%PDF-ofis" }]);
  });

  it("names the folder for a draft without a dosya", async () => {
    const t = taslakMetinden("Not", "metin", "2026-11-22T10:00:00Z", "oturum");
    const o = await bagliOturum(yukleyen([]));
    render(<OturumSaglayici oturum={o}><Bagli id={t.id} /></OturumSaglayici>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    expect(screen.getByRole("dialog").textContent).toContain("Dosyasız çalışmalar klasörüne");
  });

  it("a refused upload says so and the draft stays", async () => {
    const d = { ...yukleyen([]), yukle: async () => ({ ok: false as const, kod: "baglanti_yok" as const }) };
    const id = ac("page", await bagliOturum(d));
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    });
    const ileti = await screen.findByText(/^Kaydedilmedi\./);
    expect(ileti.textContent).toMatch(/^Kaydedilmedi\. .*Belge bu cihazda duruyor, yeniden deneyin\./);
    expect(taslakBul(id)?.drive).toBeUndefined();
    expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false);
  });
});

describe("Tam sayfa for a paper that is in no file", () => {
  it("opens it under Belgeler, not under Dosyalar with an empty file number", () => {
    const t = taslakMetinden("Dosyasız taslak", "Metin", "2026-12-04T10:00:00Z", "AY");
    render(<OturumSaglayici oturum={sahteOturum({}).oturum}><BelgePencere taslak={t} mode="dock" simdi="2026-12-04" kim="AY" /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    expect(screen.getByRole("menuitem", { name: "Tam sayfa" }).getAttribute("href")).toBe(`#belgeler?b=${encodeURIComponent(t.id)}`);
  });
});
