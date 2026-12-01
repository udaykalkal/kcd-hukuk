// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

function kaynak(okunamayan: string[] = []): BelgeKaynagi & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [KOK, SABLON_KOK] }),
    liste: async (id) =>
      id === "kok2"
        ? { ok: true, deger: { klasor: { id, ad: "Şablonlar", ust: null, kok: SABLON_KOK }, ogeler: [dosya("s1", "Cevap şablonu.txt")] } }
        : { ok: true, deger: { klasor: { id, ad: "Büro Dosyaları", ust: null, kok: KOK }, ogeler: [dosya("b1", "Bilirkişi raporu.pdf")] } },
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
  fireEvent.click(await screen.findByRole("button", { name: "Belge seç" }));
  fireEvent.click(await screen.findByText("Büro Dosyaları"));
  fireEvent.click(await screen.findByLabelText("Bilirkişi raporu.pdf"));
  fireEvent.click(screen.getByRole("button", { name: "Tamam" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dilekçe yaz/ }));
    await belgeSec();
    expect(screen.getByText("Bilirkişi raporu.pdf")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Şablon seç" }));
    fireEvent.click(await screen.findByLabelText("Cevap şablonu.txt"));
    expect(await screen.findByText(/Şablon: Cevap şablonu\.txt/)).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dilekçe yaz/ }));
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    const bolme = screen.getByRole("complementary", { name: "Belge penceresi" });
    await waitFor(() => expect(bolme.textContent).toContain("İkinci paragraf metni."));
    expect(bolme.textContent).toContain("Birinci paragraf metni.");
  });

  it("2.21 a document opened beside the Asistan is signed with the lawyer's short name and the injected clock", async () => {
    await kur({ sample: async () => ({ text: "Birinci paragraf metni.\n\nİkinci paragraf metni.", model: "sahte" }) }, kaynak());
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dilekçe yaz/ }));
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
    expect(istemler).toHaveLength(0);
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
    await gonder("Uzun bir dilekçe yaz.");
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

  it("without documents on the host there is no 'Belge seç' but a plain question works", async () => {
    await kur({ sample: async () => ({ text: "Düz yanıt.", model: "sahte" }) });
    expect(screen.queryByRole("button", { name: "Belge seç" })).toBeNull();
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
    const cumle = "Gelir tutarları, telefon ve T.C. numaraları modele gitmez; yalnız seçtiğiniz ya da eklediğiniz belgeler okunur.";
    expect(document.body.textContent?.split(cumle).length).toBe(2);
  });

  it("groups writing and review actions; clicking one fills the box and sends nothing", async () => {
    const istemler: string[] = [];
    await kur({ sample: async (i) => (istemler.push(i), { text: "x", model: "sahte" }) }, kaynak());
    fireEvent.click(screen.getByRole("button", { name: "İncele" }));
    for (const ad of ["Süreleri çıkar", "Eksikleri bul", "Belgeleri karşılaştır"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Sor" }));
    expect(screen.getByRole("button", { name: /^Belgeleri özetle/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    for (const ad of ["Dilekçe yaz", "Şablonla yaz", "Müvekkile yaz"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: /^Müvekkile yaz/ }));
    expect((screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement).value).toContain("Müvekkile");
    // the card sets the job and shows it as a removable chip; there is no "İş" drop-down any more
    expect(screen.queryByLabelText("İş")).toBeNull();
    expect(screen.getByText("Müvekkile e-posta taslağı")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İşi kaldır: Müvekkile e-posta taslağı" }));
    expect(screen.queryByText("Müvekkile e-posta taslağı")).toBeNull();
    expect(istemler).toHaveLength(0);
  });

  it("free typing is Sor: no chip; Rapor and Belgelerde ara are two small buttons that set the job too", async () => {
    await kur(sahte, kaynak());
    expect(document.querySelector(".as2-cipler")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "İncele" }));
    fireEvent.click(screen.getByRole("button", { name: "Rapor hazırla" }));
    expect(screen.getByText("Rapor", { selector: ".chip" })).toBeTruthy();
    expect(screen.getByLabelText("Rapor türü")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İşi kaldır: Rapor" }));
    fireEvent.click(screen.getByRole("button", { name: "Belgelerde ara" }));
    expect(screen.getByRole("button", { name: "İşi kaldır: Belgelerde ara" })).toBeTruthy();
  });

  it("no document pane on load even with a draft in the store; 'Belge olarak aç' opens it, 'Belgeyi kapat' hides it, the draft stays", async () => {
    taslakMetinden("Eski", "Başka bir taslak.", "2026-11-01T00:00:00Z", "AY");
    await kur(sahte, kaynak());
    expect(screen.queryByRole("complementary", { name: "Belge penceresi" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dilekçe yaz/ }));
    await gonder("Bir belge yaz.");
    fireEvent.click(await screen.findByRole("button", { name: "Belge olarak aç" }));
    expect(await screen.findByRole("complementary", { name: "Belge penceresi" })).toBeTruthy();
    const sayi = taslaklarOku().length;
    fireEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));
    expect(screen.queryByRole("complementary", { name: "Belge penceresi" })).toBeNull();
    expect(taslaklarOku().length).toBe(sayi);
  });
});

describe("2.13 the Asistan page: intent first, visible not-sent-yet, locked review cards", () => {
  const sahte = { sample: async () => ({ text: "Yanıt.", model: "sahte" }) };

  it("Sor, Yaz and İncele come above the box", async () => {
    await kur(sahte, kaynak());
    const grup = screen.getByRole("group", { name: "Çalışma türü" });
    expect([...grup.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Sor", "Yaz", "İncele"]);
    const kutu = screen.getByLabelText("Asistana yazın");
    expect(grup.compareDocumentPosition(kutu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sor" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("a card that fills the box shows 'Henüz gitmedi' until the question is sent", async () => {
    await kur(sahte, kaynak());
    expect(screen.queryByText("Henüz gitmedi")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yaz" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dilekçe yaz/ }));
    expect(screen.getByText("Henüz gitmedi")).toBeTruthy();
    await gonder("Dilekçe yaz: kira alacağı");
    await screen.findByText("Yanıt.");
    expect(screen.queryByText("Henüz gitmedi")).toBeNull();
  });

  it("review cards are locked while a ticked document is cut, and the lock names the document", async () => {
    const k = kaynak();
    const metin = k.metin;
    k.metin = async (id) => { const y = await metin(id); return y.ok ? { ok: true, deger: { ...y.deger, kisaltildi: true } } : y; };
    await kur(sahte, k);
    await belgeSec();
    fireEvent.click(screen.getByRole("button", { name: "İncele" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Eksikleri bul/ }).hasAttribute("disabled")).toBe(true));
    expect(screen.getByRole("button", { name: /^Belgeleri karşılaştır/ }).hasAttribute("disabled")).toBe(true);
    expect(document.body.textContent).toContain("Bilirkişi raporu.pdf tam okunamıyor");
  });
});
