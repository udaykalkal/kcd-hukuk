import type { ClaudeHost } from "../google/claude";

const GENEL =
  "Kira bedelinin tespiti davasında, kira sözleşmesindeki artış koşulu ve piyasa rayici birlikte değerlendirilmelidir.\n\nDavalı tarafın itirazı, bilirkişi raporundaki emsal karşılaştırmasına dayanmaktadır; bu nedenle raporun denetime elverişli olup olmadığının ayrıca incelenmesi gerekir.\n\nKaynaklar: dava dilekçesi, kira sözleşmesi.";

/** A paper with an invented decision number, a statute and the lawyer's checks after `---`: asked for by a question that holds the word "kontrollü" (to look at the program's own check). */
const KONTROLLU =
  "Sayın Mahkemeye\n\nDavalı vekili olarak sunduğumuz cevaplar aşağıdadır.\n\nYargıtay 9. HD, E. 2021/4567 K. 2022/890 sayılı kararı uyarınca talep reddedilmelidir. TBK m. 117 uyarınca temerrüt koşulları oluşmamıştır.\n\nSaygılarımla,\n\n---\nKontrol edilecekler:\n- Karar numarasını UYAP'tan doğrulayın.\n- Tebliğ tarihini evrakla karşılaştırın.";

/** The made-up answer of the dates job ("Tarih ve süreleri çıkar"): two dated lines, so "Süre olarak ekle" can be looked at. */
const TARIHLER = "Belgelerde geçen tarihler:\n- 20.11.2026: Dava dilekçesi ve duruşma davetiyesi tebliğ edildi.\n- 04.12.2026: Cevap dilekçesi süresi sona erer.\n- 21.12.2026: Duruşma günü.";

/** The made-up answer of the emsal work: two questions, a score for every candidate of a batch, or one summary sentence. */
function emsalYaniti(istem: string): string {
  if (istem.includes("dayandığı hukuki soruları belirle")) {
    return JSON.stringify({ sorular: [{ soru: "Kira bedelinin tespitinde kiracının itirazı dinlenir mi?", sozler: "kira tespit itiraz" }, { soru: "Kira artışında hakkaniyet indirimi", sozler: "kira artış hakkaniyet" }] });
  }
  const etiketler = [...istem.matchAll(/^(A\d+) \| /gm)].map((m) => m[1]);
  if (etiketler.length) {
    return JSON.stringify({
      puanlar: etiketler.map((id, i) => ({ id, soru: 36 - 8 * i, olay: 20 - 4 * i, mahkeme: 13, guncel: 8 - i, gerekce: 8, neden: i === 0 ? "Aynı hukuki soruyu doğrudan çözüyor." : "Konu yakın, olaylar farklı.", yon: i === 1 ? "aleyhe" : "lehe", alinti: i === 0 ? "kiracının itirazı yerindedir" : "" })),
    });
  }
  return JSON.stringify({ ozet: "Kira bedelinin tespitinde kiracının itirazı haklı bulunmuştur." });
}

/**
 * The made-up model of the FAKE build only (`?sahte=model`), so a conversation can be looked at in a browser. The published
 * page never contains this file (docs/MIMARI.md §11).
 */
/**
 * When the request carries a read document under the label [B1], the made-up answer quotes its first words and marks them [B1], so
 * the source mark and its quote can be looked at in the fake build (owner's delegation, 02.12.2026).
 */
function kaynakli(istem: string, metin: string): string {
  const m = /\[B1\][^\n]*\n+([^\n]{12,})/.exec(istem);
  const alinti = m?.[1]?.trim().split(/\s+/).slice(0, 8).join(" ");
  return alinti ? `${metin}\n\nBelgede şöyle yazıyor: “${alinti}” [B1].` : metin;
}

/** The made-up answer of a whole-paper edit: the paper given back with one sentence added to its last paragraph, so the changed paragraph can be looked at. */
function tamDuzenleme(istem: string): string | null {
  const m = /<<<VERI-(\w+) [^>\n]*Düzenlenecek seçim>>>\n([\s\S]*?)\n<<<VERI-\1-SON>>>/.exec(istem);
  return m && istem.includes("belgenin tamamıdır") ? `${(m[2] as string).trimEnd()} Alacağın yasal faiziyle tahsiline de karar verilmesini isteriz.` : null;
}

/** What the made-up model says of a web search (`web` asked for, and a question that holds "internet", "web", "güncel" or "asgari"): two sources, to look at the line under the answer. */
const SAHTE_WEB = { arandi: true, kaynaklar: [{ baslik: "Resmî Gazete: asgari ücret ilanı", adres: "https://www.resmigazete.gov.tr/", alan: "resmigazete.gov.tr" }, { baslik: "Çalışma ve Sosyal Güvenlik Bakanlığı", adres: "https://www.csgb.gov.tr/", alan: "csgb.gov.tr" }] };

export const sahteModel: ClaudeHost = {
  sample: async (istem, secenek) => ({ ...(secenek.web && /internet|web|güncel|asgari/i.test(istem) ? { web: SAHTE_WEB } : {}), text: tamDuzenleme(istem) ?? (istem.includes("Emsal karar araştırması") ? emsalYaniti(istem) : /kontrollü/i.test(istem) ? KONTROLLU : /tebliğ günlerini ve süre ifadelerini/.test(istem) ? TARIHLER : kaynakli(istem, GENEL)), model: "sahte" }),
};

/** The made-up model that refuses its key (`?sahte=model,modelred`), so the assistant's error card can be looked at in the fake build. */
export const sahteModelRed: ClaudeHost = {
  sample: async () => {
    throw new Error("anahtar_red:ofis");
  },
};

/**
 * The made-up model of `?sahte=model,uzunozet`: the summary job (`is` = "ozet") answers after 2.5 s with a very long text that holds
 * one unbroken word, so the card of "Dava özeti" can be measured while the answer is awaited, in the edit box and once saved
 * (the 2.22 overflow check). Every other job answers as `sahteModel` does.
 */
export const sahteModelUzunOzet: ClaudeHost = {
  sample: async (istem, secenek, sinyal, is) => {
    if (is !== "ozet") return sahteModel.sample(istem, secenek, sinyal, is);
    await new Promise((coz) => setTimeout(coz, 2500));
    const uzun = Array.from({ length: 5 }, (_, i) => `${i + 1}. Davacı vekili, kira bedelinin tespiti istemiyle açılan davada, sözleşmenin on ikinci maddesindeki artış koşulunun uygulanmadığını, piyasa rayicinin bilirkişi raporuyla belirleneceğini ve davalının itirazlarının dosyadaki belgelerle çelişmediğini ayrıntılı biçimde ileri sürmüştür.`).join(" ");
    return { text: `${uzun} Esas numarası İstanbulAnadoluBölgeAdliyeMahkemesi17HukukDairesi2026ESasNumarasıKırkİkiBinYüzOtuzDörtSayılıDosya olarak kayıtlıdır; ${uzun.slice(0, 500)}`, model: "sahte" };
  },
};
