import type { MaliGirdi } from "./tip";

/** The address of the receipt kept with an expense, "" when its MAKBUZ cell holds no web address (a number typed by hand). */
export function makbuzAdresi(g: Pick<MaliGirdi, "masraflar">, kayitNo: string): string {
  const v = g.masraflar.find((x) => x.kayitNo === kayitNo)?.makbuz?.trim() ?? "";
  return /^https:\/\/\S+$/.test(v) ? v : "";
}
