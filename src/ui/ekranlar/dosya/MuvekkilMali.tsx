import { useState } from "react";
import type { MaliSatir } from "../../../alan/mali/tip";
import { csvMetni } from "../../../cekirdek/csv";
import type { muvekkilMalisi } from "../../../oturum/maliVeri";
import { Rakam } from "../../ds";
import { csvIndir } from "../mali/MaliOrtak";
import { gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";

type Mali = NonNullable<ReturnType<typeof muvekkilMalisi>>;

const BOS = (metin: string) => <p className="muted">{metin}</p>;
const DURUM_TON: Record<string, string> = { "Ödendi": "good", "Gecikti": "bad", "Bekliyor": "" };
const DURUM_AD: Record<string, string> = { "Ödendi": "Ödendi", "Gecikti": "Vadesi geçti", "Bekliyor": "Bekliyor" };

function DosyaBaglantisi({ no }: { no: string }) {
  return no ? <a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a> : null;
}

const tarihSirasi = (a: MaliSatir, b: MaliSatir): number => (b.tarih || b.ay).localeCompare(a.tarih || a.ay);

/**
 * The Mali tab of the Müvekkil page: the client's statement from the same queries as Mali (cards, agreements with their
 * instalment plan paid / due / overdue, payments, masraf lines). "Ekstre indir" saves it as a CSV.
 */
export function MaliSekmesi({ mali, ad = "" }: { mali: Mali; ad?: string }) {
  const [not, setNot] = useState("");
  const e = mali.ekstre;
  const tahsilatlar = e.tahsilat;
  const masrafSatirlari = [...e.gider, ...e.avans].sort(tarihSirasi);
  const bos = mali.anlasmalar.length === 0 && tahsilatlar.length === 0 && masrafSatirlari.length === 0;
  const eslesmemis = ad === "" ? null : (
    <p className="small"><a className="link" href={`#mali?e=${encodeURIComponent(ad)}`}>Eşleşmemiş kayıtlarda ara: {ad}</a></p>
  );
  if (bos) return <div className="empty compact"><p>Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.</p>{eslesmemis}</div>;
  const o = e.ozet;
  const gider = o?.masraf ?? 0;
  const alinacak = (o?.yansitilan ?? 0) - (o?.tahsilEdilenMasraf ?? 0);
  const bakiye = o?.bakiye ?? 0;
  const indir = () => {
    const satirlar: string[][] = [
      ...mali.anlasmalar.flatMap((a) => [["Anlaşma", a.kayitNo, "", a.dosya, a.tur, kurusMetni(a.tutar), `%${a.odenenOran} ödendi`], ...a.taksitler.map((t) => ["Taksit", `${a.kayitNo}/${t.no}`, gunMetni(t.vade), a.dosya, "", kurusMetni(t.tutar), DURUM_AD[t.durum] ?? t.durum])]),
      ...tahsilatlar.map((t) => ["Tahsilat", t.kayitNo, gunMetni(t.tarih, t.ay), t.dosyaNo, t.aciklama, paraMetni({ [t.kod]: t.tutar }), ""]),
      ...masrafSatirlari.map((s) => [s.tur === "Avans" ? "Avans" : "Masraf", s.kayitNo, gunMetni(s.tarih, s.ay), s.dosyaNo, s.aciklama, s.tur === "Avans" ? kurusMetni(s.tutar) : kurusMetni(-s.tutar), ""]),
      ["Toplam", "", "", "", "Tahsilat", paraMetni(o?.tahsilat ?? {}), ""],
      ["Toplam", "", "", "", "Masraf", kurusMetni(gider), ""],
      ["Toplam", "", "", "", "Alınacak", kurusMetni(alinacak), ""],
      ["Toplam", "", "", "", "Masraf bakiyesi", kurusMetni(bakiye), ""],
    ];
    csvIndir(`ekstre-${ad || "muvekkil"}.csv`.replace(/[\\/:*?"<>|\s]+/g, "-"), csvMetni(["Tür", "Kayıt", "Tarih", "Dosya", "Açıklama", "Tutar", "Durum"], satirlar));
    setNot("Ekstre CSV olarak indirildi.");
  };
  return (
    <div>
      {eslesmemis}
      <div className="ayar-rakamlar mali-ekstre-rakam" role="group" aria-label="Ekstre özeti">
        <Rakam sayi={paraMetni(o?.tahsilat ?? {})} ad="Tahsilat (ekstre)" />
        <Rakam sayi={kurusMetni(gider)} ad="Masraf gideri" />
        <Rakam sayi={kurusMetni(alinacak)} ad="Alınacak masraf" />
        <div className={bakiye < 0 ? "mali-eksi" : ""}><Rakam sayi={kurusMetni(bakiye)} ad="Masraf bakiyesi" /></div>
      </div>
      <p className="small muted">Masraf bakiyesi: avans eksi masraf; eksi ise müvekkil ofise borçludur.</p>
      <div className="btn-row"><button type="button" className="btn" onClick={indir}>Ekstre indir</button>{not ? <span className="small muted" role="status">{not}</span> : null}</div>
      <section aria-label="Anlaşmalar">
        <h3 className="card-t dy-alt-baslik">Anlaşmalar<span className="count">{mali.anlasmalar.length}</span></h3>
        {mali.anlasmalar.length === 0 ? BOS("Anlaşma yok.") : null}
        <ul className="rows">
          {mali.anlasmalar.map((a) => (
            <li key={a.kayitNo} className="row tall">
              <span className="main">
                <span className="t">{a.tur || a.kayitNo} · {kurusMetni(a.tutar)}</span>
                <span className="s num">{a.kayitNo} · ödenen %{a.odenenOran}{a.dosya ? " · " : ""}<DosyaBaglantisi no={a.dosya} />{a.taksitler.length ? ` · ${a.taksitler.length} taksit` : ""}</span>
                {a.taksitler.map((t) => (
                  <span key={t.no} className="s num">Taksit {t.no}: {gunMetni(t.vade) || "vade yok"} · {kurusMetni(t.tutar)} · <span className={`chip ${DURUM_TON[t.durum] ?? ""}`}>{DURUM_AD[t.durum] ?? t.durum}</span></span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Tahsilatlar">
        <h3 className="card-t dy-alt-baslik">Tahsilatlar<span className="count">{tahsilatlar.length}</span></h3>
        {tahsilatlar.length === 0 ? BOS("Tahsilat yok.") : null}
        <ul className="rows">
          {tahsilatlar.map((t) => (
            <li key={t.id} className="row">
              <span className="main"><span className="t">{paraMetni({ [t.kod]: t.tutar })}</span><span className="s num">{gunMetni(t.tarih, t.ay)}{t.aciklama ? ` · ${t.aciklama}` : ""}{t.dosyaNo ? " · " : ""}<DosyaBaglantisi no={t.dosyaNo} /></span></span>
            </li>
          ))}
        </ul>
      </section>
      {mali.masraf ? (
        <section aria-label="Masraflar">
          <h3 className="card-t dy-alt-baslik">Masraflar<span className="count">{masrafSatirlari.length}</span></h3>
          {masrafSatirlari.length === 0 ? BOS("Masraf kaydı yok.") : <p className="small">Avans {kurusMetni(o?.tahsilEdilenMasraf ?? 0)} · masraf {kurusMetni(gider)} · bakiye {kurusMetni(bakiye)}</p>}
          <ul className="rows">
            {masrafSatirlari.map((s) => (
              <li key={s.id} className="row">
                <span className="main"><span className="t">{s.aciklama || s.kayitNo}</span><span className="s num">{gunMetni(s.tarih, s.ay)}{s.dosyaNo ? " · " : ""}<DosyaBaglantisi no={s.dosyaNo} /></span></span>
                <span className="num">{s.tur === "Avans" ? `+ ${kurusMetni(s.tutar)}` : `− ${kurusMetni(s.tutar)}`}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
