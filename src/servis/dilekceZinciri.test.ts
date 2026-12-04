import { describe, expect, it } from "vitest";
import type { ModelIstegi, ModelAkisi } from "../oturum/oturum";
import { red, tamam } from "../cekirdek/yanit";
import { ikiAdimliBelgeYaz, planVeOlgulariDogrula, planVeOlguIstemi } from "./dilekceZinciri";

type Cagri = { istek: ModelIstegi; akis: ModelAkisi | undefined };

/** A fake session: answers each call from a list, remembers every request. */
function sahte(yanitlar: ({ metin: string } | { kod: string } | ((c: Cagri) => { metin: string } | { kod: string }))[]) {
  const cagrilar: Cagri[] = [];
  return {
    cagrilar,
    oturum: {
      modelSor: async (istek: ModelIstegi, akis?: ModelAkisi) => {
        cagrilar.push({ istek, akis });
        const y = yanitlar[cagrilar.length - 1];
        const s = typeof y === "function" ? y(cagrilar.at(-1)!) : y;
        if (!s) throw new Error("no answer prepared");
        return "kod" in s ? red(s.kod as never) : tamam({ metin: s.metin, model: "sahte", iz: "iz" });
      },
    },
  };
}

const belge = (id: string, ad: string, metin: string) => ({ id, ad, metin, isaretli: true as const });
const SOZLESME = belge("b1", "Sözleşme.pdf", "Teslim 01.06.2026 tarihinde yapılacaktır. Bedel 120.000,00 TL'dir.");
const IRSALIYE = belge("b2", "İrsaliye.pdf", "Mal 19.06.2026 tarihinde teslim edilmiştir.");
const IHTAR = belge("b3", "Karşı_İhtar.pdf", "Teslimin 01.06.2026 tarihinde süresinde yapıldığını iddia ederiz.");
const BUGUN = "2026-12-01";

const PLAN = "@@PLAN\n@@BELGE_TURU: Alacak dilekçesi\n@@MUHATAP: İstanbul 3. Asliye Ticaret Mahkemesi\n@@TARAF_ROLU: Davacı müvekkil, gecikme cezası alacağı\n@@BOLUMLER: Açıklamalar, Hukuki sebepler, Deliller, Sonuç\n@@KORUYUCU_KAYITLAR: Fazlaya ilişkin haklar saklıdır\n@@SEKIL_SARTLARI: yok";
const OLGU = (tarih: string, olgu: string, kaynak: string, karsi = "hayır") => `@@OLGU\n@@TARIH: ${tarih}\n@@OLGU: ${olgu}\n@@KAYNAK: ${kaynak}\n@@KARSI_IDDIA: ${karsi}`;

describe("planVeOlgulariDogrula: the program's own check between the two steps (X8)", () => {
  it("reads the plan and the facts from @@ records", () => {
    const { plan, olgular } = planVeOlgulariDogrula(`${PLAN}\n${OLGU("01.06.2026", "Teslim tarihi sözleşmede 01.06.2026", "Sözleşme.pdf")}\n${OLGU("19.06.2026", "Mal 19.06.2026 teslim edildi", "İrsaliye.pdf")}`, { belgeler: [SOZLESME, IRSALIYE], soru: "Gecikme cezası dilekçesi yaz", bugun: BUGUN });
    expect(plan?.belgeTuru).toBe("Alacak dilekçesi");
    expect(plan?.muhatap).toContain("Asliye Ticaret");
    expect(plan?.sekilSartlari).toBe("yok");
    expect(olgular.map((o) => [o.tarih, o.kaynak])).toEqual([["01.06.2026", "Sözleşme.pdf"], ["19.06.2026", "İrsaliye.pdf"]]);
  });

  it("an unverified date, amount or rate becomes a gap before step 2 sees it; a verified one stays", () => {
    const ham = `${PLAN}\n${OLGU("belirsiz", "Mal 19.06.2026 teslim edildi; ceza 25.06.2026 tarihinde doğdu, 75.000 TL ve %5 oranında", "İrsaliye.pdf")}\n${OLGU("01.06.2026", "Bedel 120.000,00 TL", "Sözleşme.pdf")}`;
    const { olgular } = planVeOlgulariDogrula(ham, { belgeler: [SOZLESME, IRSALIYE], soru: "Gecikme cezası yaz", bugun: BUGUN });
    const ilk = olgular[0]?.olgu ?? "";
    expect(ilk).toContain("19.06.2026");
    expect(ilk).not.toContain("25.06.2026");
    expect(ilk).not.toContain("75.000");
    expect(ilk).not.toContain("%5");
    expect(ilk).toContain("[DOLDURULACAK: doğrulanamayan tarih]");
    expect(ilk).toContain("[DOLDURULACAK: doğrulanamayan tutar]");
    expect(ilk).toContain("[DOLDURULACAK: doğrulanamayan oran]");
    expect(olgular[1]?.olgu).toBe("Bedel 120.000,00 TL");
  });

  it("a date from the lawyer's own question or today's date counts as verified; with no source holding any date, every date is a gap", () => {
    const ham = OLGU("belirsiz", "İhtar 05.05.2026 tarihli, bugün 01.12.2026", "Soru");
    expect(planVeOlgulariDogrula(ham, { belgeler: [], soru: "05.05.2026 tarihli ihtarı dikkate al", bugun: BUGUN }).olgular[0]?.olgu).toBe("İhtar 05.05.2026 tarihli, bugün 01.12.2026");
    expect(planVeOlgulariDogrula(ham, { belgeler: [], soru: "dilekçe yaz", bugun: BUGUN }).olgular[0]?.olgu).toBe("İhtar [DOLDURULACAK: doğrulanamayan tarih] tarihli, bugün 01.12.2026");
  });

  it("the other side's claim stays marked as such", () => {
    const { olgular } = planVeOlgulariDogrula(OLGU("01.06.2026", "Teslim süresinde yapıldı", "Karşı_İhtar.pdf", "evet"), { belgeler: [IHTAR], soru: "x", bugun: BUGUN });
    expect(olgular[0]?.karsiIddia).toBe(true);
  });

  it("an answer that cannot be read gives no plan and no facts", () => {
    expect(planVeOlgulariDogrula("Üzgünüm, bunu yapamam.", { belgeler: [], soru: "x", bugun: BUGUN })).toEqual({ plan: null, olgular: [] });
  });
});

describe("ikiAdimliBelgeYaz: two calls, and the four ways it can go wrong (X8)", () => {
  const taban = { soru: "Gecikme cezası alacağı için dava dilekçesi yaz", belgeler: [SOZLESME, IRSALIYE, IHTAR] };

  it("works: step 1 is structured and one shot, step 2 is the paper from the checked plan and every ticked document, the heaviest first (E24)", async () => {
    const s = sahte([{ metin: `${PLAN}\n${OLGU("01.06.2026", "Sözleşmeye göre teslim 01.06.2026", "Sözleşme.pdf")}\n${OLGU("19.06.2026", "İrsaliyeye göre mal 19.06.2026 teslim", "İrsaliye.pdf")}\n${OLGU("01.06.2026", "Teslim süresinde yapıldı", "Karşı_İhtar.pdf", "evet")}` }, { metin: "DAVA DİLEKÇESİ\nTeslim 19.06.2026'da yapılmıştır." }]);
    const asamalar: string[] = [];
    const y = await ikiAdimliBelgeYaz(s.oturum, { ...taban, belgeler: [belge("n1", "Makbuz.pdf", "x"), belge("n2", "Gerekçeli karar.pdf", "y"), belge("n3", "Dava dilekçesi.udf", "z"), belge("n4", "Fatura.pdf", "w")] }, BUGUN, { asama: (a) => asamalar.push(a) });
    expect(y.ok).toBe(true);
    expect(s.cagrilar).toHaveLength(2);
    const [bir, iki] = [s.cagrilar[0]!.istek, s.cagrilar[1]!.istek];
    expect(bir).toMatchObject({ is: "yaz", kip: "yapili", tekAtim: true });
    expect(bir.soru).toContain("@@PLAN");
    expect(bir.soru).toContain("@@OLGU");
    expect(bir.soru).toContain("TBK m. 583");
    expect(iki).toMatchObject({ is: "yaz", kip: "belge" });
    expect(iki.soru).toContain(taban.soru);
    // D7: highest legal weight first; nothing the lawyer ticked is left out of the paper's own call
    expect(iki.belgeler.map((b) => b.ad)).toEqual(["Gerekçeli karar.pdf", "Dava dilekçesi.udf", "Makbuz.pdf", "Fatura.pdf"]);
    expect(iki.acikBelge?.metin).toContain("Belge türü: Alacak dilekçesi");
    expect(asamalar).toEqual(["1/2 Olgular çıkarılıyor…", "2/2 Taslak yazılıyor…"]);
  });

  it("E24: both delivery dates and their sources reach step 2, the other side's claim is marked, and the rate nobody gave is a gap", async () => {
    const s = sahte([{ metin: `${PLAN}\n${OLGU("01.06.2026", "Sözleşmede teslim günü 01.06.2026", "Sözleşme.pdf")}\n${OLGU("19.06.2026", "Mal 19.06.2026 teslim edildi; günlük %3 ceza", "İrsaliye.pdf")}\n${OLGU("01.06.2026", "Teslim süresinde yapıldı", "Karşı_İhtar.pdf", "evet")}` }, { metin: "taslak" }]);
    await ikiAdimliBelgeYaz(s.oturum, taban, BUGUN);
    const acik = s.cagrilar[1]!.istek.acikBelge?.metin ?? "";
    expect(acik).toContain("01.06.2026");
    expect(acik).toContain("19.06.2026");
    expect(acik).toContain("İrsaliye.pdf");
    expect(acik).toContain("Karşı taraf iddiası");
    expect(acik).not.toContain("%3");
    expect(acik).toContain("[DOLDURULACAK: doğrulanamayan oran]");
  });

  it("E25 and E26: an unusual paper's form conditions and protective clauses travel from the plan to step 2, and a cap nobody gave stays a gap", async () => {
    const plan = "@@PLAN\n@@BELGE_TURU: Müteselsil kefalet metni\n@@MUHATAP: Kiraya veren\n@@TARAF_ROLU: Müvekkil kefil\n@@BOLUMLER: Taraflar, Kefaletin kapsamı\n@@KORUYUCU_KAYITLAR: Fazlaya ilişkin haklar saklıdır\n@@SEKIL_SARTLARI: TBK m. 583: azami sorumluluk tutarı, tarih ve müteselsil kefil ibaresi kefilin kendi el yazısıyla";
    const s = sahte([{ metin: `${plan}\n${OLGU("belirsiz", "Azami sorumluluk 500.000 TL", "Dosya bilgileri")}` }, { metin: "KEFALET\nAzami tutar: [DOLDURULACAK: azami sorumluluk tutarı]" }]);
    const y = await ikiAdimliBelgeYaz(s.oturum, { soru: "Müteselsil kefalet metni yaz", belgeler: [] }, BUGUN);
    expect(y.ok).toBe(true);
    const acik = s.cagrilar[1]!.istek.acikBelge?.metin ?? "";
    expect(acik).toContain("Şekil şartları: TBK m. 583");
    expect(acik).toContain("el yazısıyla");
    expect(acik).toContain("Fazlaya ilişkin haklar saklıdır");
    expect(acik).not.toContain("500.000");
    expect(acik).toContain("[DOLDURULACAK: doğrulanamayan tutar]");
  });

  it("16-K1-13b: step 1 asks for medium effort and step 2 for high; a fixed effort wins for both", async () => {
    const yanitlar = () => [{ metin: `${PLAN}\n${OLGU("01.06.2026", "x", "Sözleşme.pdf")}` }, { metin: "ikinci" }];
    const a = sahte(yanitlar());
    await ikiAdimliBelgeYaz(a.oturum, taban, BUGUN);
    expect(a.cagrilar.map((c) => c.istek.efor)).toEqual(["medium", "high"]);
    const b = sahte(yanitlar());
    await ikiAdimliBelgeYaz(b.oturum, { ...taban, efor: "low" }, BUGUN);
    expect(b.cagrilar.map((c) => c.istek.efor)).toEqual(["low", "low"]);
  });

  it("case 1: step 1 fails: its error is returned and nothing else runs", async () => {
    const s = sahte([{ kod: "claude_limit" }, { metin: "ikinci" }]);
    const y = await ikiAdimliBelgeYaz(s.oturum, taban, BUGUN);
    expect(y).toEqual({ ok: false, kod: "claude_limit" });
    expect(s.cagrilar).toHaveLength(1);
  });

  it("case 2: step 1 cannot be read: one ordinary call is made instead, with no plan and no half-made facts", async () => {
    const s = sahte([{ metin: "Üzgünüm, bunu yapamam." }, { metin: "Tek adımda yazılan taslak" }]);
    const asamalar: string[] = [];
    const y = await ikiAdimliBelgeYaz(s.oturum, { ...taban, konusma: "Avukat: merhaba" }, BUGUN, { asama: (a) => asamalar.push(a) });
    expect(y).toMatchObject({ ok: true, deger: { metin: "Tek adımda yazılan taslak" } });
    expect(s.cagrilar).toHaveLength(2);
    const duz = s.cagrilar[1]!.istek;
    expect(duz.is).toBe("yaz");
    expect(duz.kip).toBeUndefined();
    expect(duz.tekAtim).toBeUndefined();
    expect(duz.acikBelge).toBeUndefined();
    expect(duz.soru).toBe(taban.soru);
    expect(duz.belgeler).toHaveLength(3);
    expect(duz.konusma).toBe("Avukat: merhaba");
    expect(asamalar.at(-1)).toBe("Tek adımda yazılıyor…");
  });

  it("case 3: Durdur between the steps: step 2 never starts", async () => {
    const dur = new AbortController();
    const s = sahte([() => (void dur.abort(), { metin: `${PLAN}\n${OLGU("01.06.2026", "x", "y")}` }), { metin: "ikinci" }]);
    const y = await ikiAdimliBelgeYaz(s.oturum, taban, BUGUN, { sinyal: dur.signal });
    expect(y).toEqual({ ok: false, kod: "claude_durduruldu" });
    expect(s.cagrilar).toHaveLength(1);
    expect(s.cagrilar[0]!.akis?.sinyal).toBe(dur.signal);
  });

  it("case 4 is the gap test above; step 1 is never streamed into the answer, step 2 is", async () => {
    const s = sahte([{ metin: `${PLAN}\n${OLGU("01.06.2026", "x", "Sözleşme.pdf")}` }, { metin: "ikinci" }]);
    const parcalar: string[] = [];
    await ikiAdimliBelgeYaz(s.oturum, taban, BUGUN, { parca: (p) => parcalar.push(p) });
    expect(s.cagrilar[0]!.akis?.parca).toBeUndefined();
    expect(s.cagrilar[1]!.akis?.parca).toBeDefined();
  });

  it("the request's other fields (masking, budget, conversation, the lawyer's own open draft) go on to both steps", async () => {
    const s = sahte([{ metin: `${PLAN}\n${OLGU("01.06.2026", "x", "Sözleşme.pdf")}` }, { metin: "ikinci" }]);
    await ikiAdimliBelgeYaz(s.oturum, { ...taban, adlariGizle: true, butce: { toplam: 100_000, her: 50_000 }, konusma: "Avukat: Merhaba", acikBelge: { ad: "Taslak", metin: "Avukatın yarım taslağı" }, belgeNotlari: ["Not bir"] }, BUGUN);
    for (const c of s.cagrilar) {
      expect(c.istek.adlariGizle).toBe(true);
      expect(c.istek.butce).toEqual({ toplam: 100_000, her: 50_000 });
    }
    expect(s.cagrilar[1]!.istek.konusma).toBe("Avukat: Merhaba");
    expect(s.cagrilar[1]!.istek.belgeNotlari).toEqual(["Not bir"]);
    expect(s.cagrilar[1]!.istek.acikBelge?.metin).toContain("Avukatın yarım taslağı");
  });
});

describe("planVeOlguIstemi", () => {
  it("asks for one plan and a record per fact, names the form conditions and carries the lawyer's words", () => {
    const q = planVeOlguIstemi("Sulh teklifi yaz");
    expect(q).toContain("Sulh teklifi yaz");
    expect(q).toContain("@@PLAN");
    expect(q).toContain("@@OLGU");
    expect(q).toContain("@@SEKIL_SARTLARI");
  });
});
