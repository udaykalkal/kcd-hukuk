import { useState } from "react";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut, useOturum } from "../../kancalar";
import { useYeni } from "../../app/yeniBaglam";
import { Bolum, Dugme } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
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
  {id:"zaman",ikon:"calendar" as const,ton:"blue" as const,title:"Duruşma ve süreleri kontrol et",detail:sure?[sure.ne,sure.zaman].join(" · "):"Sıradaki kayıtlarda açık süre görünmüyor.",link:"Dosya özetini aç",go:()=>git("ozet")},
  {id:"evrak",ikon:"file" as const,ton:"purple" as const,title:"Duruşma evrakını incele",detail:belgeSayisi+" çalışma taslağı · Dosya klasörünü de kontrol edin.",link:"Belgeleri aç",go:()=>git("belgeler")},
  {id:"is",ikon:"gorev" as const,ton:"green" as const,title:"Açık işleri gözden geçir",detail:isSayisi+" açık görev",link:"İş listesini aç",go:()=>git("is")}
 ];
 function toggle(id:string){
  const next=checked.includes(id)?checked.filter(k=>k!==id):[...checked,id];
  setYerel(next);
  if(!yazabilir)return;
  void komut.calistir("ayarYaz",{anahtar:ayar,deger:JSON.stringify({[girdi]:next})}).then(y=>{if(!alindi(y))setYerel(null);});
 }
 // the hearing itself and the file code are in the header strip above the tabs: only the check list is drawn here
 return <div className="dy-yigin">
 {!durusma&&!bekleyen?<p className="small muted">Yeni duruşma tarihi görünmüyor.</p>:null}
 <Bolum baslik="Hazırlık listem" etiket="Hazırlık listem" eylemler={<><Dugme tur="cerceveli" onClick={()=>yeni.ac("Not",{dosya:no})}>Hazırlık notu ekle</Dugme><Dugme tur="yazi" onClick={()=>yeni.ac("Görev",{dosya:no})}>Görev ekle</Dugme></>}>
 <p className="small" role="status">{checked.length} / 3 gözden geçirildi · {yazabilir?"Dosyada saklanır":"Bağlı değil; yalnız bu ekranda"}</p>
 <ul className="lk-l">{rows.map(r=><KayitSatiri key={r.id} ton="deniz" ikon={r.ikon} kutuTon={r.ton} baslik={r.title} alt={r.detail} eylemler={<><Dugme tur="yazi" kucuk onClick={r.go}>{r.link}</Dugme><input type="checkbox" className="dy-hazirlik-tik" aria-label={r.title} checked={checked.includes(r.id)} onChange={()=>toggle(r.id)}/></>}/>)}</ul></Bolum></div>;
}
