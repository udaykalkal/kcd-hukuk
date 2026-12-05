// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { MuvekkilRaporu } from "./MuvekkilRaporu";
import { goruntuAdi } from "./goruntuAdi";

afterEach(cleanup);
const B = [{ id: "durum" as const, baslik: "Dosyanın Güncel Durumu", metin: "Derdest.", acik: true }];

describe("the client report window", () => {
  it("pins only its last button row, and shows the text while it is written, with a stop", async () => {
    let kes: AbortSignal | undefined;
    const yazdirt = (_: string, akis: { parca: (p: string) => void; sinyal: AbortSignal }) => {
      kes = akis.sinyal;
      akis.parca("[DURUM]\nYazılan ilk cümle");
      return new Promise<{ metin: string }>(() => undefined);
    };
    render(<OturumSaglayici oturum={sahteOturum({}).oturum}><MuvekkilRaporu konu={[]} bolumler={B} muvekkil="Ada" yetkili="Can" avukatlar={["Av. A"]} avukat="" bugunMetni="29.11.2026" onKapat={() => undefined} yazdirt={yazdirt} /></OturumSaglayici>);
    expect(document.querySelectorAll(".btn-row")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Asistanla yaz" }));
    expect(await screen.findByText(/Yazılan ilk cümle/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Durdur" }));
    expect(kes?.aborted).toBe(true);
  });
});

type Yazdirt = NonNullable<Parameters<typeof MuvekkilRaporu>[0]["yazdirt"]>;
function ac(yazdirt: Yazdirt, muvekkil = "Ada") {
  render(<OturumSaglayici oturum={sahteOturum({}).oturum}><MuvekkilRaporu konu={[]} bolumler={B} muvekkil={muvekkil} avukatlar={[]} avukat="" bugunMetni="29.11.2026" onKapat={() => undefined} yazdirt={yazdirt} /></OturumSaglayici>);
}

describe("the client report uses the assistant's shared cards (18-C-02)", () => {
  it("has no model picker of its own and no 'Yapay zekâ' wording", () => {
    ac(async () => ({ metin: "" }));
    expect(screen.queryByLabelText("Model")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Yapay zekâ|Agent/);
    expect(screen.getByRole("button", { name: "Asistanla yaz" })).toBeTruthy();
  });

  it("while it writes: the shared waiting line with seconds and Durdur", async () => {
    ac(() => new Promise<{ metin: string }>(() => undefined));
    fireEvent.click(screen.getByRole("button", { name: "Asistanla yaz" }));
    expect((await screen.findByRole("status")).textContent).toMatch(/Yanıt bekleniyor/);
    expect(document.body.textContent).toMatch(/\d+ sn/);
    expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy();
  });

  it("a refused key shows the shared error card with its button and leaves the sections as they were", async () => {
    ac(async () => ({ hata: "x", kod: "anahtar_red" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Asistanla yaz" })); });
    const kart = await screen.findByRole("alert");
    expect(kart.textContent).toMatch(/Anahtar|model/i);
    expect((screen.getByRole("textbox", { name: "Dosyanın Güncel Durumu" }) as HTMLTextAreaElement).value).toBe("Derdest.");
  });

  it("an answer carries the answer line (seconds, and the role when it is told) and fills the sections only for review", async () => {
    ac(async () => ({ metin: "@@DURUM: Dosya derdesttir.", rol: "Hızlı" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Asistanla yaz" })); });
    expect((screen.getByRole("textbox", { name: "Dosyanın Güncel Durumu" }) as HTMLTextAreaElement).value).toBe("Dosya derdesttir.");
    expect(screen.getByText(/Yalnız raporun kendi bilgileri gitti · Hızlı · \d+ sn/)).toBeTruthy();
    expect(document.querySelectorAll(".as2-alt.as2-sessiz")).toHaveLength(1); // the shared answer line (YanitSatiri)
  });
});

describe("2.28.2: nothing typed is lost to the assistant's answer", () => {
  it("holds the sections still while the assistant writes", async () => {
    let bitir: (m: string) => void = () => undefined;
    ac(() => new Promise((coz) => { bitir = (metin) => coz({ metin }); }));
    const kutu = () => screen.getByLabelText("Dosyanın Güncel Durumu", { selector: "textarea" }) as HTMLTextAreaElement;
    const isaret = () => screen.getByRole("checkbox", { name: "Dosyanın Güncel Durumu" }) as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Asistanla yaz" }));
    await screen.findByRole("button", { name: "Durdur" });
    expect(kutu().readOnly).toBe(true);
    expect(isaret().disabled).toBe(true);
    await act(async () => bitir("@@DURUM: Yeni durum."));
    expect(kutu().value).toBe("Yeni durum.");
    expect(kutu().readOnly).toBe(false);
    expect(isaret().disabled).toBe(false);
  });
});

describe("the address line uses the name as a person writes it, not the stored capitals", () => {
  it("goruntuAdi: capitals become a name; mixed case and abbreviations stay", () => {
    expect(goruntuAdi("AHMET YILMAZ")).toBe("Ahmet Yılmaz");
    expect(goruntuAdi("IŞIK İPEKÇİ")).toBe("Işık İpekçi");
    expect(goruntuAdi("Ada Kaya")).toBe("Ada Kaya");
    expect(goruntuAdi("DOĞAN İNŞAAT A.Ş.")).toBe("Doğan İnşaat A.Ş.");
    expect(goruntuAdi("ÖZKAN VE ORTAKLARI LTD. ŞTİ.")).toBe("Özkan ve Ortakları Ltd. Şti.");
  });

  it("19-UA-05: several clients written with numbers become names joined by 've'; the numbers never reach a letter", () => {
    expect(goruntuAdi("1-KEMAL AKSOY 2-MARBEL MERMER SAN. VE TİC. LTD. ŞTİ.")).toBe("Kemal Aksoy ve Marbel Mermer San. ve Tic. Ltd. Şti.");
    expect(goruntuAdi("1-ALİ VELİ 2-AYŞE FATMA 3-CAN DEMİR")).toBe("Ali Veli, Ayşe Fatma ve Can Demir");
    expect(goruntuAdi("1-Ali Veli 2-Ayşe Fatma")).toBe("Ali Veli ve Ayşe Fatma");
  });

  it("19-UA-05: the greeting for several clients carries no numbers", () => {
    ac(async () => ({ metin: "" }), "1-KEMAL AKSOY 2-MARBEL MERMER");
    expect((screen.getByLabelText("Kime (hitap)") as HTMLInputElement).value).toBe("Sayın Kemal Aksoy ve Marbel Mermer,");
  });

  it("the greeting offers the display name", () => {
    ac(async () => ({ metin: "" }), "AHMET YILMAZ");
    expect((screen.getByLabelText("Kime (hitap)") as HTMLInputElement).value).toBe("Sayın Ahmet Yılmaz,");
  });
});

describe("19-F1 point 9: the report window", () => {
  it("offers the other greeting as ONE quiet link and keeps the long note behind Ayrıntı", () => {
    ac(async () => ({ ok: true as const, deger: "x" }) as never);
    expect(document.querySelectorAll('[aria-label="Hitap seçenekleri"] button')).toHaveLength(1);
    expect(screen.queryByText(/İç notlar, görevler ve dava özeti rapora girmez/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ayrıntı" }));
    expect(screen.getByText(/İç notlar, görevler ve dava özeti rapora girmez/)).toBeTruthy();
  });
});

describe("2.22: the printed report's 'Sıradaki önemli tarih' box and section 3", () => {
  const S = [
    { id: "durum" as const, baslik: "Dosyanın Güncel Durumu", metin: "Dosyanın durumu: Derdest.", acik: true },
    { id: "siradaki" as const, baslik: "Önümüzdeki Aşamalar ve Tarihler", metin: "Duruşma: 12.12.2026 saat 10:00.\nBeyan süresi: son gün 14.12.2026.", acik: true },
  ];
  function yazdir(bolumler: typeof S) {
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<OturumSaglayici oturum={sahteOturum({}).oturum}><MuvekkilRaporu konu={[]} bolumler={bolumler} muvekkil="Ada" avukatlar={[]} avukat="" bugunMetni="03.12.2026" onKapat={() => undefined} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Yazdır / PDF" }));
    return document.querySelector(".hk-rapor") as HTMLElement;
  }
  it("the box gives only the date and the next step; section 3 does not say the same sentence again", () => {
    const kagit = yazdir(S);
    const kutu = kagit.querySelector(".hk-r-one") as HTMLElement;
    expect(kutu.querySelector("strong")?.textContent).toBe("12.12.2026 saat 10:00");
    expect(kutu.textContent).toContain("Duruşma");
    expect(kutu.textContent).not.toContain("Duruşma:");
    const bolum3 = [...kagit.querySelectorAll(".hk-r-bolum")].find((b) => b.textContent?.includes("Önümüzdeki Aşamalar")) as HTMLElement;
    expect(bolum3.textContent).not.toContain("12.12.2026");
    expect(bolum3.textContent).toContain("Beyan süresi: son gün 14.12.2026.");
  });
  it("a deadline reads 'son gün' beside its date; with only one next item section 3 is not printed at all", () => {
    const kagit = yazdir([S[0] as (typeof S)[number], { ...(S[1] as (typeof S)[number]), metin: "Beyan süresi: son gün 14.12.2026." }]);
    expect(kagit.querySelector(".hk-r-one strong")?.textContent).toBe("14.12.2026");
    expect(kagit.querySelector(".hk-r-one")?.textContent).toContain("Beyan süresi · son gün");
    expect([...kagit.querySelectorAll(".hk-r-bolum")].some((b) => b.textContent?.includes("Önümüzdeki Aşamalar"))).toBe(false);
  });
  it("the closing paragraph, 'Saygılarımızla' and the signature are one block that never splits across pages", () => {
    const kagit = yazdir(S);
    const son = kagit.querySelector(".hk-r-son") as HTMLElement;
    expect(son.textContent).toContain("Gelişmeler oldukça");
    expect(son.textContent).toContain("Saygılarımızla");
    // 2.22.1: the note is not under the signature any more
    expect(son.textContent).not.toContain("Bu rapor yalnız muhatabının");
  });
  it("2.22.1: the note about the report stands in the page foot, just above the address line, and is the foot's first thing", () => {
    const kagit = yazdir(S);
    const ayak = kagit.querySelector(".hk-r-ayak") as HTMLElement;
    expect(ayak).toBeTruthy();
    expect(kagit.querySelectorAll(".hk-gizlilik")).toHaveLength(1);
    const not = ayak.querySelector(".hk-gizlilik") as HTMLElement;
    expect(not.textContent).toContain("Bu rapor yalnız muhatabının bilgisi içindir");
    const adres = ayak.querySelector(".hk-antet-alt") as HTMLElement;
    expect(adres).toBeTruthy();
    // the note comes before the address line in the foot, and the foot is the last thing of the sheet
    expect(not.compareDocumentPosition(adres) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ayak.parentElement?.lastElementChild).toBe(ayak);
  });
});

describe("the client report has one letterhead, the firm's, for every büro (owner, 04.12.2026)", () => {
  it("offers no letterhead choice and prints the firm's head, name under the signature and address foot", () => {
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    ac(async () => ({ metin: "" }));
    expect(screen.queryByLabelText("Antet")).toBeNull();
    expect(screen.queryByText("Büro profilindeki yazı")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yazdır / PDF" }));
    const kagit = document.querySelector(".hk-rapor") as HTMLElement;
    expect(kagit.querySelector(".hk-antet-isim")?.textContent).toBe("KOLAN COŞKUNER DOĞAN");
    expect(kagit.querySelector(".hk-imza")?.textContent).toContain("Kolan Coşkuner Doğan Hukuk");
    expect(kagit.querySelector(".hk-antet-alt")?.textContent).toContain("Beşiktaş");
    expect(kagit.querySelector(".hk-antet-buro")?.textContent).not.toContain("[");
  });
});
