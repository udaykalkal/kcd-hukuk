import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";

/**
 * A button that opens a short menu of `.mi` items (role "menuitem"). It closes on an outside click, on Escape (the focus
 * goes back to the button) and when an item is chosen; the arrow keys move between the items. The menu is placed from the
 * button's position, so a panel that clips its content does not cut it.
 */
export function AcilirMenu({ etiket, baslik, ad, ikon, sinif = "btn", devre = false, children }: { etiket: string; /** A sign drawn instead of the words; `etiket` is then only the name (the button's and the menu's). */ ikon?: IkonAd; baslik?: string; /** The button's spoken name when the shown text is only a sign. */ ad?: string; sinif?: string; devre?: boolean; children: (kapat: () => void) => ReactNode }) {
  const [konum, setKonum] = useState<{ top: number; right: number } | null>(null);
  const dugme = useRef<HTMLButtonElement>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const acik = konum !== null;

  function kapat(odakVer = false) {
    setKonum(null);
    if (odakVer) dugme.current?.focus();
  }

  function ac() {
    const r = dugme.current?.getBoundingClientRect();
    setKonum({ top: (r?.bottom ?? 0) + 4, right: Math.max(8, window.innerWidth - (r?.right ?? 0)) });
  }

  useEffect(() => {
    if (!acik) return;
    kutu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const disTik = (e: MouseEvent) => {
      const h = e.target as Node;
      if (!kutu.current?.contains(h) && !dugme.current?.contains(h)) setKonum(null);
    };
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setKonum(null);
        dugme.current?.focus();
      }
    };
    document.addEventListener("mousedown", disTik);
    document.addEventListener("keydown", tus, true);
    return () => {
      document.removeEventListener("mousedown", disTik);
      document.removeEventListener("keydown", tus, true);
    };
  }, [acik]);

  function oklar(e: React.KeyboardEvent) {
    const ogeler = [...(kutu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const i = ogeler.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      ogeler[(i + 1) % ogeler.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      ogeler[(i - 1 + ogeler.length) % ogeler.length]?.focus();
    } else if (e.key === "Tab") setKonum(null);
  }

  return (
    <>
      <button ref={dugme} type="button" className={`${sinif} bw-menu-d`} aria-haspopup="menu" aria-expanded={acik} disabled={devre} {...(ikon ? { "aria-label": ad ?? etiket } : ad ? { "aria-label": ad } : {})} {...(baslik ? { title: baslik } : {})} onClick={() => (acik ? kapat() : ac())}>
        {ikon ? <Ikon ad={ikon} /> : etiket}
      </button>
      {konum ? (
        <div ref={kutu} className="pop open bw-pop" role="menu" aria-label={baslik ?? etiket} style={{ top: konum.top, right: konum.right }} onKeyDown={oklar}>
          <div className="menu">{children(() => kapat())}</div>
        </div>
      ) : null}
    </>
  );
}

/**
 * One item of an `AcilirMenu`: the icon in the left column, then the words. A `href` makes it a link (`yeniSekme` opens it in
 * a new tab); otherwise it is a button. A `tehlikeli` item (it moves something out of sight) is coloured and goes last,
 * after a `MenuAyirac`. A menu offers only what is valid for the record's state: an item that cannot work is not drawn.
 */
export function MenuOgesi({ ikon, children, onClick, href, yeniSekme = false, tehlikeli = false, devre = false, baslik }: { ikon: IkonAd; children: ReactNode; onClick?: () => void; href?: string; yeniSekme?: boolean; tehlikeli?: boolean; /** Disabled, with `baslik` saying why. Use it only for a state that will change while the menu stays; otherwise leave the item out. */ devre?: boolean; baslik?: string }) {
  const sinif = tehlikeli ? "mi danger" : "mi";
  const ic = (
    <>
      <Ikon ad={ikon} />
      <span>{children}</span>
    </>
  );
  if (href) {
    return (
      <a role="menuitem" className={sinif} href={href} {...(yeniSekme ? { target: "_blank", rel: "noopener" } : {})} {...(onClick ? { onClick } : {})}>
        {ic}
      </a>
    );
  }
  return (
    <button type="button" role="menuitem" className={sinif} disabled={devre} {...(baslik ? { title: baslik } : {})} {...(onClick ? { onClick } : {})}>
      {ic}
    </button>
  );
}

/** The line between the everyday items of a menu and the one that moves a record away. */
export function MenuAyirac() {
  return <div className="menu-sep" role="separator" />;
}
