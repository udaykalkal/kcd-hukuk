import { useState, type FormEvent, type ReactNode } from "react";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { Pencere, TarihAlani } from "../../ds";
import { useKomut } from "../../kancalar";
import { alindi } from "../../../oturum/kayitSonucu";
import { taslakSil } from "./taslakDurum";

/** What can be done to a document's row from a list. `taslak` deletes a draft that has no record yet. */
export type BelgeEylem = "sunuldu" | "duzelt" | "kaldir" | "taslak";

function Cerceve({ baslik, dugme, mesgul, onGonder, onKapat, children, tehlike = false }: { baslik: string; dugme: string; mesgul: boolean; onGonder: () => Promise<boolean>; onKapat: () => void; children: ReactNode; /** The action removes something: the button is red. */ tehlike?: boolean }) {
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (await onGonder()) onKapat();
  }
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false}>
      <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        {children}
        <div className="btn-row">
          <button type="submit" className={`btn ${tehlike ? "danger dolu" : "primary"}`} disabled={mesgul}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

function SunulduFormu({ satir, bugun, onKapat }: { satir: BelgeSatiri; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [kanal, setKanal] = useState("");
  const [tarih, setTarih] = useState(bugun);
  return (
    <Cerceve baslik="Sunuldu olarak işaretle" dugme="İşaretle" mesgul={komut.calisiyor} onKapat={onKapat} onGonder={async () => {
      const y = await komut.calistir("belgeGonderildi", { kayitNo: satir.kayitNo ?? "", tarih, kanal });
      return alindi(y);
    }}>
      <p className="small">{satir.ad}. Gmail yalnız taslak yapar; sunulduğunu siz işaretlersiniz.</p>
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="bg-kanal">Kanal</label>
          <input id="bg-kanal" className="input" placeholder="UYAP, e-posta, posta…" value={kanal} onChange={(e) => setKanal(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="bg-tarih">Tarih</label>
          <TarihAlani id="bg-tarih" deger={tarih} onDegis={setTarih} />
        </div>
      </div>
    </Cerceve>
  );
}

function DuzenleFormu({ satir, onKapat }: { satir: BelgeSatiri; onKapat: () => void }) {
  const komut = useKomut();
  const [alan, setAlan] = useState("ad");
  const [deger, setDeger] = useState(satir.ad);
  const sec = (a: string) => {
    setAlan(a);
    setDeger(a === "ad" ? satir.ad : a === "tur" ? satir.tur : (satir.dosya ?? ""));
  };
  return (
    <Cerceve baslik="Belge bilgisini düzelt" dugme="Bilgiyi kaydet" mesgul={komut.calisiyor} onKapat={onKapat} onGonder={async () => {
      const y = await komut.calistir("belgeAlanDuzenle", { kayitNo: satir.kayitNo ?? "", alan, deger: alan === "dosya" && deger.trim() === "" ? null : deger });
      return alindi(y);
    }}>
      <label className="small" htmlFor="bd-alan">Alan</label>
      <select id="bd-alan" className="select" value={alan} onChange={(e) => sec(e.target.value)}>
        <option value="ad">Ad</option>
        <option value="tur">Tür</option>
        <option value="dosya">Dosya (boş = dosyasız)</option>
      </select>
      <label className="small" htmlFor="bd-deger">Yeni değer</label>
      <input id="bd-deger" className="input" value={deger} onChange={(e) => setDeger(e.target.value)} />
    </Cerceve>
  );
}

/** "Belgeyi sil": the record leaves the office's list (into the removal log); the Drive file is never touched. */
export function BelgeSilPenceresi({ satir, onKapat, onSilindi }: { satir: BelgeSatiri; onKapat: () => void; onSilindi?: () => void }) {
  const komut = useKomut();
  return (
    <Cerceve baslik="Belgeyi sil" dugme="Sil" tehlike mesgul={komut.calisiyor} onKapat={onKapat} onGonder={async () => {
      const y = await komut.calistir("belgeSil", { kayitNolar: [satir.kayitNo ?? ""] });
      if (!alindi(y)) return false;
      onSilindi?.();
      return true;
    }}>
      <p className="small">{satir.ad}: belge programdaki listeden silinir. Drive’daki dosyaya dokunulmaz. Hemen ardından “Geri al” ile geri getirebilirsiniz.</p>
    </Cerceve>
  );
}

/** A draft that has no record: deleting it throws the text away, so it is asked for. */
function TaslakSilPenceresi({ satir, onKapat }: { satir: BelgeSatiri; onKapat: () => void }) {
  return (
    <Cerceve baslik="Taslağı sil" dugme="Sil" tehlike mesgul={false} onKapat={onKapat} onGonder={async () => {
      taslakSil(satir.taslakId ?? "");
      return true;
    }}>
      <p className="small">{satir.ad}: taslak silinir ve geri alınamaz.{satir.dosya ? " Öteki bilgisayarlarınızdan da kalkar; büro kayıtlarında arşivli bir kopyası kalır." : ""} Drive’daki dosyalara dokunulmaz.</p>
    </Cerceve>
  );
}

/** The window of one action on a document's row: "Sunuldu olarak işaretle", "Belge bilgisini düzelt", "Sil". */
export function BelgeKayitPenceresi({ eylem, satir, bugun, onKapat }: { eylem: BelgeEylem; satir: BelgeSatiri; bugun: string; onKapat: () => void }) {
  if (eylem === "sunuldu") return <SunulduFormu satir={satir} bugun={bugun} onKapat={onKapat} />;
  if (eylem === "duzelt") return <DuzenleFormu satir={satir} onKapat={onKapat} />;
  if (eylem === "taslak") return <TaslakSilPenceresi satir={satir} onKapat={onKapat} />;
  return <BelgeSilPenceresi satir={satir} onKapat={onKapat} />;
}
