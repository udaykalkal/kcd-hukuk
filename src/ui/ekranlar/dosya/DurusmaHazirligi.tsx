import { useState } from "react";
import { useYeni } from "../../app/yeniBaglam";
import { Bolum } from "../../ds";
import type { SiraSatiri } from "./siradaki";
export function DurusmaHazirligi({kisi,no,sira,isSayisi,belgeSayisi,git}:{kisi:string;no:string;sira:readonly SiraSatiri[];isSayisi:number;belgeSayisi:number;git:(s:"belgeler"|"is"|"ozet")=>void}){
 const yeni=useYeni();
 const durusma=sira.find(r=>r.tur==="durusma"&&!r.bekliyor);
 const bekleyen=sira.find(r=>r.tur==="durusma"&&r.bekliyor);
 const sonucKey=durusma?.anahtar ?? bekleyen?.anahtar ?? "tarihsiz";
 const key="kcd2:hazirlik:"+JSON.stringify([kisi,no,sonucKey]);
 const [checked,setChecked]=useState<string[]>(()=>{try{const saved:unknown=JSON.parse(sessionStorage.getItem(key)||"[]");return Array.isArray(saved)?["zaman","evrak","is"].filter(id=>saved.includes(id)):[]}catch{return []}});
 const sure=sira.find(r=>r.tur==="sure");
 const rows=[
  {id:"zaman",title:"Duruşma ve süreleri kontrol et",detail:sure?[sure.ne,sure.zaman].join(" · "):"Sıradaki kayıtlarda açık süre görünmüyor.",link:"Dosya özetini aç",go:()=>git("ozet")},
  {id:"evrak",title:"Duruşma evrakını incele",detail:belgeSayisi+" çalışma taslağı · Dosya klasörünü de kontrol edin.",link:"Belgeleri aç",go:()=>git("belgeler")},
  {id:"is",title:"Açık işleri gözden geçir",detail:isSayisi+" açık görev",link:"İş listesini aç",go:()=>git("is")}
 ];
 function toggle(id:string){const next=checked.includes(id)?checked.filter(k=>k!==id):[...checked,id];setChecked(next);try{sessionStorage.setItem(key,JSON.stringify(next))}catch{/* Session memory remains available. */}}
 return <div className="dy-yigin"><Bolum baslik="Duruşma hazırlığı" etiket="Duruşma hazırlığı">
 <h3>{durusma?.ne ?? (bekleyen?"Duruşma sonucu bekleniyor":"Yeni duruşma tarihi görünmüyor")}</h3><p>{[durusma?.zaman??bekleyen?.zaman,durusma?.alt??bekleyen?.alt,no].filter(Boolean).join(" · ")}</p>
 <div className="prep-actions"><button className="btn primary" onClick={()=>yeni.ac("Not",{dosya:no})}>Hazırlık notu ekle</button><button className="btn" onClick={()=>yeni.ac("Görev",{dosya:no})}>Görev ekle</button></div></Bolum>
 <Bolum baslik="Hazırlık listem"><p className="small" role="status">{checked.length} / 3 gözden geçirildi · Bu sekmede</p>
 {rows.map(r=><div className="prep-row" key={r.id}><label><input type="checkbox" checked={checked.includes(r.id)} onChange={()=>toggle(r.id)}/><span>{r.title}<small>{r.detail}</small></span></label><button className="btn ghost sm" onClick={r.go}>{r.link}</button></div>)}</Bolum></div>;
}
