// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KagitDosya, Taslak } from "../../../alan/belge/sorgular";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import type { Oturum } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { taslakAc, taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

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
  return <BelgePencere taslak={taslak} mode={mode} deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo }} />;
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

function duzenle(metin: string, yeni: string) {
  fireEvent.click(screen.getByText(metin));
  const kutu = screen.getByRole("textbox", { name: /Paragraf \d+ metni/ }) as HTMLTextAreaElement;
  fireEvent.change(kutu, { target: { value: yeni } });
  return kutu;
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
  vi.restoreAllMocks();
});

describe("belge penceresi başlık ve durum", () => {
  it("shows one status chip, no old sentence, a real Yazdır, and a Drive button that needs a connection", () => {
    render(<BelgePencere taslak={TASLAK} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} />);
    expect(govde()).toContain("Taslak · bu cihazda");
    for (const eski of ["Yazma kapalı", "Kaydedilmedi", "yalnız bellekte", "revizyon kontrolü", "Model çağrılmadı", "Karar arşivi", "Dosya yüklenmedi"]) expect(govde()).not.toContain(eski);
    expect(screen.queryByLabelText("Klasör")).toBeNull();
    expect(screen.queryByRole("tab", { name: "İçtihat" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Kaynaklar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Şablon ekle" })).toBeNull();
    expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Yazdır" }).hasAttribute("disabled")).toBe(false);
    expect(govde().includes("Kaydedildi.")).toBe(false);
  });

  it("the dosya no is a link, except inside its own dosya", () => {
    const { rerender } = render(<BelgePencere taslak={TASLAK} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" />);
    expect(screen.getByRole("link", { name: "D-0118" }).getAttribute("href")).toBe("#dosyalar?k=D-0118");
    rerender(<BelgePencere taslak={TASLAK} mode="dock" deneme={false} simdi="2026-11-22" kim="oturum" dosyadayiz />);
    expect(screen.queryByRole("link", { name: "D-0118" })).toBeNull();
    expect(screen.getByText("D-0118")).toBeTruthy();
  });

  it("renames in place: Enter saves, Escape cancels, an empty name changes nothing", () => {
    const id = ac();
    fireEvent.click(screen.getByRole("button", { name: "Cevap dilekçesi" }));
    const kutu = screen.getByLabelText("Belge adı");
    fireEvent.change(kutu, { target: { value: "Kira cevabı" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");
    expect(screen.getByRole("button", { name: "Kira cevabı" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Kira cevabı" }));
    fireEvent.change(screen.getByLabelText("Belge adı"), { target: { value: "Vazgeçilen" } });
    fireEvent.keyDown(screen.getByLabelText("Belge adı"), { key: "Escape" });
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");

    fireEvent.click(screen.getByRole("button", { name: "Kira cevabı" }));
    fireEvent.change(screen.getByLabelText("Belge adı"), { target: { value: "   " } });
    fireEvent.blur(screen.getByLabelText("Belge adı"));
    expect(taslakBul(id)?.ad).toBe("Kira cevabı");
  });
});

describe("kâğıdı düzenlemek", () => {
  it("a click opens the paragraph; blur writes it to the store at once, adds no version and shows the local-change chip", () => {
    const id = ac();
    const once = taslakBul(id)?.surumler.length;
    const kutu = duzenle("İkinci paragraf", "İkinci, değişti");
    fireEvent.blur(kutu);
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci, değişti", "Üçüncü paragraf"]);
    expect(taslakBul(id)?.surumler.length).toBe(once);
    expect(govde()).toMatch(/Taslak · bu cihazda \d{2}[:.]\d{2}/);
    expect(screen.queryByRole("textbox", { name: /metni/ })).toBeNull();
  });

  it("Enter on the paragraph opens it; Ctrl+Enter commits; Escape cancels", () => {
    const id = ac();
    const p = screen.getByText("Birinci paragraf").closest("p") as HTMLElement;
    fireEvent.keyDown(p, { key: "Enter" });
    const kutu = screen.getByRole("textbox", { name: /Paragraf 1 metni/ });
    fireEvent.change(kutu, { target: { value: "Kısa" } });
    fireEvent.keyDown(kutu, { key: "Enter", ctrlKey: true });
    expect(metinler(id)[0]).toBe("Kısa");

    const k2 = duzenle("Üçüncü paragraf", "Vazgeçildi");
    fireEvent.keyDown(k2, { key: "Escape" });
    expect(metinler(id)[2]).toBe("Üçüncü paragraf");
  });

  it("committing empty text removes the paragraph, but never the last one", () => {
    const id = ac();
    fireEvent.blur(duzenle("İkinci paragraf", "  "));
    expect(metinler(id)).toEqual(["Birinci paragraf", "Üçüncü paragraf"]);
    fireEvent.blur(duzenle("Birinci paragraf", ""));
    fireEvent.blur(duzenle("Üçüncü paragraf", ""));
    expect(metinler(id)).toEqual([""]);
  });

  it("the row of the focused paragraph changes its role, moves it and adds one below", () => {
    const id = ac();
    fireEvent.click(screen.getByText("İkinci paragraf"));
    fireEvent.change(screen.getByRole("combobox", { name: "Rol" }), { target: { value: "imza" } });
    expect(taslakBul(id)?.paragraflar[1]?.rol).toBe("imza");
    const roller = within(screen.getByRole("combobox", { name: "Rol" })).getAllByRole("option").map((o) => o.textContent);
    expect(roller).toEqual(["Başlık", "Bölüm", "Paragraf", "İmza"]);

    fireEvent.click(screen.getByRole("button", { name: "↑" }));
    expect(metinler(id)).toEqual(["İkinci paragraf", "Birinci paragraf", "Üçüncü paragraf"]);
    fireEvent.click(screen.getByRole("button", { name: "↓" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci paragraf", "Üçüncü paragraf"]);

    fireEvent.click(screen.getByRole("button", { name: "+ Paragraf" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci paragraf", "", "Üçüncü paragraf"]);
    // the new paragraph is open for typing
    expect(screen.getByRole("textbox", { name: /Paragraf 3 metni/ })).toBeTruthy();
  });
});

describe("Agent’a düzelt", () => {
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
    fireEvent.click(screen.getByText("Birinci paragraf"));
    expect(screen.queryByRole("button", { name: "Agent’a düzelt" })).toBeNull();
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
    fireEvent.click(screen.getByText("İkinci paragraf"));
    fireEvent.click(screen.getByRole("button", { name: "Agent’a düzelt" }));
    fireEvent.change(screen.getByLabelText("Agent’a talimat"), { target: { value: "daha kısa yaz" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Yeniden yaz" }));
    });
    await screen.findByText(/Yanıt bekleniyor/);
    await act(async () => {
      parca("Kısa");
    });
    expect(await screen.findByText("Kısa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy();
    await act(async () => {
      bitir({ text: "Kısa ve resmî paragraf.", model: "sahte-model" });
    });
    await screen.findByText("Agent önerisi · sahte-model");
    expect(istemler[0]).toContain('Aşağıdaki paragrafı şu talimata göre yeniden yaz: "daha kısa yaz".');
    expect(istemler[0]).toContain("Paragraf:\nİkinci paragraf");
    expect(istemler[0]).toContain("Üçüncü paragraf");
    // the proposal is shown as old / new and nothing is changed yet
    expect(metinler(id)[1]).toBe("İkinci paragraf");
    fireEvent.click(screen.getByRole("button", { name: "Uygula" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "Kısa ve resmî paragraf.", "Üçüncü paragraf"]);
    expect(taslakBul(id)?.oneri).toBeUndefined();
  });

  it("Durdur ends the request and changes nothing; Vazgeç drops a proposal", async () => {
    const o = await modelli((_i, _s, sinyal) => new Promise((_coz, reddet) => sinyal?.addEventListener("abort", () => reddet(new Error("durduruldu")))));
    const id = ac("page", o);
    fireEvent.click(screen.getByText("Birinci paragraf"));
    fireEvent.click(screen.getByRole("button", { name: "Agent’a düzelt" }));
    fireEvent.change(screen.getByLabelText("Agent’a talimat"), { target: { value: "x" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Yeniden yaz" }));
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Durdur" }));
    });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull());
    expect(metinler(id)[0]).toBe("Birinci paragraf");
    expect(taslakBul(id)?.oneri).toBeUndefined();
  });
});

describe("yan panel", () => {
  it("Kontrol lists a gap and a foreign-script word; a button opens that paragraph", () => {
    const t = taslakMetinden("Dilekçe", "Başlık\n\nTarih [DOLDURULACAK: olay tarihi] gelmedi.\n\nDavalı 한국어 yazdı.", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    render(<Bagli id={t.id} />);
    fireEvent.click(screen.getByRole("button", { name: /Boşluk: olay tarihi/ }));
    expect(screen.getByRole("textbox", { name: /Paragraf 2 metni/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Türkçe dışı harf: 한국어/ }));
    expect(screen.getByRole("textbox", { name: /Paragraf 3 metni/ })).toBeTruthy();
  });

  it("Kontrol says so when there is nothing to check; Sürümler takes a version on request", () => {
    const id = ac();
    expect(screen.getByText("Kontrol edilecek bir şey yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Sürümler" }));
    const once = taslakBul(id)?.surumler.length ?? 0;
    fireEvent.click(screen.getByRole("button", { name: "Sürüm al" }));
    expect(taslakBul(id)?.surumler.length).toBe(once + 1);
  });

  it("the tabs are Kontrol, Alanlar and Sürümler; in the dock they sit above the paper", () => {
    ac("dock");
    const sekmeler = screen.getAllByRole("tab").map((s) => s.textContent);
    expect(sekmeler).toEqual(["Belge", "Kontrol", "Alanlar", "Sürümler"]);
  });
});

describe("işlemler", () => {
  it("İndir lists the three formats; a format that fails shows its refusal", () => {
    ac();
    fireEvent.click(screen.getByRole("button", { name: "İndir" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Word (.docx)", "UYAP (.udf)", "PDF"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "PDF" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/dışa aktarılamıyor/);
  });

  it("in the dock only Drive’a kaydet and ⋯ show; ⋯ holds İndir, Yazdır and the rest", () => {
    ac("dock");
    expect(screen.queryByRole("button", { name: "İndir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yazdır" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    const adlar = screen.getAllByRole("menuitem").map((m) => m.textContent);
    expect(adlar).toEqual(["İndir · Word (.docx)", "İndir · UYAP (.udf)", "İndir · PDF", "Yazdır", "Sunuldu olarak işaretle", "Tam sayfa", "Taslağı sil"]);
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
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    expect(yaz).toHaveBeenCalledTimes(1);
    expect(basilan).toBe("Birinci paragrafİkinci paragrafÜçüncü paragraf");
    expect(document.querySelector(".bw-yazdir-kok")).toBeNull();
  });

  it("Taslağı sil asks once, inline, and deletes only on Sil", () => {
    const id = ac();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Taslağı sil" }));
    expect(govde()).toContain("Bu taslak silinecek.");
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
  async function bagliOturum(drive: Drive) {
    const t = sahteOturum();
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
    const baglanti = screen.getByRole("link", { name: "Drive'da · v2" });
    expect(baglanti.getAttribute("href")).toBe("https://drive.example/f1");
    // a later change makes the chip say Taslak again
    fireEvent.blur(duzenle("Birinci paragraf", "Değişti"));
    expect(screen.queryByRole("link", { name: "Drive'da · v2" })).toBeNull();
    expect(govde()).toMatch(/Taslak · bu cihazda \d/);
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
    const ileti = await screen.findByRole("status");
    expect(ileti.textContent).toMatch(/^Kaydedilmedi\. .*Belge bu cihazda duruyor, yeniden deneyin\./);
    expect(taslakBul(id)?.drive).toBeUndefined();
    expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false);
  });
});
