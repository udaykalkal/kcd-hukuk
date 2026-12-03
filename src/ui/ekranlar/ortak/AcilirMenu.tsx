import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { Kutucuk } from "../../ds/Kutucuk";
import { menuYeri, menuYeriSol } from "./menuYeri";

/** Under this width the menu is a sheet at the foot of the screen (components.css `.bw-sayfa`). */
const TELEFON = 600;

/**
 * A button that opens a short menu of `.mi` items (role "menuitem"). It closes on an outside click, on Escape (the focus
 * goes back to the button) and when an item is chosen; the arrow keys move between the items. The menu is placed from the
 * button's position, so a panel that clips its content does not cut it, and never past a screen edge; on a phone it is a
 * sheet at the foot of the screen.
 */
export function AcilirMenu({ etiket, baslik, ad, ikon, kisaAd, sinif = "btn", devre = false, hiza = "sag", yanAttr, children, onKapandi }: { /** "sol": the menu opens at the button's left edge (a button in the side menu). */ hiza?: "sag" | "sol"; /** Extra attributes of the button (a data marker the shell finds it by). */ yanAttr?: Record<string, string>; /** The name written beside the sign on a phone only. */ kisaAd?: string; etiket: string; /** Called when the menu has closed (by any way), so a caller can forget what it showed inside. */ onKapandi?: () => void; /** A sign drawn instead of the words; `etiket` is then only the name (the button's and the menu's). */ ikon?: IkonAd; baslik?: string; /** The button's spoken name when the shown text is only a sign. */ ad?: string; sinif?: string; devre?: boolean; children: (kapat: () => void) => ReactNode }) {
  const [konum, setKonum] = useState<{ top?: number; right?: number; left?: number; sayfa?: true } | null>(null);
  const dugme = useRef<HTMLButtonElement>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const acik = konum !== null;
  const oncekiAcik = useRef(false);
  useEffect(() => {
    if (oncekiAcik.current && !acik) onKapandi?.();
    oncekiAcik.current = acik;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acik]);

  function kapat(odakVer = false) {
    setKonum(null);
    if (odakVer) dugme.current?.focus();
  }

  function ac() {
    const r = dugme.current?.getBoundingClientRect();
    if (window.innerWidth <= TELEFON) setKonum({ sayfa: true });
    else if (hiza === "sol") setKonum({ top: (r?.bottom ?? 0) + 4, left: Math.max(8, r?.left ?? 0) });
    else setKonum({ top: (r?.bottom ?? 0) + 4, right: Math.max(8, window.innerWidth - (r?.right ?? 0)) });
  }

  // Re-anchor after a scroll, resize or menu content change. The dimensions
  // come from the menu itself, including when a phone is turned sideways.
  useLayoutEffect(() => {
    if (!acik) return;
    const menu = kutu.current;
    const button = dugme.current;
    if (!menu || !button) return;
    function yerlestir() {
      if (!menu || !button) return;
      const ekran = { en: window.innerWidth, boy: window.innerHeight };
      const yeni = ekran.en <= TELEFON ? { sayfa: true as const } :
        (hiza === "sol" ? menuYeriSol : menuYeri)(button.getBoundingClientRect(), { en: menu.offsetWidth, boy: menu.offsetHeight }, ekran);
      setKonum(once => {
        if (!once) return null;
        if ("sayfa" in yeni) return once.sayfa ? once : yeni;
        return once.top === yeni.top && once.right === (yeni as { right?: number }).right && once.left === (yeni as { left?: number }).left ? once : yeni;
      });
    }
    yerlestir();
    const izle = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(yerlestir);
    izle?.observe(menu);
    window.addEventListener("resize", yerlestir);
    window.addEventListener("scroll", yerlestir, true);
    return () => {
      izle?.disconnect();
      window.removeEventListener("resize", yerlestir);
      window.removeEventListener("scroll", yerlestir, true);
    };
  }, [acik]);

  useEffect(() => {
    if (!acik) return;
    kutu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled), [role="menuitemradio"]:not(:disabled)')?.focus();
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
    const ogeler = [...(kutu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])') ?? [])];
    const i = ogeler.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      (e.key === "Home" ? ogeler[0] : ogeler.at(-1))?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      ogeler[(i + 1) % ogeler.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      ogeler[(i - 1 + ogeler.length) % ogeler.length]?.focus();
    } else if (e.key === "Tab") setKonum(null);
  }

  return (
    <>
      <button ref={dugme} type="button" className={`${sinif} bw-menu-d`} aria-haspopup="menu" aria-expanded={acik} disabled={devre} {...yanAttr} {...(ikon ? { "aria-label": ad ?? etiket } : ad ? { "aria-label": ad } : {})} {...(baslik ? { title: baslik } : {})} onClick={() => (acik ? kapat() : ac())}>
        {ikon ? <><Ikon ad={ikon} />{kisaAd ? <span className="menu-kisa-ad">{kisaAd}</span> : null}</> : etiket}
      </button>
      {konum ? (
        <div ref={kutu} className={`pop open bw-pop${konum.sayfa ? " bw-sayfa" : ""}`} role="menu" aria-label={baslik ?? etiket} style={konum.sayfa ? {} : konum.left !== undefined ? { top: konum.top, left: konum.left } : { top: konum.top, right: konum.right }} onKeyDown={oklar}>
          <div className="menu">{children(() => kapat(true))}</div>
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
  // the agreed look (`menuler.png`): a tinted tile and the words; the destructive line is red and goes last
  const sinif = tehlikeli ? "mi mi-kutulu danger" : "mi mi-kutulu";
  const ic = (
    <>
      <Kutucuk ikon={ikon} ton={tehlikeli ? "red" : "blue"} boyut="sm" />
      <span className="mi-ad">{children}</span>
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
