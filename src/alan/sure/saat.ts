import { bugun } from "../../cekirdek/tarih";

export interface Damga {
  gun: string;
  saat: string;
  iso: string;
  yaz: string;
}

/** Europe/Istanbul stamp from the injected clock. Turkey is UTC+3 all year. */
export function istanbulDamga(simdi: Date): Damga {
  const gun = bugun(simdi);
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(simdi).map((x) => [x.type, x.value]));
  let saat = `${p.hour ?? "00"}:${p.minute ?? "00"}`;
  if (saat.startsWith("24")) saat = `00:${saat.slice(3)}`;
  const [y, a, g] = gun.split("-");
  return { gun, saat, iso: `${gun}T${saat}:00+03:00`, yaz: `${g}.${a}.${y}` };
}
