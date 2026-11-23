import { useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { MASRAF_EKRAN, masrafEkleAcik, masrafSatirlari } from "../../../alan/masraf/sorgular";
import { Ikon } from "../../app/Ikon";

export function MaliSayfa({ okuma }: { okuma: OfisIzgara | null }) {
  const [sekme, setSekme] = useState<"Gelir" | "Anlaşmalar" | "Masraf">("Gelir");
  const masraf = masrafSatirlari(okuma?.masraf);
  const masrafKaynak = okuma?.masraf ? "canli" : undefined;
  const baslik = sekme === "Masraf"
    ? ["Kayıt", "Tarih", "Nevi", "Açıklama", "Tutar"]
    : sekme === "Anlaşmalar"
      ? ["Müvekkil", "Dosya", "Tür", "Tutar", "Kalan"]
      : ["Tarih", "Müvekkil", "Dosya", "Tutar", "Not"];
  return (
    <div className="page mali">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {(["Gelir", "Anlaşmalar", "Masraf"] as const).map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}>{ad}</button>
          ))}
        </div>
      </div>
      <div className="toolbar">
        <span className="small muted">{sekme === "Masraf" ? MASRAF_EKRAN : "Tutarlar bu ekranda kalır, modele gitmez."}</span>
        <span className="grow" />
        <button type="button" className="btn primary" disabled={sekme === "Masraf" ? !masrafEkleAcik(masrafKaynak) : true} title={sekme === "Masraf" ? MASRAF_EKRAN : "Yazma kapalı. Satır eklenmez."}><Ikon ad="plus" />{sekme === "Gelir" ? "Tahsilat ekle" : sekme === "Masraf" ? "Masraf ekle" : "Anlaşma ekle"}</button>
      </div>
      <div className="grid-box">
        <table className="grid">
          <thead>
            <tr>{baslik.map((ad) => <th key={ad}><div className="th">{ad}</div></th>)}</tr>
          </thead>
          <tbody>
            {sekme === "Masraf" && masraf.durum === "okundu" && masraf.satirlar.length > 0 ? masraf.satirlar.map((s) => (
              <tr key={s.kayit || `${s.tarih}-${s.tutar}`}>
                <td className="num">{s.kayit}</td>
                <td className="num">{s.tarih}</td>
                <td>{s.nevi}</td>
                <td>{s.aciklama}</td>
                <td className="num">{s.tutar}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={baslik.length}>
                  <div className="empty">
                    <div className="art neutral"><Ikon ad="coins" /></div>
                    <h3>{sekme === "Masraf" ? (masraf.durum === "okundu" ? "Defterde satır yok" : "Masraf defteri bu okumada yok") : `${sekme} okunmadı`}</h3>
                    <p>{sekme === "Masraf" ? "Kaydedilmedi. Deftere yazılmadı." : "Önce tablolara bağlanın."}</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
