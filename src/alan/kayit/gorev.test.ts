import { describe, expect, it } from "vitest";
import { gorevDuzenle, gorevEkle, gorevGeriAl, gorevSil, gorevTamamla } from "./gorev";
import { kayitNo } from "./kural";
import { gorevListesi } from "./sorgular";
import { ETIKET, SIMDI, depo, gDepo, plan, red, adimEkle } from "./sabit.test";

describe("gorevEkle", () => {
  it("dosyalı dilekçe görevini açar ve kirli işaretler", () => {
    const p = plan(
      gorevEkle(gDepo(), { komutId: "k1", is: "Cevap dilekçesi", dosya: "D-0118", son: "2026-11-30", saat: "10:00", tur: "Dilekçe" }, SIMDI, "AY"),
    );
    expect(p.at).toBe("2026-11-23 10:00");
    expect(p.ad).toBe("gorevEkle");
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0013-k7"]);
    expect(p.adimlar).toHaveLength(1);
    const d = adimEkle(p).degerler;
    expect(adimEkle(p).kayitNo).toBe("G-0013-k7");
    expect(adimEkle(p).sekme.ad).toBe("GOREVLER");
    expect(d).toMatchObject({
      "KCD NO": "G-0013-k7",
      DURUM: "Açık",
      "SON TARİH": "2026-11-30",
      SAAT: "10:00",
      GÖREV: "Cevap dilekçesi",
      DOSYA: ETIKET,
      "DOSYA NO": "D-0118",
      "MÜVEKKİL NO": "M-0007",
      SORUMLU: "AY",
      ATAYAN: "AY",
      OLUŞTURMA: "2026-11-23",
      KAYNAK: "uygulama",
      TÜR: "Dilekçe",
    });
    expect(d.NOT).toBeUndefined();
    expect(d["SON GÜNCELLEME"]).toBeUndefined();
  });

  it("dosyasız ve tarihsiz görev kirli bırakmaz", () => {
    const p = plan(gorevEkle(gDepo(), { komutId: "k", is: "Kırtasiye al" }, SIMDI, "AY"));
    const d = adimEkle(p).degerler;
    expect(adimEkle(p).kayitNo).toBe("G-0013-k7");
    expect(d["DOSYA NO"]).toBeNull();
    expect(d["SON TARİH"]).toBeNull();
    expect(d.DOSYA).toBeNull();
    expect(p.kirli).toEqual([]);
  });

  it("boş işi reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "" }, SIMDI, "AY"), "zorunlu_alan", "is");
  });

  it("olmayan dosyayı reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", dosya: "D-0999" }, SIMDI, "AY"), "kayit_yok", "dosya");
  });

  it("olmayan günü reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", son: "2026-11-31" }, SIMDI, "AY"), "gecersiz_tarih", "son");
  });

  it("saat biçimini reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", son: "2026-11-30", saat: "25:00" }, SIMDI, "AY"), "gecersiz_saat", "saat");
  });

  it("saati tarihsiz kabul etmez", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", saat: "10:00" }, SIMDI, "AY"), "zorunlu_alan", "son");
  });

  it("bitişi sondan önce reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", son: "2026-11-30", bitis: "2026-11-29" }, SIMDI, "AY"), "gecersiz_tarih", "bitis");
  });

  it("ekipte olmayan sorumluyu reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", sorumlu: "ZZ" }, SIMDI, "AY"), "gecersiz_secim", "sorumlu");
  });

  it("toplantıyı görev komutundan reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", tur: "Toplantı" }, SIMDI, "AY"), "toplanti_komutu");
  });

  it("11 haneli kimliği reddeder", () => {
    red(gorevEkle(depo(), { komutId: "k", is: "X", not: "TC 12345678901" }, SIMDI, "AY"), "tc_kimlik_yasak", "not");
  });

  it("kapanmış dosyaya görev yazılmasına izin verir", () => {
    const p = plan(gorevEkle(gDepo(), { komutId: "k", is: "Arşive kaldır", dosya: "D-0120" }, SIMDI, "AY"));
    expect(adimEkle(p).degerler["DOSYA NO"]).toBe("D-0120");
  });

  it("silinenler numarasını yeniden vermez", () => {
    const p = plan(gorevEkle(depo({ emekli: ["G-0013-k7"] }), { komutId: "k", is: "Yeni iş" }, SIMDI, "AY"));
    expect(adimEkle(p).kayitNo).toBe("G-0014-k7");
  });

  it("tavanın altındaki numarayı vermez", () => {
    const p = plan(gorevEkle(depo({ tavan: { G: 20 } }), { komutId: "k", is: "Yeni iş" }, SIMDI, "AY"));
    expect(adimEkle(p).kayitNo).toBe("G-0021-k7");
  });
});

describe("gorevDuzenle", () => {
  it("sorumlusu ekip listesinde olmayan eski bir görevin başka alanı düzeltilir; sorumlu hücresine dokunulmaz", () => {
    const eski = depo({ ekip: [{ kisa: "GCB", aktif: true }] });
    const p = plan(gorevDuzenle(eski, { komutId: "k", gorev: "G-0040-k2", alanlar: { son: "2026-11-26" } }, SIMDI, "GCB"));
    expect(p.adimlar[0]).toMatchObject({ tur: "yaz", hucreler: [{ alan: "SON TARİH", sonra: "2026-11-26" }] });
    red(gorevDuzenle(eski, { komutId: "k", gorev: "G-0040-k2", alanlar: { sorumlu: "ZZ" } }, SIMDI, "GCB"), "gecersiz_secim", "sorumlu");
  });

  it("son tarihi değiştirir", () => {
    const p = plan(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { son: "2026-11-26" } }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({
      tur: "yaz",
      hucreler: [{ alan: "SON TARİH", once: "2026-11-24", sonra: "2026-11-26" }],
    });
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0040-k2"]);
  });

  it("dosyayı değiştirince etiketi yazar, aynı müvekkili yazmaz", () => {
    const p = plan(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { dosya: "D-0132" } }, SIMDI, "AY"));
    const y = p.adimlar[0];
    expect(y?.tur).toBe("yaz");
    if (y?.tur !== "yaz") return;
    expect(y.hucreler).toEqual([
      { alan: "DOSYA NO", once: "D-0118", sonra: "D-0132" },
      { alan: "DOSYA", once: ETIKET, sonra: null },
    ]);
  });

  it("durumu buradan değiştirmez", () => {
    red(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { durum: "İptal" } }, SIMDI, "AY"), "alan_salt_okunur", "durum");
  });

  it("boş işi reddeder", () => {
    red(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { is: "" } }, SIMDI, "AY"), "zorunlu_alan", "is");
  });

  it("boşaltılan son gün ve saat hücreye boş metin olarak yazılır (null Sheets'te atlanır)", () => {
    const p = plan(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { son: "" } }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({ tur: "yaz", hucreler: [{ alan: "SON TARİH", once: "2026-11-24", sonra: "" }] });
  });

  it("aynı değeri reddeder", () => {
    red(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { son: "2026-11-24" } }, SIMDI, "AY"), "degisiklik_yok");
  });

  it("noktalı saati reddeder", () => {
    red(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0040-k2", alanlar: { saat: "9.30" } }, SIMDI, "AY"), "gecersiz_saat", "saat");
  });

  it("olmayan görevi reddeder", () => {
    red(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0999-k2", alanlar: { not: "x" } }, SIMDI, "AY"), "kayit_yok");
  });

  it("tamamlanmış görevin notunu düzeltir", () => {
    const p = plan(gorevDuzenle(depo(), { komutId: "k", gorev: "G-0041-k2", alanlar: { not: "x" } }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({ hucreler: [{ alan: "NOT", once: null, sonra: "x" }] });
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0041-k2"]);
  });
});

describe("gorevTamamla", () => {
  it("açık görevi bugün tamamlar", () => {
    const p = plan(gorevTamamla(depo(), { komutId: "k", gorev: "G-0040-k2" }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({
      hucreler: [
        { alan: "DURUM", once: "Açık", sonra: "Tamamlandı" },
        { alan: "TAMAMLANMA", once: null, sonra: "2026-11-23" },
      ],
    });
    expect(p.kirli).toHaveLength(1);
  });

  it("tamamlanmışı reddeder", () => {
    red(gorevTamamla(depo(), { komutId: "k", gorev: "G-0041-k2" }, SIMDI, "AY"), "zaten_tamam");
  });

  it("olmayanı reddeder", () => {
    red(gorevTamamla(depo(), { komutId: "k", gorev: "G-0999-k2" }, SIMDI, "AY"), "kayit_yok");
  });

  it("elle yazılmış tamamlanma gününün üstüne bugünü yazar", () => {
    const temel = depo();
    const p = plan(
      gorevTamamla(
        depo({
          gorevler: [...temel.gorevler, { kayitNo: kayitNo("G-0042-k2"), is: "Elle", durum: "Açık", tamamlanma: "2026-10-01", sorumlu: "AY" }],
        }),
        { komutId: "k", gorev: "G-0042-k2" },
        SIMDI,
        "AY",
      ),
    );
    expect(p.adimlar[0]).toMatchObject({ hucreler: expect.arrayContaining([{ alan: "TAMAMLANMA", once: "2026-10-01", sonra: "2026-11-23" }]) });
  });

  it("iptal ve Tamam eşanlamlısını yeniden tamamlamaz", () => {
    const temel = depo();
    const ortak = { is: "X", dosyaNo: "D-0118", sorumlu: "AY" };
    red(
      gorevTamamla(
        depo({ gorevler: [...temel.gorevler, { ...ortak, kayitNo: kayitNo("G-0043-k2"), durum: "İptal" }] }),
        { komutId: "k", gorev: "G-0043-k2" },
        SIMDI,
        "AY",
      ),
      "zaten_tamam",
    );
    red(
      gorevTamamla(
        depo({ gorevler: [...temel.gorevler, { ...ortak, kayitNo: kayitNo("G-0044-k2"), durum: "Tamam" }] }),
        { komutId: "k", gorev: "G-0044-k2" },
        SIMDI,
        "AY",
      ),
      "zaten_tamam",
    );
  });
});

describe("gorevSil", () => {
  it("nedeniyle silinenlere kaldırır", () => {
    const p = plan(gorevSil(depo(), { komutId: "k", gorev: "G-0040-k2", neden: "Gerek kalmadı" }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler", neden: "Gerek kalmadı" });
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0040-k2"]);
    expect("surum" in p).toBe(false);
  });

  it("boş nedeni reddeder", () => {
    red(gorevSil(depo(), { komutId: "k", gorev: "G-0040-k2", neden: "" }, SIMDI, "AY"), "zorunlu_alan", "neden");
  });

  it("olmayanı reddeder", () => {
    red(gorevSil(depo(), { komutId: "k", gorev: "G-0999-k2", neden: "x" }, SIMDI, "AY"), "kayit_yok");
  });

  it("tamamlanmış görevi siler", () => {
    const p = plan(gorevSil(depo(), { komutId: "k", gorev: "G-0041-k2", neden: "Yanlış" }, SIMDI, "AY"));
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0041-k2"]);
  });
});

describe("gorevGeriAl", () => {
  it("tamamlanmış görevi açığa döndürür ve tamamlanma gününü siler", () => {
    const temel = depo();
    const p = plan(
      gorevGeriAl(
        depo({ gorevler: [...temel.gorevler, { kayitNo: kayitNo("G-0044-k2"), is: "Bitti", durum: "Tamamlandı", tamamlanma: "2026-11-20", sorumlu: "AY" }] }),
        { komutId: "k", gorev: "G-0044-k2" },
        SIMDI,
        "AY",
      ),
    );
    expect(p.ad).toBe("gorevGeriAl");
    expect(p.adimlar[0]).toMatchObject({
      tur: "yaz",
      hucreler: [
        { alan: "DURUM", once: "Tamamlandı", sonra: "Açık" },
        { alan: "TAMAMLANMA", once: "2026-11-20", sonra: "" },
      ],
    });
  });

  it("açık görevde değişecek bir şey yok der", () => {
    red(gorevGeriAl(depo(), { komutId: "k", gorev: "G-0040-k2" }, SIMDI, "AY"), "degisiklik_yok");
  });

  it("iptal edilmişi açmaz", () => {
    const temel = depo();
    red(gorevGeriAl(depo({ gorevler: [...temel.gorevler, { kayitNo: kayitNo("G-0045-k2"), is: "X", durum: "İptal", sorumlu: "AY" }] }), { komutId: "k", gorev: "G-0045-k2" }, SIMDI, "AY"), "degisiklik_yok");
  });

  it("olmayanı reddeder", () => {
    red(gorevGeriAl(depo(), { komutId: "k", gorev: "G-0999-k2" }, SIMDI, "AY"), "kayit_yok");
  });
});

describe("silinmiş görev", () => {
  it("SİLİNENLER'de olan görev üzerinde hiçbir komut çalışmaz", () => {
    const d = depo({ emekli: ["G-0040-k2"] });
    red(gorevTamamla(d, { komutId: "k", gorev: "G-0040-k2" }, SIMDI, "AY"), "kayit_yok");
    red(gorevDuzenle(d, { komutId: "k", gorev: "G-0040-k2", alanlar: { is: "Y" } }, SIMDI, "AY"), "kayit_yok");
    red(gorevSil(d, { komutId: "k", gorev: "G-0040-k2", neden: "x" }, SIMDI, "AY"), "kayit_yok");
  });
});

describe("toplantı satırı görev komutlarıyla düzenlenir, tamamlanır, kaldırılır", () => {
  it("toplantının günü ve saati gorevDuzenle ile değişir; yapıldı ve kaldırma görevinkiyle aynıdır", () => {
    const temel = depo();
    const d = depo({ gorevler: [...temel.gorevler, { kayitNo: kayitNo("G-0046-k2"), is: "Müvekkille toplantı", durum: "Açık", son: "2026-11-25", saat: "10:00", tur: "Toplantı", sorumlu: "AY" }] });
    const p = plan(gorevDuzenle(d, { komutId: "k", gorev: "G-0046-k2", alanlar: { son: "2026-11-26", saat: "11:30" } }, SIMDI, "AY"));
    expect(p.adimlar[0]).toMatchObject({ hucreler: [{ alan: "SON TARİH", once: "2026-11-25", sonra: "2026-11-26" }, { alan: "SAAT", once: "10:00", sonra: "11:30" }] });
    expect(plan(gorevTamamla(d, { komutId: "k", gorev: "G-0046-k2" }, SIMDI, "AY")).adimlar[0]).toMatchObject({ tur: "yaz" });
    expect(plan(gorevSil(d, { komutId: "k", gorev: "G-0046-k2", neden: "İptal oldu" }, SIMDI, "AY")).adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler" });
  });
});

describe("gorevListesi", () => {
  it("açık görevde gecikmeyi güne göre hesaplar", () => {
    const acik = { dosya: "D-0118", durum: "acik" as const, filtre: "herkes" as const };
    const bugun = gorevListesi(depo(), { ...acik, simdi: SIMDI });
    expect(bugun.map((s) => s.kayitNo)).toEqual(["G-0040-k2"]);
    expect(bugun[0]?.gecikti).toBe(false);
    const sonra = gorevListesi(depo(), { ...acik, simdi: new Date("2026-11-25T10:00:00+03:00") });
    expect(sonra[0]?.gecikti).toBe(true);
  });

  it("dilekçenin sonraki adımını ve toplantı hariç süzgecini uygular", () => {
    const temel = depo();
    const liste = gorevListesi(
      depo({
        gorevler: [
          ...temel.gorevler,
          { kayitNo: kayitNo("G-0090-k2"), is: "Cevap", durum: "Açık", tur: "Dilekçe", dosyaNo: "D-0118", son: "2026-11-20", sorumlu: "AY" },
          { kayitNo: kayitNo("G-0091-k2"), is: "Oturum", durum: "Açık", tur: "Toplantı", dosyaNo: "D-0118", son: "2026-12-01", saat: "09:00", sorumlu: "AY" },
          { kayitNo: kayitNo("G-0092-k2"), is: "Tarihsiz", durum: "Açık", dosyaNo: "D-0118", sorumlu: "AY" },
        ],
      }),
      { dosya: "D-0118", durum: "acik", filtre: "herkes", turHaric: ["Toplantı"], simdi: SIMDI },
    );
    expect(liste.map((s) => s.kayitNo)).toEqual(["G-0090-k2", "G-0040-k2", "G-0092-k2"]);
    expect(liste[0]?.sonrakiAdim).toBe("Dilekçeyi yaz");
    expect(liste[0]?.gecikti).toBe(true);
  });
});
