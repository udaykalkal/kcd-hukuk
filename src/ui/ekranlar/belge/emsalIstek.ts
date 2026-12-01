import { hataMetni } from "../../../cekirdek/hata";
import { asistanIste, type AsistanIstegi } from "../../../servis/asistanIste";
import type { Oturum } from "../../../oturum/oturum";

export type EmsalOturumu = Pick<Oturum, "al" | "modelSor" | "belgeMetni">;

/** The model's answer, or why there is none: `anahtarYok` when no key is there or it was refused. */
export type EmsalYaniti = { ok: true; metin: string } | { ok: false; anahtarYok: boolean; metin: string };

/** One request of the emsal work, through the Asistan's own path and its privacy gate. */
export async function emsalSor(oturum: EmsalOturumu, g: Omit<AsistanIstegi, "is" | "belgeler">, bugun: string): Promise<EmsalYaniti> {
  const s = await asistanIste(oturum, { ...g, is: "emsal", kip: "yapili", belgeler: [] }, bugun);
  if (s.durum === "yanit") return { ok: true, metin: s.metin };
  if (s.durum === "okunamadi") return { ok: false, anahtarYok: false, metin: "Belge okunamadı; istek gönderilmedi." };
  const anahtarYok = s.kod === "anahtar_yok" || s.kod === "anahtar_red";
  return { ok: false, anahtarYok, metin: anahtarYok ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p ?? {}) };
}
