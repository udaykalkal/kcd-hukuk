import { useMemo, useState } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { birlestirmeCiftleri, birlestirmeSecenekleri, birlestirmeTaraflari } from "../../../oturum/birlestirVeri";
import type { Taraf } from "../../../alan/muvekkil/sorgular";
import { Pencere, PencereAlt, SayfaliListe, Tablo, type TabloSutun } from "../../ds";
import { EYLEM_IKONU } from "../../ikonHaritasi";
import { useOturum } from "../../kancalar";
import { BirlestirCifti } from "./BirlestirCifti";

const SINIR = 8;

/** The second record of a merge started from a Müvekkil page: a search over the other clients. */
function Secici({ ilk, onSec }: { ilk: string; onSec: (no: string) => void }) {
  const o = useOturum();
  const [sorgu, setSorgu] = useState("");
  const adaylar = useMemo(() => birlestirmeSecenekleri(o.magaza, ilk), [o.magaza, ilk]);
  const a = sorgu.trim().toLocaleLowerCase("tr");
  const bulunan = a === "" ? [] : adaylar.filter((x) => `${x.no} ${x.ad}`.toLocaleLowerCase("tr").includes(a)).slice(0, SINIR);
  return (
    <div className="bk-secici">
      <p className="small muted">{ilk} kaydını hangi müvekkil kaydıyla birleştirmek istiyorsunuz? Ad ya da numara yazın.</p>
      <input className="input" type="search" autoComplete="off" aria-label="Birleştirilecek müvekkil" placeholder="Ad ya da numara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
      {a !== "" && bulunan.length === 0 ? <p className="small muted">Uyan müvekkil yok.</p> : null}
      <ul className="set-list" aria-label="Müvekkil adayları">
        {bulunan.map((x) => (
          <li key={x.no} className="set-row">
            <button type="button" className="btn ghost bk-aday" onClick={() => onSec(x.no)}>{x.no} · {x.ad}{x.pasif ? " (pasif)" : ""}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Müvekkil birleştir": the possible pairs, searchable and paged; opening one shows both records side by side. Opened from a Müvekkil
 * page (`ilk`) it asks for the second record first. Nothing is merged unless the lawyer says so; a record is never deleted.
 */
export function BirlestirPenceresi({ ilk, onKapat, bekle }: { ilk?: string; onKapat: () => void; bekle?: (ms: number) => Promise<void> }) {
  const o = useOturum();
  const gun = useMemo(() => bugun(new Date()), []);
  const ciftler = useMemo(() => birlestirmeCiftleri(o.magaza, gun), [o.magaza, gun]);
  // the pair in hand is kept as it was opened: after the merge the going record has left the list, the result stays on the screen
  const [cift, setCift] = useState<{ a: Taraf; b: Taraf } | null>(null);
  const sec = (x: string, y: string) => setCift(birlestirmeTaraflari(o.magaza, x, y, gun));
  const geri = () => setCift(null);
  const sutunlar: TabloSutun<(typeof ciftler)[number]>[] = [
    { id: "a", baslik: "Müvekkil", hucre: (c) => <><strong>{c.a.ad}</strong> <span className="muted">{c.a.no}</span></>, satirBasi: true },
    { id: "b", baslik: "Benzeyen kayıt", hucre: (c) => <><strong>{c.b.ad}</strong> <span className="muted">{c.b.no}</span></> },
    { id: "neden", baslik: "Neden", hucre: (c) => c.nedenler.join(" · ") },
    { id: "ac", baslik: "İşlem", hucre: (c) => <button type="button" className="btn sm" aria-label={`${c.a.no} ve ${c.b.no} çiftini aç`} onClick={() => setCift({ a: c.a, b: c.b })}>Aç</button> },
  ];

  return (
    <Pencere baslik="Müvekkil birleştir" ikon={EYLEM_IKONU.birlestir} altBaslik={ilk ? ilk : `${ciftler.length} olası çift`} boyut="L" disKapatir={false} onKapat={onKapat} alt={<PencereAlt onVazgec={onKapat} vazgec="Kapat" />}>
      <div className="ayar-pencere bk-g">
        {cift ? (
          <BirlestirCifti key={`${cift.a.no}|${cift.b.no}`} a={cift.a} b={cift.b} onGeri={geri} onKapat={onKapat} {...(bekle ? { bekle } : {})} />
        ) : ilk ? (
          <Secici ilk={ilk} onSec={(no) => sec(ilk, no)} />
        ) : (
          <>
            <section className="card bk-kart" aria-label="Olası çiftler">
              <div className="card-h"><h3 className="card-t">Olası çiftler</h3></div>
              <div className="card-b">
                <p className="small muted">Aynı müvekkil iki kez yazılmış olabilir. Program hiçbir kaydı kendiliğinden birleştirmez; her çifti siz görüp karar verirsiniz. Birleşen kayıt silinmez.</p>
            <SayfaliListe
              etiket="Olası çiftler"
              ogeler={ciftler}
              metin={(c) => `${c.a.no} ${c.a.ad} ${c.b.no} ${c.b.ad} ${c.nedenler.join(" ")}`}
              bos="Birleştirilecek olası çift yok."
              satirlar={(sayfa) => <Tablo ad="birlestir-ciftler" etiket="Olası çiftler" sutunlar={sutunlar} satirlar={sayfa} anahtar={(c) => c.anahtar} />}
            />
              </div>
            </section>
          </>
        )}
      </div>
    </Pencere>
  );
}
