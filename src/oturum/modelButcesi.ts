/**
 * How much document text one request to a model may carry. The gate (`gizlilik/hazirla`) shares the budget between the ticked
 * documents; this table says how big it is for the model that will answer. The relay's own profile of a model
 * (`hizmet/aktarici/modelProfili.mjs`, key `girdiBayt`) is the hard limit; a model's row here must stay below it.
 * Pure: no network, no session.
 */

export interface Butce {
  /** Characters of document text in one request, all documents together. */
  toplam: number;
  /** Characters of one document. */
  her: number;
}

export const VARSAYILAN_BUTCE: Readonly<Butce> = { toplam: 360_000, her: 200_000 };

/** Exact model id → budget. Filled together with the office's `KCD_MODEL_PROFILLERI` rows; a model with no row gets the default. */
const TABLO: Readonly<Record<string, Butce>> = {};

/** Turkish text takes about 1.2 bytes a character; the rules, the file facts, the question and the answer need room too. */
const BAYT_BASINA_KARAKTER = 1.2;
const AYRILAN_BAYT = 40_000;
const EN_AZ = 5_000;

/** The budget a relay profile (`girdiBayt`, input size in bytes) allows: what is left after the fixed parts, in characters. */
export function butceProfilden(girdiBayt: number): Butce {
  const toplam = Math.min(VARSAYILAN_BUTCE.toplam, Math.max(EN_AZ, Math.floor((girdiBayt - AYRILAN_BAYT) / BAYT_BASINA_KARAKTER)));
  return { toplam, her: Math.min(VARSAYILAN_BUTCE.her, toplam) };
}

/** The budget for a model id (empty or unknown = the default). `tablo` is a parameter so a test can bring its own rows. */
export function modelButcesi(model: string, tablo: Readonly<Record<string, Butce>> = TABLO): Butce {
  const b = model ? tablo[model] : undefined;
  return { ...(b ?? VARSAYILAN_BUTCE) };
}
