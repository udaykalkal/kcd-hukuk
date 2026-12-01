import { useState } from "react";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut, useOturum } from "../../kancalar";
import { useYeni } from "../../app/yeniBaglam";
import { Bolum } from "../../ds";
import type { SiraSatiri } from "./siradaki";
/** The three steps of the list, in their order; only these ids are kept. */
const HAZIRLIK_ADIMLARI=["zaman","evrak","is"] as const;
export function DurusmaHazirligi({kisi,no,sira,isSayisi,belgeSayisi,git}:{kisi:string;no:string;sira:readonly SiraSatiri[];isSayisi:number;belgeSayisi:number;git:(s:"belgeler"|"is"|"ozet")=>void}){
 const yeni=useYeni();
 const durusma=sira.find(r=>r.tur==="durusma"&&!r.bekliyor);
 const bekleyen=sira.find(r=>r.tur==="durusma"&&r.bekliyor);
 const sonucKey=durusma?.anahtar ?? bekleyen?.anahtar ?? "tarihsiz";
 // the ticks are kept with the office (one setting per file, one entry per person and hearing), so they survive a reload and
 // a change of device; before the first write answer arrives the tick shows at once (2.24)
 const o=useOturum();
 const komut=useKomut();
 const ayar="hazirlik."+no;
 const girdi=kisi+"|"+sonucKey;
 const yazabilir=o.magaza!==null&&o.profil!==null;
 const saklanan:unknown=(o.magaza?.baglanti?.ayarlar[ayar] as Record<string,unknown>|undefined)?.[girdi];
 const kayitli=Array.isArray(saklanan)?HAZIRLIK_ADIMLARI.filter(id=>saklanan.includes(id)):[];
 const [yerel,setYerel]=useState<string[]|null>(null);
 const checked=yerel??kayitli;
 const sure=sira.find(r=>r.tur==="sure");
 const rows=[
  {id:"zaman",title:"Duruşma ve süreleri kontrol et",detail:sure?[sure.ne,sure.zaman].join(" · "):"Sıradaki kayıtlarda açık süre görünmüyor.",link:"Dosya özetini aç",go:()=>git("ozet")},
  {id:"evrak",title:"Duruşma evrakını incele",detail:belgeSayisi+" çalışma taslağı · Dosya klasörünü de kontrol edin.",link:"Belgeleri aç",go:()=>git("belgeler")},
  {id:"is",title:"Açık işleri gözden geçir",detail:isSayisi+" açık görev",link:"İş listesini aç",go:()=>git("is")}
 ];
 function toggle(id:string){
  const next=checked.includes(id)?checked.filter(k=>k!==id):[...checked,id];
  setYerel(next);
  if(!yazabilir)return;
  void komut.calistir("ayarYaz",{anahtar:ayar,deger:JSON.stringify({[girdi]:next})}).then(y=>{if(!alindi(y))setYerel(null);});
 }
 return <div className="dy-yigin"><Bolum baslik="Duruşma hazırlığı" etiket="Duruşma hazırlığı">
 <h3>{durusma?.ne ?? (bekleyen?"Duruşma sonucu bekleniyor":"Yeni duruşma tarihi görünmüyor")}</h3><p>{[durusma?.zaman??bekleyen?.zaman,durusma?.alt??bekleyen?.alt,no].filter(Boolean).join(" · ")}</p>
 <div className="prep-actions"><button className="btn primary" onClick={()=>yeni.ac("Not",{dosya:no})}>Hazırlık notu ekle</button><button className="btn" onClick={()=>yeni.ac("Görev",{dosya:no})}>Görev ekle</button></div></Bolum>
 <Bolum baslik="Hazırlık listem"><p className="small" role="status">{checked.length} / 3 gözden geçirildi · {yazabilir?"Dosyada saklanır":"Bağlı değil; yalnız bu ekranda"}</p>
 {rows.map(r=><div className="prep-row" key={r.id}><label><input type="checkbox" checked={checked.includes(r.id)} onChange={()=>toggle(r.id)}/><span>{r.title}<small>{r.detail}</small></span></label><button className="btn ghost sm" onClick={r.go}>{r.link}</button></div>)}</Bolum></div>;
}
