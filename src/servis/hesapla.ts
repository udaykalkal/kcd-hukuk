import { bilirkisiSatirOkuyucu } from "../alan/hukuk/bilirkisiTarife";
import { hesaplaSayfa, type HesapAraci, type HesapGorunum } from "../alan/hesap/hesapSayfa";
export { BILIRKISI_KAYNAK, BILIRKISI_MERCILERI, bilirkisiDonemi } from "../alan/hukuk/bilirkisiTarife";
export { AAUT } from "../sema/yazi";
export type { HesapAraci, HesapGorunum };

export interface FaizDonemGirdisi {
  gun: string;
  oran: string;
}

/** Office tariff cells. Blank means the table has not been entered. The case form does not carry these. */
export interface ResmiGirdi {
  aautMaktu?: string;
  aautOran?: string;
  arbAsgari?: string;
  arbOran?: string;
  blkTaban?: string;
  blkSaat?: string;
  gz6183?: string;
  gzVuk?: string;
  gz5510?: string;
  asgariBrut?: string;
  kidemTavan?: string;
  yasalGun?: string;
  yasalOran?: string;
  ticariGun?: string;
  ticariOran?: string;
  ttkGun?: string;
  ttkOran?: string;
  /** Every yürürlük row the lawyer typed. No sample rates are stored here. */
  yasalSatirlar?: readonly FaizDonemGirdisi[];
  ticariSatirlar?: readonly FaizDonemGirdisi[];
  ttkSatirlar?: readonly FaizDonemGirdisi[];
}

export function hesaplaGoster(
  arac: HesapAraci,
  alan: Record<string, string>,
  tablo: ResmiGirdi = {},
  tarifeSatirlari: readonly { a: string; b: string }[] = [],
): HesapGorunum {
  return hesaplaSayfa(arac, alan, tablo, bilirkisiSatirOkuyucu(tarifeSatirlari));
}
