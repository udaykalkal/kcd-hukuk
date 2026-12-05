import { useEffect, useRef, useState, type PointerEvent } from "react";

type HSV = [number, number, number];
function fromHex(hex: string): HSV {
  const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255) as HSV;
  const max=Math.max(r,g,b), delta=max-Math.min(r,g,b);
  const angle = !delta?0:max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta;
  return [((angle*60)%360+360)%360, max?100*delta/max:0,max*100];
}
function toHex([h,s,v]:HSV) {
  const channel=(n:number) => {
    const k=(n+h/60)%6;
    return Math.round(255*v/100*(1-s/100*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,"0");
  };
  return ("#"+[5,3,1].map(channel).join("")).toUpperCase();
}
export function OzelRenk({value, applied, save, onKapat}:{value:string;applied:boolean;save:(hex:string)=>void;onKapat:()=>void}) {
  // with no colour of one's own yet, "＋" already asked for the picker: there is no second button in between
  const [open,setOpen]=useState(!applied),[hsv,setHsv]=useState<HSV>(()=>fromHex(value)),[hex,setHex]=useState(value);
  const toggle=useRef<HTMLButtonElement>(null),odakla=useRef(false);
  useEffect(()=>{if(odakla.current&&toggle.current){odakla.current=false;toggle.current.focus();}});
  const valid=/^#[0-9a-f]{6}$/i.test(hex);
  const angle=hsv[0]*Math.PI/180;
  function pick(next:HSV){setHsv(next);setHex(toHex(next));}
  function drag(e:PointerEvent<HTMLDivElement>){
    const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)*2/r.width-1,y=(e.clientY-r.top)*2/r.height-1;
    pick([(Math.atan2(x,-y)*180/Math.PI+360)%360,100*Math.min(1,Math.hypot(x,y)),hsv[2]]);
  }
  function close(){setOpen(false);if(applied)odakla.current=true;else onKapat();}
  function apply(){save(hex.toUpperCase());odakla.current=true;setOpen(false);}
  return <div className="setting-color">
    {applied && <><button type="button" className="btn" ref={toggle} aria-expanded={open} aria-controls="custom-colour" onClick={()=>{setHex(value);setHsv(fromHex(value));setOpen(!open);}}>Özel rengi düzenle</button>
    <span className="small"><i className="colour-chip" style={{background:value}}/> {value}</span></>}
    {open && <div id="custom-colour" role="group" aria-label="Özel renk" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}}}>
      <div className="setting-wheel" aria-hidden="true"  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e);}}>
        <div style={{opacity:hsv[2]/100}}/><i style={{left:(50+49*Math.sin(angle)*hsv[1]/100)+"%",top:(50-49*Math.cos(angle)*hsv[1]/100)+"%"}}/>
      </div>
      <div className="colour-controls">{["Renk tonu","Doygunluk","Parlaklık"].map((name,i)=><label key={name}>{name}<input type="range" min="0" max={i===0?359:100} value={Math.round(hsv[i]!)} onChange={e=>{const next:HSV=[...hsv];next[i]=Number(e.target.value);pick(next);}}/></label>)}
      <label>HEX<input className="input" name="hex" value={hex} maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={!valid} aria-describedby={!valid?"colour-error":undefined} onChange={e=>{let v=e.target.value;if(v&&!v.startsWith("#"))v="#"+v;setHex(v);if(/^#[0-9a-f]{6}$/i.test(v))setHsv(fromHex(v));}}/></label>
      {!valid && <span id="colour-error" role="status">Altı basamaklı bir HEX kodu girin.</span>}
      <span><i className="colour-chip" style={{background:toHex(hsv)}}/> {toHex(hsv)}</span>
      <div className="btn-row"><button type="button" className="btn primary" disabled={!valid} onClick={apply}>Rengi uygula</button><button type="button" className="btn" onClick={close}>Vazgeç</button></div></div>
    </div>}
  </div>;
}
