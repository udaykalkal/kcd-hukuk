import { useCallback, useRef, useState } from "react";
import type { KomutAdi, KomutGirdi } from "../../oturum/komutlar";
import type { KomutYaniti } from "../../oturum/komutKos";
import { useBildirim } from "./Bildirim";
import { useOturum } from "./OturumBaglami";
import { reddedildiYaniti } from "../../oturum/kayitSonucu";

/**
 * The one way a screen writes (docs/MIMARI.md §2): a command by name with its input, one command id per press, and the
 * answer handed to the one renderer (`KomutBildirimi`). A press while a command is running is ignored, so a double click
 * is one command.
 */
export function useKomut() {
  const o = useOturum();
  const b = useBildirim();
  const mesgul = useRef(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const { islem } = o;
  const koy = b.koy;

  const calistir = useCallback(
    async <A extends KomutAdi>(ad: A, girdi: Omit<KomutGirdi<A>, "komutId">): Promise<KomutYaniti | null> => {
      if (mesgul.current) return null;
      mesgul.current = true;
      setCalisiyor(true);
      try {
        const komutId = islem.komutNo();
        const yaniti = await islem.komut(ad, { ...girdi, komutId } as KomutGirdi<A>);
        koy({ komutId, ad, yaniti, geri: false });
        return yaniti;
      } finally {
        mesgul.current = false;
        setCalisiyor(false);
      }
    },
    [islem, koy],
  );

  const geriAl = useCallback(
    async (komutId: string): Promise<void> => {
      if (mesgul.current) return;
      mesgul.current = true;
      setCalisiyor(true);
      try {
        const yanit = await islem.geriAl(komutId);
        koy({ komutId: reddedildiYaniti(yanit) ? komutId : `${komutId}~geri`, ad: "geriAl", yaniti: { yanit, uyarilar: [], etkinlik: null, geriAlinabilir: false }, geri: true });
      } finally {
        mesgul.current = false;
        setCalisiyor(false);
      }
    },
    [islem, koy],
  );

  return { calistir, geriAl, calisiyor };
}
