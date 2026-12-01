/**
 * The legal facts the program's own checker (`alan/belge/belgeKontrolu`) relies on, as rows and never as literals inside the
 * checker (decision D4). These are exactly the rows A1 to A5 of the list waiting for a lawyer's yes. Until a lawyer writes
 * "evet" and a date into `avukatOnayi`, a finding that rests on a row is shown as a warning with the words "avukat onayı bekliyor",
 * never as an error. Nothing here changes a calculation. Pure.
 */

export const ONAY_BEKLIYOR = "avukat onayı bekliyor";

export interface KontrolKurali {
  id: string;
  /** The rule in words. */
  kural: string;
  /** Where the rule is claimed to come from. */
  kaynak: string;
  /** The lawyer's yes with the date ("evet, Av. A, 02.12.2026"); null while nobody has confirmed the row. */
  avukatOnayi: string | null;
}

/** A1 — a law number belongs to one short name; the number with another name is a mistake. */
export interface KanunSatiri extends KontrolKurali {
  id: "A1";
  kanunlar: readonly { no: string; kisa: string }[];
}

/** A2 — closed Yargıtay civil chambers, and from which year a decision of one of them is doubtful. */
export interface KapaliDaireSatiri extends KontrolKurali {
  id: "A2";
  enAz: number;
  enCok: number;
  yil: number;
}

/** A3, A4, A5 — an appeal period that changed: the new one and the old one the checker looks for. */
export interface SureSatiri extends KontrolKurali {
  id: "A3" | "A4" | "A5";
  madde: string;
  yeni: string;
  eskiGun?: number;
  eskiAy?: number;
}

const BEKLEYEN = { avukatOnayi: null } as const;

const A1: KanunSatiri = {
  id: "A1",
  kural: "Kanun numarası ile kısa adı eşleşir: 6098 TBK · 4721 TMK · 6100 HMK · 2004 İİK · 5237 TCK · 5271 CMK · 6102 TTK · 4857 İş K. · 2577 İYUK · 6325 HUAK · 6502 TKHK. “6100 sayılı TBK” bir hatadır.",
  kaynak: "Kanunların kendileri",
  kanunlar: [
    { no: "6098", kisa: "TBK" }, { no: "4721", kisa: "TMK" }, { no: "6100", kisa: "HMK" }, { no: "2004", kisa: "İİK" }, // katman: baslik-degil
    { no: "5237", kisa: "TCK" }, { no: "5271", kisa: "CMK" }, { no: "6102", kisa: "TTK" }, { no: "4857", kisa: "İş K." }, // katman: baslik-degil
    { no: "2577", kisa: "İYUK" }, { no: "6325", kisa: "HUAK" }, { no: "6502", kisa: "TKHK" }, // katman: baslik-degil
  ],
  ...BEKLEYEN,
};

const A2: KapaliDaireSatiri = {
  id: "A2",
  kural: "Yargıtay hukuk daireleri 13. ile 23. arası kapanmıştır; bunlardan birine ait 2022 ve sonrası tarihli bir karar büyük olasılıkla uydurmadır.",
  kaynak: "Yargıtay’ın 2020–2021 yeniden yapılanması (hangi dairelerin ve hangi tarihten itibaren kapandığı doğrulanmalı)",
  enAz: 13,
  enCok: 23,
  yil: 2022, // yil-izinli: row A2, the year from which a decision of a closed chamber is suspect (a legal fact awaiting a lawyer confirmation, not a calendar year of the program)
  ...BEKLEYEN,
};

const A3: SureSatiri = {
  id: "A3",
  kural: "Ceza davalarında bölge adliye mahkemesine istinaf (CMK m.273): gerekçeli kararın tebliğinden itibaren iki hafta; “7 gün” eski kuraldır.",
  kaynak: "7499 sayılı Kanun",
  madde: "CMK m.273",
  yeni: "iki hafta",
  eskiGun: 7,
  ...BEKLEYEN,
};

const A4: SureSatiri = {
  id: "A4",
  kural: "İcra hukukunda istinaf (İİK m.363): iki hafta; “10 gün” eski kuraldır.",
  kaynak: "7499 sayılı Kanun",
  madde: "İİK m.363",
  yeni: "iki hafta",
  eskiGun: 10,
  ...BEKLEYEN,
};

const A5: SureSatiri = {
  id: "A5",
  kural: "Hukuk davalarında Yargıtay’a temyiz (HMK m.361): tebliğden itibaren iki hafta; “1 ay” eski kuraldır.",
  kaynak: "7251 sayılı Kanun",
  madde: "HMK m.361",
  yeni: "iki hafta",
  eskiAy: 1,
  ...BEKLEYEN,
};

export const KONTROL_KURALLARI: readonly [KanunSatiri, KapaliDaireSatiri, SureSatiri, SureSatiri, SureSatiri] = [A1, A2, A3, A4, A5];

/** Law number → short name, as A1 holds it. */
export const KANUN_NUMARALARI: Readonly<Record<string, string>> = Object.fromEntries(A1.kanunlar.map((k) => [k.no, k.kisa]));

export function kuralBul(id: "A1"): KanunSatiri;
export function kuralBul(id: "A2"): KapaliDaireSatiri;
export function kuralBul(id: "A3" | "A4" | "A5"): SureSatiri;
export function kuralBul(id: string): KontrolKurali | undefined;
export function kuralBul(id: string): KontrolKurali | undefined {
  return KONTROL_KURALLARI.find((k) => k.id === id);
}

/** True while no lawyer has confirmed the row: a finding that rests on it is a warning, not an error. */
export const onayBekliyorMu = (k: Pick<KontrolKurali, "avukatOnayi">): boolean => !k.avukatOnayi?.trim();
