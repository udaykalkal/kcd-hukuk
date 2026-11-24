// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";

type BelgeKaynagi = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
import { OturumSaglayici } from "../../kancalar";
import { BelgeSecici, type SeciliBelge } from "./BelgeSecici";

afterEach(cleanup);

const K1: BelgeKoku = { id: "kok-dosyalar", ad: "Büro Dosyaları", rol: "dosyalar", buro: "KCD", yazma: true };
const K2: BelgeKoku = { id: "kok-sablon", ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false };
const dosya = (id: string, ad: string, ek: Partial<BelgeOgesi> = {}): BelgeOgesi => ({ id, ad, tur: "dosya", mime: "application/pdf", boyut: 2048, degisti: "2026-11-02T10:00:00Z", ...ek });
const klasor = (id: string, ad: string): BelgeOgesi => ({ id, ad, tur: "klasor", mime: "", boyut: 0, degisti: "" });

const AGAC: Record<string, { ust: string | null; kok: BelgeKoku; ogeler: BelgeOgesi[]; ad: string }> = {
  "kok-dosyalar": { ad: "Büro Dosyaları", ust: null, kok: K1, ogeler: [dosya("d1", "Bilirkişi raporu.pdf"), klasor("alt", "Alt klasör"), dosya("d2", "Tanık beyanı.pdf", { boyut: 3 * 1024 * 1024 })] },
  alt: { ad: "Alt klasör", ust: "kok-dosyalar", kok: K1, ogeler: [dosya("d3", "Vekaletname.pdf")] },
  "kok-sablon": { ad: "Şablonlar", ust: null, kok: K2, ogeler: [dosya("s1", "Cevap dilekçesi şablonu.docx")] },
  "mv-klasor": { ad: "Ayşe Yılmaz", ust: "kok-dosyalar", kok: K1, ogeler: [dosya("m1", "Kimlik.pdf")] },
};

function kaynak(): BelgeKaynagi & { listelenen: string[] } {
  const listelenen: string[] = [];
  return {
    listelenen,
    kokler: async () => ({ ok: true, deger: [K1, K2] }),
    liste: async (id) => {
      listelenen.push(id);
      const k = AGAC[id];
      return k ? { ok: true, deger: { klasor: { id, ad: k.ad, ust: k.ust, kok: k.kok }, ogeler: k.ogeler } } : { ok: false, kod: "klasor_yok" };
    },
    ara: async (q) => ({ ok: true, deger: q === "vekalet" ? [dosya("d3", "Vekaletname.pdf", { klasor: "alt", klasorAd: "Alt klasör" })] : [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: "", kisaltildi: false } }),
  };
}

function Kap(p: { baslangicSecili?: SeciliBelge[]; kayit?: { son: SeciliBelge[] }; onKapat?: () => void; ozellik?: Partial<Parameters<typeof BelgeSecici>[0]> }) {
  const [secili, setSecili] = useState<SeciliBelge[]>(p.baslangicSecili ?? []);
  return (
    <BelgeSecici
      baslik="Okunacak belgeler"
      secili={secili}
      onDegis={(y) => {
        if (p.kayit) p.kayit.son = y;
        setSecili(y);
      }}
      onKapat={p.onKapat ?? (() => undefined)}
      {...p.ozellik}
    />
  );
}

function ciz(el: React.ReactElement, k: BelgeKaynagi = kaynak()) {
  const t = sahteOturum({ kimlik: "ayse@example.test", belgeler: k });
  return render(<OturumSaglayici oturum={t.oturum}>{el}</OturumSaglayici>);
}

describe("BelgeSecici", () => {
  it("lists the roots, then the items of the one entered: folders before files", async () => {
    ciz(<Kap />);
    expect(screen.getByRole("dialog", { name: "Okunacak belgeler" }).getAttribute("aria-modal")).toBe("true");
    expect(await screen.findByText("Büro Dosyaları")).toBeTruthy();
    expect(screen.getByText("salt okunur")).toBeTruthy();
    fireEvent.click(screen.getByText("Büro Dosyaları"));
    await screen.findByLabelText("Bilirkişi raporu.pdf");
    const satirlar = screen.getAllByRole("listitem").map((l) => l.textContent ?? "");
    expect(satirlar[0]).toContain("Alt klasör");
    expect(satirlar[1]).toContain("Bilirkişi raporu.pdf");
    expect(satirlar[1]).toContain("02.11.2026");
    expect(satirlar[1]).toContain("2 KB");
    expect(satirlar[2]).toContain("3 MB");
  });

  it("ticking calls onDegis with the file and unticking removes it", async () => {
    const kayit = { son: [] as SeciliBelge[] };
    ciz(<Kap kayit={kayit} />);
    fireEvent.click(await screen.findByText("Büro Dosyaları"));
    fireEvent.click(await screen.findByLabelText("Bilirkişi raporu.pdf"));
    expect(kayit.son).toEqual([{ id: "d1", ad: "Bilirkişi raporu.pdf" }]);
    expect(screen.getByText("1 belge seçildi")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Bilirkişi raporu.pdf"));
    expect(kayit.son).toEqual([]);
  });

  it("Üst klasör goes up, and at a root returns to the roots", async () => {
    ciz(<Kap />);
    fireEvent.click(await screen.findByText("Büro Dosyaları"));
    fireEvent.click(await screen.findByText("Alt klasör"));
    await screen.findByLabelText("Vekaletname.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Üst klasör" }));
    await screen.findByLabelText("Bilirkişi raporu.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Üst klasör" }));
    expect(await screen.findByText("Şablonlar")).toBeTruthy();
    expect(screen.queryByLabelText("Bilirkişi raporu.pdf")).toBeNull();
  });

  it("search shows files with their folder name and a result can be ticked; clearing returns to the folder", async () => {
    const kayit = { son: [] as SeciliBelge[] };
    ciz(<Kap kayit={kayit} />);
    fireEvent.click(await screen.findByText("Büro Dosyaları"));
    await screen.findByLabelText("Bilirkişi raporu.pdf");
    const kutu = screen.getByLabelText("Belge ara");
    fireEvent.change(kutu, { target: { value: "vekalet" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const sonuc = await screen.findByLabelText("Vekaletname.pdf");
    expect(screen.getAllByText("Alt klasör").length).toBeGreaterThan(0);
    fireEvent.click(sonuc);
    expect(kayit.son).toEqual([{ id: "d3", ad: "Vekaletname.pdf" }]);
    fireEvent.change(kutu, { target: { value: "" } });
    expect(await screen.findByLabelText("Bilirkişi raporu.pdf")).toBeTruthy();
  });

  it("tekli picks one file and closes", async () => {
    const kayit = { son: [] as SeciliBelge[] };
    const kapat = vi.fn();
    ciz(<Kap kayit={kayit} onKapat={kapat} ozellik={{ tekli: true, kokRolu: "uygulama şablonları", baslik: "Şablon seç" }} />);
    fireEvent.click(await screen.findByLabelText("Cevap dilekçesi şablonu.docx"));
    expect(kayit.son).toEqual([{ id: "s1", ad: "Cevap dilekçesi şablonu.docx" }]);
    expect(kapat).toHaveBeenCalledTimes(1);
  });

  it("the limit disables further boxes and says so", async () => {
    ciz(<Kap ozellik={{ azami: 1 }} />);
    fireEvent.click(await screen.findByText("Büro Dosyaları"));
    fireEvent.click(await screen.findByLabelText("Bilirkişi raporu.pdf"));
    expect((screen.getByLabelText("Tanık beyanı.pdf") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Bilirkişi raporu.pdf") as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByText("En çok 1 belge seçilebilir.")).toBeTruthy();
  });

  it("an error from the source is shown in an alert", async () => {
    ciz(<Kap ozellik={{ baslangic: "yok-boyle-klasor" }} />);
    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent?.length).toBeGreaterThan(0);
  });

  it("baslangic opens directly at that folder, also from a Drive link", async () => {
    const k = kaynak();
    ciz(<Kap ozellik={{ baslangic: "https://drive.google.com/drive/folders/alt-klasor-0001" }} />, k);
    await waitFor(() => expect(k.listelenen).toEqual(["alt-klasor-0001"]));
    const k2 = kaynak();
    ciz(<Kap ozellik={{ baslangic: "alt" }} />, k2);
    expect(await screen.findByLabelText("Vekaletname.pdf")).toBeTruthy();
  });

  it("the client select jumps to the client's folder", async () => {
    ciz(<Kap ozellik={{ muvekkiller: [{ ad: "Ayşe Yılmaz", klasor: "mv-klasor" }] }} />);
    await screen.findByText("Büro Dosyaları");
    const sec = screen.getByLabelText("Müvekkil klasörü");
    expect(within(sec).getByText("Müvekkil klasörüne git")).toBeTruthy();
    fireEvent.change(sec, { target: { value: "mv-klasor" } });
    expect(await screen.findByLabelText("Kimlik.pdf")).toBeTruthy();
  });
});
