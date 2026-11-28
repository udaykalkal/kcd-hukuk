import { useMemo, useState } from "react";
import { muvekkilSatirlari, pasifMi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { alindi } from "../../../oturum/kayitSonucu";

const SINIR = 8;
const kucuk = (s: string): string => s.toLocaleLowerCase("tr");

/**
 * "Müvekkili değiştir": the dosya moves to another client of the office. The lawyer searches by name or number, picks one
 * and confirms; the command also moves the open-file counts and the party name on the hearings still to come.
 */
export function MuvekkilDegistir({ dosya, simdikiNo, okuma, onKapat }: { dosya: string; simdikiNo: string; okuma: OfisIzgara | null; onKapat: () => void }) {
  const komut = useKomut();
  const [sorgu, setSorgu] = useState("");
  const [secili, setSecili] = useState("");
  const adaylar = useMemo(() => muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).filter((m) => !pasifMi(m.durum ?? "") && (m.kayit ?? "") !== simdikiNo), [okuma, simdikiNo]);
  const a = kucuk(sorgu.trim());
  const bulunan = (a === "" ? adaylar : adaylar.filter((m) => kucuk(`${m.kayit ?? ""} ${m.ad ?? ""}`).includes(a))).slice(0, SINIR);
  return (
    <Pencere baslik="Müvekkili değiştir" onKapat={onKapat} boyut="S" disKapatir={false}>
      <form
        aria-label="Müvekkili değiştir"
        onSubmit={(e) => {
          e.preventDefault();
          if (!secili) return;
          void komut.calistir("dosyaAlanDuzenle", { dosya, alan: "m", deger: secili }).then((y) => {
            if (alindi(y)) onKapat();
          });
        }}
      >
        <p className="small muted">{dosya} hangi müvekkile geçsin? Ad ya da numara yazın. Bugünden sonraki duruşmalarda müvekkil adı da değişir.</p>
        <input className="input" type="search" autoComplete="off" autoFocus aria-label="Yeni müvekkil" placeholder="Ad ya da numara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
        {bulunan.length === 0 ? <p className="small muted">Uyan müvekkil yok.</p> : null}
        <ul className="set-list" aria-label="Müvekkil adayları">
          {bulunan.map((m) => (
            <li key={m.kayit} className="set-row">
              <button type="button" className={secili === m.kayit ? "btn bk-aday" : "btn ghost bk-aday"} aria-pressed={secili === m.kayit} onClick={() => setSecili(m.kayit ?? "")}>{gorunenTaraf(m.ad ?? "")} ·<span className="num">{m.kayit}</span></button>
            </li>
          ))}
        </ul>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!secili || komut.calisiyor}>Müvekkili değiştir</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
