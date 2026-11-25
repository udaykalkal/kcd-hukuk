import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Kart, Pencere } from "../../ds";
import { useOturum } from "../../kancalar";

const SONUC_AD: Record<string, string> = { uygulandi: "uygulandı", kaydedildi: "kaydedildi", zatenVar: "zaten var", elle: "elle bakılmalı", hata: "yapılamadı" };

/**
 * Tablo düzeni: the numbered format steps (docs/sozlesme/genel.md §10). First a plan that writes nothing; then one
 * confirm by a named person, who types their own short name. Never started by opening the app. The card runs the check and
 * says what it found; the files, the confirmation and the result are in the window.
 */
export function DuzenPaneli() {
  const o = useOturum();
  const [onay, setOnay] = useState("");
  const [acik, setAcik] = useState(false);
  if (!o.magaza) return null;
  const { plan, sonuc, calisiyor } = o.duzen;
  const say = (d: string) => (plan ?? []).reduce((n, p) => n + p.birimler.filter((b) => b.durum === d).length, 0);
  const hata = o.red && (plan || sonuc) ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null;

  return (
    <Kart
      baslik="Tablo düzeni"
      aciklama="Sütun ekler, açılır liste, koruma ve başlık dondurma yapar. Hiçbir değeri ve sütunu silmez; yeni sütunlar en sağa eklenir."
      durum={plan ? `${say("uygulanacak")} adım yapılacak · ${say("kaydedilecek")} yalnız kaydedilecek · ${say("uygulanmis")} tamam · ${say("elle")} elle bakılmalı · ${say("kosullu")} bekliyor` : "Henüz denetlenmedi"}
      dugmeler={
        <>
          <button type="button" className="btn" disabled={calisiyor} onClick={() => void o.islem.duzenPlani()}>Tablo düzenini denetle</button>
          {plan || sonuc ? <button type="button" className="btn ghost" onClick={() => setAcik(true)}>Ayrıntı ve güncelleme</button> : null}
        </>
      }
    >
      {calisiyor && !acik ? <p role="status" className="small">Çalışıyor…</p> : null}
      {acik ? null : hata}
      {acik ? (
        <Pencere baslik="Tablo düzeni" boyut="genis" onKapat={() => setAcik(false)}>
          <div className="pencere-form">
            {plan ? (
              <>
                <ul className="set-list">
                  {plan.map((p) => (
                    <li key={p.girdi.dosyaId} className="set-row">
                      <span className="set-n">{p.girdi.dosya}</span>
                      <span className="set-status">
                        {p.dilYanlis ? "dil/saat dilimi yanlış, adım uygulanmaz" : p.yeniSurum.length ? "daha yeni bir sürüm düzenlemiş, yalnız okunur" : `${p.birimler.filter((b) => b.durum === "uygulanacak").length} yapılacak`}
                      </span>
                    </li>
                  ))}
                </ul>
                {o.profil ? (
                  <form
                    aria-label="Düzen onayı"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void o.islem.duzenUygula(onay);
                      setOnay("");
                    }}
                  >
                    <label className="small" htmlFor="duzen-onay">Onaylamak için kısa adınızı yazın ({o.profil.kisa})</label>
                    <input id="duzen-onay" className="input" autoComplete="off" value={onay} onChange={(e) => setOnay(e.target.value)} />
                    <button type="submit" className="btn primary" disabled={calisiyor || say("uygulanacak") + say("kaydedilecek") === 0}>Güncelle</button>
                  </form>
                ) : (
                  <p className="small muted">Güncellemek için önce kimin çalıştığını seçin.</p>
                )}
              </>
            ) : null}
            {calisiyor ? <p role="status" className="small">Çalışıyor…</p> : null}
            {hata}
            {sonuc ? (
              <ul className="set-list" aria-label="Düzen sonucu">
                {sonuc.flatMap((s) => s.sonuclar.map((x) => (
                  <li key={`${s.dosya}-${x.birim}`} className="set-row">
                    <span className="set-n">{x.birim}</span>
                    <span className="set-status">{SONUC_AD[x.sonuc] ?? x.sonuc}{x.neden ? ` · ${x.neden}` : ""}</span>
                  </li>
                )))}
              </ul>
            ) : null}
          </div>
        </Pencere>
      ) : null}
    </Kart>
  );
}
