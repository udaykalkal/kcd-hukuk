import { afterEach, describe, expect, it, vi } from "vitest";
import { belgeIstegi } from "./belgeIstegi";

afterEach(() => {
  vi.unstubAllGlobals();
});

const ORTAK = { simdi: "23.11.2026 10:00", kim: "oturum", onay: false, deneme: false };

describe("belgeIstegi", () => {
  it("asks before continuing from case facts alone", () => {
    const sonuc = belgeIstegi({ ...ORTAK, is: "cevap", soru: "Ne aşamada?", belgeler: [] });
    expect(sonuc).toEqual({ durum: "sor", cumle: "Hiç belge seçilmedi. Yalnız dosya bilgileriyle yanıtlansın mı?" });
  });

  it("prepares a valid payload and does not call the network", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const sonuc = belgeIstegi({
      ...ORTAK,
      is: "yaz",
      soru: "Kısa talimat",
      onay: true,
      belgeler: [{ id: "d1", ad: "Tarama.pdf", metin: "", isaretli: false }],
      dosya: { kayitNo: "D-0118", konu: "numara 12345678901" },
      alintilar: ["bu alıntı kısa"],
    });
    expect(sonuc.durum).toBe("hazir");
    if (sonuc.durum !== "hazir") return;
    expect(sonuc.iz).toContain("yaz");
    expect(sonuc.iz).toContain("0 belge");
    expect(sonuc.iz).toContain("11 haneli no gizlendi: 1");
    expect(sonuc.kapsam).toContain("Seçilmeyen: 1");
    expect(sonuc.alintilar[0]?.sonuc).toBe("dogrulanamadi");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("leaves an unticked file and a scan out of the payload", () => {
    const sonuc = belgeIstegi({
      ...ORTAK,
      is: "rapor",
      soru: "Özetle",
      onay: true,
      belgeler: [
        { id: "a", ad: "Okunan.pdf", metin: "Zararı  12.500 TL olarak tespit edilmiştir ve devam eder.", isaretli: true },
        { id: "b", ad: "Tarama.pdf", metin: "görüntü", isaretli: true, okunamadi: true },
        { id: "c", ad: "Kapali.pdf", metin: "gizli", isaretli: false },
      ],
      alintilar: ["zararı 12.500 TL olarak tespit"],
    });
    expect(sonuc.durum).toBe("hazir");
    if (sonuc.durum !== "hazir") return;
    expect(sonuc.iz).toContain("1 belge");
    expect(sonuc.kapsam).toContain("Okunamadı: Tarama.pdf");
    expect(sonuc.kapsam).toContain("Seçilmeyen: 1");
    expect(sonuc.alintilar[0]?.sonuc).toBe("dogrulandi");
  });

  it("refuses the trial line before any preparation is posted", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const sonuc = belgeIstegi({ ...ORTAK, is: "cevap", soru: "Bir cümle", deneme: true, belgeler: [], dosya: { kayitNo: "D-0118" } });
    expect(sonuc).toEqual({ durum: "red", kod: "deneme_yasak" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
