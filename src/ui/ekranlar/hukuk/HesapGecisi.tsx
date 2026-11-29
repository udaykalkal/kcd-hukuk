import type { MouseEvent } from "react";

export function HesapGecisi({sonuca=false}:{sonuca?:boolean}) {
  function git(e:MouseEvent<HTMLButtonElement>) {
    const sayfa=e.currentTarget.closest(".hk-sayfa");
    const hedef=sayfa?.querySelector<HTMLElement>(sonuca?".hk-son":".hk-baslik");
    if (!hedef) return;
    hedef.tabIndex=-1;
    hedef.focus({preventScroll:true});
    hedef.scrollIntoView({block:"start"});
  }
  return <button className="btn ghost sm hesap-gecisi" type="button" onClick={git}>{sonuca?"Sonuca git":"Girdilere dön"}</button>;
}
