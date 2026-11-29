// Cases the audit of 27.11.2026 showed to give a confident wrong answer. Until a lawyer has signed the full rule, the tool
// shows no result for them (owner's decision, 28.11.2026). Each pair: the risky case is refused, the neighbouring one still answers.
import { describe, expect, it } from "vitest";
import type { Hesap } from "../isCezaKit";
import { mahsupTanim, infazTarihleriTanim, tekerrurTanim } from "../ceza/infaz";
import { ertelemeTanim } from "../ceza/erteleme";
import { davaZamanasimiTanim } from "../ceza/zamanasimi";
import { mirasTanim, sakliPayTanim } from "../aile/miras";
import { kiraArtisiTanim } from "../kira/kira";
import { kidemTanim } from "../is/kidem";
import { sermayeGiderTanim } from "../ticaret/ticaret";

const red = (h: Hesap, parca: RegExp): void => {
  expect(h.ok, JSON.stringify(h)).toBe(false);
  if (!h.ok) expect(h.metin).toMatch(parca);
};
const olur = (h: Hesap): void => expect(h.ok, h.ok ? "" : h.metin).toBe(true);

describe("sonuç gösterilmeyen durumlar", () => {
  it("F23: ikinci defa tekerrür, 04.06.2025 öncesi ya da tarihi bilinmeyen suç", () => {
    const g = { tur: "sureli", ceza: "6 yıl", baslangic: "2026-03-01", grup: "tekerrur2", ds: "1" };
    red(infazTarihleriTanim.hesapla({ ...g, sucTarihi: "2025-06-03" }), /İkinci defa tekerrür/);
    red(infazTarihleriTanim.hesapla(g), /İkinci defa tekerrür/);
    olur(infazTarihleriTanim.hesapla({ ...g, sucTarihi: "2025-06-04" }));
    olur(infazTarihleriTanim.hesapla({ ...g, grup: "tekerrur", sucTarihi: "2024-01-01" }));
  });

  it("F01: mahsup ev hapsi sorulur; varsa sonuç yok", () => {
    const g = { donemler: "12.03.2024 - 20.09.2024", hapis: "3 yıl" };
    red(mahsupTanim.hesapla(g), /Ev hapsi/);
    red(mahsupTanim.hesapla({ ...g, evHapsi: "var" }), /bire bir/);
    olur(mahsupTanim.hesapla({ ...g, evHapsi: "yok" }));
  });

  it("HAGB: çocukta üç yıl, yetişkinde beş yıl ve taksitli giderimde koşullu değerlendirme", () => {
    const g = { ceza: "1 yıl", kanaat: "evet", zarar: "evet", tarih: "2026-07-31" };
    for (const [yas, denetim] of [["17", 3], ["18", 5]] as const) {
      const sonuc = ertelemeTanim.hesapla({ ...g, yas });
      expect(sonuc.ok && sonuc.deger).toMatchObject({ hagb: 1, hagbDenetimYili: denetim });
    }
    const taksit = ertelemeTanim.hesapla({ ...g, yas: "17", zarar: "", taksit: "evet" });
    expect(taksit.ok && taksit.deger).toMatchObject({ hagb: 0, hagbKosullu: 1, hagbDenetimYili: 3 });
    red(ertelemeTanim.hesapla({ ...g, yas: "11" }), /sorumluluğu/);
    red(ertelemeTanim.hesapla({ ...g, yas: "12" }), /sorumluluğu/);
    olur(ertelemeTanim.hesapla({ ...g, yas: "12", sorumluluk: "evet" }));
    red(ertelemeTanim.hesapla({ ...g, yas: "30", tarih: "2026-07-30" }), /31.07.2026/);
    const engel = ertelemeTanim.hesapla({ ...g, yas: "17", denetimEngeli: "evet", taksit: "evet" });
    expect(engel.ok && engel.deger).toMatchObject({ hagb: 0, hagbKosullu: 0 });
  });

  it("F03: yabancı mahkeme hükmünde tekerrür sonucu yok", () => {
    const g = { kesinlesme: "2020-01-01", yeniSuc: "2021-01-01", yas: "30", ayniTur: "evet" };
    red(tekerrurTanim.hesapla({ ...g, yabanci: "evet" }), /Yabancı mahkeme/);
    olur(tekerrurTanim.hesapla({ ...g, yabanci: "hayir" }));
  });

  it("N-11: zamanaşımı dolduktan sonraki kesilme", () => {
    const g = { baslangic: "2010-01-01", cins: "sureli", ust: "3 yıl", yas: "yok" };
    red(davaZamanasimiTanim.hesapla({ ...g, kesilmeler: "01.02.2019" }), /dolduktan sonra/);
    // second interruption after the period that the first one restarted
    red(davaZamanasimiTanim.hesapla({ ...g, kesilmeler: "01.06.2016\n01.09.2025" }), /dolduktan sonra/);
    olur(davaZamanasimiTanim.hesapla({ ...g, kesilmeler: "01.06.2016" }));
    olur(davaZamanasimiTanim.hesapla(g));
  });

  it("F04: üçüncü zümrede amca, hala, dayı, teyze sorulmadığı için sonuç yok", () => {
    const yok = { es: "hayir", altsoy: "0", anne: "olu-yok", baba: "olu-yok" };
    red(mirasTanim.hesapla(yok), /amca/i);
    red(mirasTanim.hesapla({ ...yok, es: "evet" }), /amca/i);
    red(mirasTanim.hesapla({ ...yok, buyukAnne: "1", buyukBaba: "2" }), /amca/i);
    red(sakliPayTanim.hesapla({ ...yok, es: "evet", tereke: "1.000.000,00", tasarruf: "0,00" }), /amca/i);
    olur(mirasTanim.hesapla({ ...yok, buyukAnne: "2", buyukBaba: "2" }));
    olur(mirasTanim.hesapla({ ...yok, altsoy: "2" }));
    olur(mirasTanim.hesapla({ ...yok, anne: "sag" }));
  });

  it("F07: %25 sınırı döneminde sınırı aşan artış, konutta sonuç yok", () => {
    const g = { mevcut: "10.000,00", yenileme: "2023-03-01", tufe: "54" };
    red(kiraArtisiTanim.hesapla(g), /türünü seçin/);
    expect(kiraArtisiTanim.hesapla({ ...g, kiraTuru: "konut" })).toMatchObject({ ok: true, deger: { yeni: 1_250_000 } });
    olur(kiraArtisiTanim.hesapla({ ...g, kiraTuru: "diger" }));
    olur(kiraArtisiTanim.hesapla({ ...g, sozlesme: "20" }));
    olur(kiraArtisiTanim.hesapla({ ...g, yenileme: "2025-03-01" }));
  });

  it("F08: güncel tavan dönemi dışındaki çıkış, tavan onaylanmadan sonuç vermez", () => {
    const g = { giris: "2020-01-01", cikis: "2025-10-01", aylik: "100.000,00", tavan: "73.729,87", damga: "0,759" };
    red(kidemTanim.hesapla(g), /tavan/i);
    olur(kidemTanim.hesapla({ ...g, tavanOnay: "evet" }));
    olur(kidemTanim.hesapla({ ...g, cikis: "2026-07-01" }));
    red(kidemTanim.hesapla({ ...g, cikis: "2027-01-01" }), /tavan/i);
  });

  it("F34: sermaye artırımında damga vergisi istisnası sorulmadan sonuç yok", () => {
    const g = { artirim: "1.000.000,00", damga: "0,948", rekabet: "0,04", sicil: "1.000,00", ilan: "1.000,00", diger: "0,00" };
    red(sermayeGiderTanim.hesapla(g), /istisna/i);
    olur(sermayeGiderTanim.hesapla({ ...g, damga: "0" }));
  });
});
