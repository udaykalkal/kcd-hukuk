// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";

type BelgeKaynagi = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslakMetinden, taslaklariTemizle, taslaklarOku } from "../belge/taslakDurum";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");

const KOK: BelgeKoku = { id: "kok1", ad: "Büro Dosyaları", rol: "dosyalar", buro: "KCD", yazma: true };
const SABLON_KOK: BelgeKoku = { id: "kok2", ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false };
const dosya = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 1024, degisti: "2026-11-02T10:00:00Z" });
const METIN: Record<string, string> = {
  b1: "Bilirkişi raporuna göre alacak hesaplanmıştır.",
  s1: "SAYIN MAHKEMEYE şablon düzeni",
};

function kaynak(okunamayan: string[] = [], baska: [string, string][] = []): BelgeKaynagi & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [KOK, SABLON_KOK] }),
    liste: async (id) =>
      id === "kok2"
        ? { ok: true, deger: { klasor: { id, ad: "Şablonlar", ust: null, kok: SABLON_KOK }, ogeler: [dosya("s1", "Cevap şablonu.txt")] } }
        : { ok: true, deger: { klasor: { id, ad: "Büro Dosyaları", ust: null, kok: KOK }, ogeler: [dosya("b1", "Bilirkişi raporu.pdf"), ...baska.map(([id, ad]) => dosya(id, ad))] } },
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => {
      okunan.push(id);
      return okunamayan.includes(id) ? { ok: false, kod: "belge_metinsiz" } : { ok: true, deger: { id, ad: id, metin: METIN[id] ?? "", kisaltildi: false } };
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  sohbetDeposu.temizle();
  taslaklariTemizle();
  location.hash = "";
});
afterEach(cleanup);

async function kur(model: { sample: (istem: string, secenek: { akis?: (parca: string) => void }, sinyal?: AbortSignal) => Promise<{ text: string; model: string }> }, belgeler?: BelgeKaynagi) {
  const t = sahteOturum({ kimlik: "ayse@example.test", model, ...(belgeler ? { belgeler } : {}) });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  location.hash = "#asistan";
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={AN} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
}

async function belgeSec() {
  fireEvent.click(await screen.findByRole("button", { name: "Kaynak ekle" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Dosyadan seç" }));
  fireEvent.click(await screen.findByText("Büro Dosyaları"));
  fireEvent.click(await screen.findByLabelText("Bilirkişi raporu.pdf"));
  fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
}

/** Types a slash word and chooses the first line of the list with Enter. */
function komut(ad: string) {
  const kutu = screen.getByLabelText("Asistana yazın");
  fireEvent.change(kutu, { target: { value: `/${ad}` } });
  fireEvent.keyDown(kutu, { key: "Enter" });
  // the writing job asks "Şablonsuz" or "Şablonla" first
  if (ad === "dilekçe") fireEvent.click(screen.getByRole("menuitem", { name: "Şablonsuz" }));
}

async function gonder(soru: string) {
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: soru } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
}

describe("Asistan with documents", () => {
  it("a dilekçe with a ticked document and a template: both texts reach the model, the answer offers 'Belge olarak aç'", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: "Cevap dilekçesi metni", model: "sahte-model" }) }, kaynak());
    komut("dilekçe");
    await belgeSec();
    fireEvent.click(screen.getByRole("button", { name: /^\d+ belge/ }));
    expect(screen.getByText("Bilirkişi raporu.pdf")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Cevap şablonu" }));
    expect((await screen.findByText(/Cevap şablonu/, { selector: ".bst-satir-ad" })).textContent).toContain("Belge yaz · Cevap şablonu");
    await gonder("Cevap dilekçesi yaz.");
    expect(await screen.findByText("Cevap dilekçesi metni")).toBeTruthy();
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("Bilirkişi raporuna göre");
    expect(istemler[0]).toContain("SAYIN MAHKEMEYE şablon düzeni");
    // one quiet line in plain words; the names open on a tap; never the coverage capsule or the model's name
    const okunan = screen.getByRole("button", { name: "1 belge okundu" });
    expect(document.body.textContent).not.toMatch(/Seçilmeyen|Sahte|sahte-model/);
    expect(screen.queryByText("Bilirkişi raporu.pdf", { selector: ".as2-okunan-liste li" })).toBeNull();
    fireEvent.click(okunan);
    expect(screen.getByText("Bilirkişi raporu.pdf", { selector: ".as2-okunan-liste li" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Belge olarak aç" })).toBeTruthy();
  });

  it("'Belge olarak aç' puts the answer text into the document pane", async () => {
    await kur({ sample: async () => ({ text: "Birinci paragraf metni.\n\nİkinci paragraf metni.", model: "sahte" }) }, kaynak());
    komut("dilekçe");
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    const bolme = screen.getByRole("complementary", { name: "Belge penceresi" });
    await waitFor(() => expect(bolme.textContent).toContain("İkinci paragraf metni."));
    expect(bolme.textContent).toContain("Birinci paragraf metni.");
  });

  it("the paper beside the conversation can be edited from the box: a named paragraph is replaced, the rest stays", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: istemler.length === 1 ? "Birinci kurgu paragraf metni.\n\nİkinci kurgu paragraf metni." : "Kısalmış ilk paragraf.", model: "sahte" }) }, kaynak());
    komut("dilekçe");
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    const bolme = screen.getByRole("complementary", { name: "Belge penceresi" });
    await waitFor(() => expect(bolme.textContent).toContain("İkinci kurgu paragraf metni."));
    await gonder("ilk paragrafı kısalt");
    await waitFor(() => expect(istemler).toHaveLength(2));
    expect(istemler[1]).toContain("DÜZENLENECEK SEÇİM");
    const uygula = await screen.findByRole("button", { name: "Taslağa uygula" });
    await act(async () => { fireEvent.click(uygula); });
    const metinler = taslaklarOku()[0]!.paragraflar.map((p) => p.metin).filter(Boolean);
    expect(metinler).toEqual(["Kısalmış ilk paragraf.", "İkinci kurgu paragraf metni."]);
  });

  it("a template used for one paper does not stay chosen for the next; a failed send gives it back", async () => {
    let hata = true;
    await kur({ sample: async () => { if (hata) throw new Error("kurgu"); return { text: "Cevap dilekçesi metni", model: "sahte" }; } }, kaynak());
    komut("dilekçe");
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Cevap şablonu" }));
    const satir = () => document.querySelector(".bst-satir-ad")?.textContent ?? "";
    await waitFor(() => expect(satir()).toContain("Cevap şablonu"));
    await gonder("Cevap dilekçesi yaz.");
    await waitFor(() => expect(satir()).toContain("Cevap şablonu"));
    hata = false;
    await gonder("Cevap dilekçesi yaz.");
    expect(await screen.findByText("Cevap dilekçesi metni")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Görevler/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Belge yaz/ }));
    fireEvent.keyDown(screen.getByLabelText("Asistana yazın"), { key: "Escape" });
    expect(satir()).toBe("Belge yaz");
  });

  it("2.21 a document opened beside the Asistan is signed with the lawyer's short name and the injected clock", async () => {
    await kur({ sample: async () => ({ text: "Birinci paragraf metni.\n\nİkinci paragraf metni.", model: "sahte" }) }, kaynak());
    komut("dilekçe");
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    await screen.findByRole("complementary", { name: "Belge penceresi" });
    const t = taslaklarOku()[0];
    expect(t?.surumler[0]?.kim).toBe("AY");
    expect(t?.surumler[0]?.zaman).toBe(AN.toISOString());
  });

  it("an unreadable document: the request is not sent and the names are listed", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: "x", model: "sahte" }) }, kaynak(["b1"]));
    await belgeSec();
    await gonder("Özetle.");
    expect(await screen.findByText(/okunamadı; istek gönderilmedi: Bilirkişi raporu\.pdf/)).toBeTruthy();
    // nothing is left of what was chosen: there is nothing to go on with
    expect(screen.queryByRole("button", { name: "Okunanlarla devam et" })).toBeNull();
    expect(istemler).toHaveLength(0);
  });

  it("2.24: one of two unreadable: it is named first; 'Okunanlarla devam et' sends the rest and the answer says what was left out", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: "Kısa özet.", model: "sahte" }) }, kaynak(["b2"], [["b2", "Taranmış.pdf"]]));
    await belgeSec();
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Dosyadan seç" }));
    fireEvent.click(await screen.findByText("Büro Dosyaları"));
    fireEvent.click(await screen.findByLabelText("Taranmış.pdf"));
    fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
    await gonder("Özetle.");
    expect(await screen.findByText(/okunamadı; istek gönderilmedi: Taranmış\.pdf/)).toBeTruthy();
    expect(istemler).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Okunanlarla devam et" }));
    expect(await screen.findByText("Kısa özet.")).toBeTruthy();
    expect(screen.getByText("Okunamadı, yanıta girmedi: Taranmış.pdf")).toBeTruthy();
    expect(istemler).toHaveLength(1);
  });

  it("while the model is pending 'Yanıt bekleniyor…' shows and the send button is disabled", async () => {
    let bitir: (y: { text: string; model: string }) => void = () => undefined;
    await kur({ sample: () => new Promise((coz) => (bitir = coz)) }, kaynak());
    await gonder("Bir soru.");
    expect((await screen.findByText("Yanıt bekleniyor…")).getAttribute("role")).toBe("status");
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      bitir({ text: "Geldi.", model: "sahte" });
    });
    expect(await screen.findByText("Geldi.")).toBeTruthy();
    expect(screen.queryByText("Yanıt bekleniyor…")).toBeNull();
  });

  it("the answer shows while it is written; Durdur stops it and keeps what was written, marked unfinished", async () => {
    let parca: (p: string) => void = () => undefined;
    await kur({
      sample: (_istem, secenek, sinyal) =>
        new Promise<{ text: string; model: string }>((_coz, reddet) => {
          parca = secenek.akis ?? parca;
          sinyal?.addEventListener("abort", () => reddet(new Error("durduruldu")));
        }),
    }, kaynak());
    await gonder("Uzun bir yanıt ver.");
    await screen.findByText("Yanıt bekleniyor…");
    await act(async () => {
      parca("Sayın ");
      parca("Mahkeme");
    });
    expect(await screen.findByText("Sayın Mahkeme")).toBeTruthy();
    expect(screen.getByText("Yazıyor…").getAttribute("role")).toBe("status");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Durdur" }));
    });
    expect(await screen.findByText("(Durduruldu. Yanıt yarım.)")).toBeTruthy();
    expect(screen.getByText("Sayın Mahkeme")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull();
  });

  it("without documents on the host the + menu has no document line but a plain question works", async () => {
    await kur({ sample: async () => ({ text: "Düz yanıt.", model: "sahte" }) });
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    expect(screen.queryByRole("menuitem", { name: "Dosyadan seç" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /Bilgisayardan ekle/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    await gonder("Düz soru?");
    expect(await screen.findByText("Düz yanıt.")).toBeTruthy();
  });
});

describe("Asistan page layout", () => {
  const sahte = { sample: async () => ({ text: "Birinci paragraf.\n\nİkinci paragraf.", model: "sahte" }) };

  it("has no 'Sohbetler' region and the privacy sentence occurs exactly once", async () => {
    await kur(sahte, kaynak());
    expect(screen.queryByLabelText("Sohbetler")).toBeNull();
    expect(screen.queryByText("Sohbetler")).toBeNull();
    // 19-F1 (point 9): one short quiet line; the full sentence opens from "Ayrıntı" and is not on screen until asked
    const kisa = "Gelir tutarı, T.C., telefon ve IBAN modele gitmez.";
    const tam = "Belgelerdeki gelir tutarları ile telefon, T.C., IBAN ve banka numaraları modele gitmez. Soruya kendi yazdığınız tutar gider. Adlar gider; dosyada “/maskele” tarafların adını gizler.";
    expect(document.body.textContent?.split(kisa).length).toBe(2);
    expect(document.body.textContent).not.toContain(tam);
    fireEvent.click(screen.getByRole("button", { name: "Ayrıntı" }));
    expect(document.body.textContent?.split(tam).length).toBe(2);
  });

  it("a command shows one removable chip and writes nothing into the box; there are no cards and no Sor · Yaz · İncele switch", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: "x", model: "sahte" }) }, kaynak());
    expect(screen.queryByRole("group", { name: "Çalışma türü" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Belgeleri özetle/ })).toBeNull();
    komut("müvekkil");
    expect((screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement).value).toBe("");
    expect(screen.queryByLabelText("İş")).toBeNull();
    expect(screen.getByText("Müvekkile yazı", { selector: ".bst-satir-ad" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaldır: Müvekkile yazı" }));
    expect(document.querySelector(".bst-satir")).toBeNull();
    expect(istemler).toHaveLength(0);
  });

  it("19-AS-02: a chosen task is ONE line in the box (no select, segment or chip); × returns to the empty box; typing the command gives the same line", async () => {
    await kur(sahte, kaynak());
    komut("eksik");
    expect(document.querySelectorAll(".bst-satir")).toHaveLength(1);
    expect(document.querySelector(".bst-satir-ad")?.textContent).toBe("Eksikleri bul");
    expect(document.querySelector('.bst-cipler, .chip, .bst-yaz, .seg, select:not([aria-label="Büro"])')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaldır: Eksikleri bul" }));
    expect(document.querySelector(".bst-satir")).toBeNull();
    // chosen from the + list instead of typed: the same line
    fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Görevler/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Eksikleri bul/ }));
    expect(document.querySelector(".bst-satir-ad")?.textContent).toBe("Eksikleri bul");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("free typing is Sor: no chip; /rapor and /ara set the job too, and Rapor has its kind", async () => {
    await kur(sahte, kaynak());
    expect(document.querySelector(".bst-cipler")).toBeNull();
    komut("rapor");
    expect(screen.getByText(/^Rapor/, { selector: ".bst-satir-ad" })).toBeTruthy();
    // the kind is a level of the list, opened by "Değiştir"
    fireEvent.click(screen.getByRole("button", { name: "Değiştir" }));
    expect(within(screen.getByRole("menu")).getAllByRole("menuitem").length).toBeGreaterThan(2);
    fireEvent.click(screen.getByRole("button", { name: "Görevi kaldır: Rapor" }));
    komut("ara");
    expect(screen.getByRole("button", { name: "Görevi kaldır: Belgelerde ara" })).toBeTruthy();
  });

  it("no document pane on load even with a draft in the store; 'Belge olarak aç' opens it, 'Belgeyi kapat' hides it, the draft stays", async () => {
    taslakMetinden("Eski", "Başka bir taslak.", "2026-11-01T00:00:00Z", "AY");
    await kur(sahte, kaynak());
    expect(screen.queryByRole("complementary", { name: "Belge penceresi" })).toBeNull();
    komut("dilekçe");
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    expect(await screen.findByRole("complementary", { name: "Belge penceresi" })).toBeTruthy();
    const sayi = taslaklarOku().length;
    fireEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));
    expect(screen.queryByRole("complementary", { name: "Belge penceresi" })).toBeNull();
    expect(taslaklarOku().length).toBe(sayi);
  });
});

describe("18-A-01 the Asistan page: commands, nothing filled in, nothing locked", () => {
  const sahte = { sample: async () => ({ text: "Yanıt.", model: "sahte" }) };

  it("choosing a job never fills the box, so there is no 'Henüz gitmedi' notice", async () => {
    await kur(sahte, kaynak());
    komut("dilekçe");
    expect(screen.queryByText("Henüz gitmedi")).toBeNull();
    expect((screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement).value).toBe("");
    await gonder("Dilekçe yaz: kira alacağı");
    await screen.findByText("Yanıt.");
    expect(screen.queryByText("Henüz gitmedi")).toBeNull();
  });

  it("a cut document does not block a job: the send button stays on and the note beside it names the document", async () => {
    const k = kaynak();
    const metin = k.metin;
    k.metin = async (id) => { const y = await metin(id); return y.ok ? { ok: true, deger: { ...y.deger, kisaltildi: true } } : y; };
    await kur(sahte, k);
    await belgeSec();
    komut("eksik");
    await waitFor(() => expect(document.body.textContent).toContain("Uzun belgenin orta bölümü kısaltılacak: Bilirkişi raporu.pdf"));
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("a job that lacks something says what, beside the send button, and the button stays off", async () => {
    await kur(sahte, kaynak());
    komut("karşılaştır");
    // the picker opens first (18-A-02); closing it leaves the need beside the send button
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /Vazgeç|Kapat|Tamam/ }));
    expect(screen.getByRole("status").textContent).toContain("Karşılaştırmak için tam iki belge seçin.");
    expect((screen.getByRole("button", { name: "Gönder" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(screen.getByRole("status")).getByRole("button", { name: "Seç" })).toBeTruthy();
  });
});

describe("18-A-03 the answer's place follows the job", () => {
  const uzun = "Birinci paragraf. ".repeat(20);
  const komutYaz = (ad: string) => { const k = screen.getByLabelText("Asistana yazın"); fireEvent.change(k, { target: { value: `/${ad}` } }); fireEvent.keyDown(k, { key: "Enter" }); };

  it("F9: a letter written under Sor (long answer) has Belge olarak aç and Kopyala on the Asistan page", async () => {
    await kur({ sample: async () => ({ text: uzun, model: "sahte" }) }, kaynak());
    await gonder("Müvekkile durumu anlat.");
    expect(await screen.findByRole("button", { name: "Belge olarak aç" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kopyala" })).toBeTruthy();
  });

  it("a short plain answer has Kopyala but no Belge olarak aç", async () => {
    await kur({ sample: async () => ({ text: "Beş yıl.", model: "sahte" }) }, kaynak());
    await gonder("Zamanaşımı?");
    await screen.findByText("Beş yıl.");
    expect(screen.getByRole("button", { name: "Kopyala" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Belge olarak aç" })).toBeNull();
  });

  it("a paper job's answer is a document card: title, first lines, the lawyer's checks folded", async () => {
    const cevap = "Kira Alacağı İhtarnamesi\n\nBirinci satır.\nİkinci satır.\nÜçüncü.\nDördüncü.\nBeşinci.\nAltıncı.\nYedinci.\nSekizinci.\n\n---\nKontrol edilecekler:\n- Tutarı doğrulayın";
    await kur({ sample: async () => ({ text: cevap, model: "sahte" }) }, kaynak());
    komutYaz("dilekçe");
    await gonder("Kira ihtarnamesi yaz.");
    const kart = (await screen.findByText("Kira Alacağı İhtarnamesi")).closest(".as-belgekart") as HTMLElement;
    expect(kart).toBeTruthy();
    expect(kart.textContent).not.toContain("Sekizinci");
    expect(kart.textContent).toContain("Kontrol edilecekler · 1");
    fireEvent.click(within(kart).getByRole("button", { name: "Tümünü göster" }));
    expect(kart.textContent).toContain("Sekizinci");
    expect(kart.querySelector("details")?.hasAttribute("open")).toBe(false);
    expect(screen.queryByRole("button", { name: /İmlece ekle|Taslağa uygula/ })).toBeNull();
  });
});
