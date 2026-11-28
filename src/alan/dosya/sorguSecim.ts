import { DURUM } from "../../sema/durumlar";

/** The choices the edit windows offer, passed on from the rules that check them (screens read through "sorgu" files). */
export { DAVA_TURLERI, SIFATLAR } from "./komut";
export { SECILIR_DURUMLAR, secilirAsamalar } from "./durum";

const KANUN_YOLU: readonly string[] = [DURUM.karar, DURUM.istinaf, DURUM.temyiz, "Karar", "Kanun yolu"];
/** A status or step after which an appeal period may be running. */
export const kanunYoluAsamasi = (x: string): boolean => KANUN_YOLU.includes(x);
