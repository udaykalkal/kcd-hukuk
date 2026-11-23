import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { hataKodu, type AracCagir } from "./sheets";
import type { Getir } from "./oauth";
import { base64Url } from "./oauth";

/**
 * The Gmail plug (docs/spec/asistan.md §5). It makes a DRAFT and nothing else: this file has no way to send, no way to
 * delete and no way to read the mailbox, and the size check refuses a build whose source names one (MIMARI §11).
 * The text is checked for the program's own words by the caller (`servis`), not here.
 */
export interface TaslakGirdi {
  kime?: string;
  konu: string;
  metin: string;
}

export interface GmailPlug {
  taslakOlustur(g: TaslakGirdi): Promise<Sonuc<{ taslakId: string }>>;
}

const ADRES = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** A subject made safe for a header: one line, non-ASCII as RFC 2047 UTF-8. */
function baslikMetni(s: string): string {
  const t = s.replace(/[\r\n]+/g, " ").trim();
  if (/^[\x20-\x7e]*$/.test(t)) return t;
  const b = new TextEncoder().encode(t);
  let k = "";
  for (const x of b) k += String.fromCharCode(x);
  return `=?UTF-8?B?${btoa(k)}?=`;
}

/** The raw message of a draft, base64url (RFC 2822, UTF-8 body). Pure. */
export function hamIleti(g: TaslakGirdi): string {
  const satirlar = [...(g.kime?.trim() ? [`To: ${g.kime.trim()}`] : []), `Subject: ${baslikMetni(g.konu)}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", g.metin.replace(/\r?\n/g, "\r\n")];
  return base64Url(new TextEncoder().encode(satirlar.join("\r\n")));
}

const kontrol = (g: TaslakGirdi): Sonuc<void> | null => (g.kime?.trim() && !ADRES.test(g.kime.trim()) ? red("eposta_gecersiz") : null);

/** Over the Gmail connector's draft tool (the tool and its fields are unproven until the probe, owner side). */
export function gmailBaglayici(cagir: AracCagir): GmailPlug {
  return {
    async taslakOlustur(g) {
      const k = kontrol(g);
      if (k) return red("eposta_gecersiz");
      try {
        const y = (await cagir("create_draft", { ...(g.kime?.trim() ? { to: g.kime.trim() } : {}), subject: g.konu, body: g.metin })) as { id?: unknown; draftId?: unknown; payload?: { id?: unknown } } | null;
        const id = y?.id ?? y?.draftId ?? y?.payload?.id;
        return typeof id === "string" && id ? tamam({ taslakId: id }) : red("taslak_olusmadi");
      } catch (e) {
        return red(hataKodu(e));
      }
    },
  };
}

type Jetonlu = () => Promise<Sonuc<string>>;

/** For the local page: the draft endpoint with the signed-in person's token (scope `gmail.compose`). */
export function gmailRest(jeton: Jetonlu, getir: Getir): GmailPlug {
  return {
    async taslakOlustur(g) {
      if (kontrol(g)) return red("eposta_gecersiz");
      const t = await jeton();
      if (!t.ok) return t;
      try {
        const y = await getir("https://gmail.googleapis.com/gmail/v1/users/me/drafts", { method: "post", headers: { authorization: `Bearer ${t.deger}`, "content-type": "application/json" }, body: JSON.stringify({ message: { raw: hamIleti(g) } }) });
        const j = (await y.json().catch(() => null)) as { id?: unknown; error?: { message?: string } } | null;
        if (y.status >= 200 && y.status < 300) return typeof j?.id === "string" ? tamam({ taslakId: j.id }) : red("taslak_olusmadi");
        if (y.status === 401) return red("giris_yok");
        if (y.status === 429 || /rate.?limit|quota/i.test(j?.error?.message ?? "")) return red("kota");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
  };
}

export interface SahteGmail extends GmailPlug {
  taslaklar(): (TaslakGirdi & { taslakId: string })[];
  hataVer(kod: "kota" | "baglanti_yok", n?: number): void;
}

export function gmailSahte(): SahteGmail {
  const liste: (TaslakGirdi & { taslakId: string })[] = [];
  let hata: { kod: "kota" | "baglanti_yok"; n: number } | null = null;
  return {
    taslaklar: () => liste,
    hataVer: (kod, n = 1) => void (hata = { kod, n }),
    async taslakOlustur(g) {
      if (hata && hata.n > 0) {
        hata.n -= 1;
        return red(hata.kod);
      }
      if (kontrol(g)) return red("eposta_gecersiz");
      const taslakId = `r${liste.length + 1}`;
      liste.push({ ...g, taslakId });
      return tamam({ taslakId });
    },
  };
}
