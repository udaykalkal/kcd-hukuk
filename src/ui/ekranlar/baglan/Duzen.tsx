import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { useOturum } from "../../kancalar";

const SONUC_AD: Record<string, string> = { uygulandi: "uygulandı", kaydedildi: "kaydedildi", zatenVar: "zaten var", elle: "elle bakılmalı", hata: "yapılamadı" };

/**
 * Tablo düzeni: the numbered format steps (docs/sozlesme/genel.md §10). First a plan that writes nothing; then one
 * confirm by a named person, who types their own short name. Never started by opening the app.
 */
export function DuzenPaneli() {
  const o = useOturum();
  const [onay, setOnay] = useState("");
  if (!o.magaza) return null;
  const { plan, sonuc, calisiyor } = o.duzen;
  const say = (d: string) => (plan ?? []).reduce((n, p) => n + p.birimler.filter((b) => b.durum === d).length, 0);

  return (
    <section className="card" aria-label="Tablo düzeni">
      <div className="card-h"><h2 className="card-t">Tablo düzeni</h2></div>
      <div className="card-b">
        <p className="small muted">Sütun ekler, açılır liste, koruma ve başlık dondurma yapar. Hiçbir değeri ve sütunu silmez; yeni sütunlar en sağa eklenir.</p>
        <button type="button" className="btn" disabled={calisiyor} onClick={() => void o.islem.duzenPlani()}>Tablo düzenini denetle</button>
        {plan ? (
          <>
            <p role="status" className="small">
              {say("uygulanacak")} adım yapılacak · {say("kaydedilecek")} yalnız kaydedilecek · {say("uygulanmis")} tamam · {say("elle")} elle bakılmalı · {say("kosullu")} bekliyor
            </p>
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
        {o.red && (plan || sonuc) ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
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
    </section>
  );
}
