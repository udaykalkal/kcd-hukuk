const YOL = {
  sun: '<circle cx="8" cy="8" r="2.75"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05"/>',
  folder: '<path d="M1.75 4.25c0-.55.45-1 1-1h3.4l1.4 1.5h5.7c.55 0 1 .45 1 1v6.5c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1z"/>',
  calendar: '<rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M2 6.5h12M5.25 1.75v2.5M10.75 1.75v2.5"/>',
  file: '<path d="M4 1.75h5.25L12.5 5v8.25c0 .55-.45 1-1 1H4c-.55 0-1-.45-1-1v-10.5c0-.55.45-1 1-1z"/><path d="M9 1.75V5.25h3.5M5.5 8.25h5M5.5 10.75h3.5"/>',
  coins: '<ellipse cx="6.5" cy="5" rx="4.25" ry="2"/><path d="M2.25 5v3c0 1.1 1.9 2 4.25 2s4.25-.9 4.25-2V5"/><path d="M5 11.6c.5.25 1.15.4 1.85.4 2.35 0 4.25-.9 4.25-2"/><path d="M13.75 7.5v3.25c0 1.1-1.9 2-4.25 2"/>',
  scale: '<path d="M8 2v12M4.5 14h7M3 4.5h10M3 4.5L1.5 9c0 .9.7 1.5 1.5 1.5S4.5 9.9 4.5 9zM13 4.5L11.5 9c0 .9.7 1.5 1.5 1.5s1.5-.6 1.5-1.5z"/>',
  spark: '<path d="M8 1.75l1.4 3.6c.15.4.45.7.85.85L13.85 7.6l-3.6 1.4c-.4.15-.7.45-.85.85L8 13.45 6.6 9.85c-.15-.4-.45-.7-.85-.85L2.15 7.6l3.6-1.4c.4-.15.7-.45.85-.85z"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5l3.5 3.5"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  receipt: '<path d="M3.5 1.75h9v12.5l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1z"/><path d="M5.75 5.25h4.5M5.75 8h4.5"/>',
  note: '<path d="M3 2.5h10v8L9.5 14H3z"/><path d="M9.5 14v-3.5H13M5.5 5.5h5M5.5 8h3"/>',
  mail: '<rect x="1.75" y="3.5" width="12.5" height="9" rx="1.25"/><path d="M2 4.5l6 4.5 6-4.5"/>',
  lock: '<rect x="3.25" y="7" width="9.5" height="6.75" rx="1.25"/><path d="M5.25 7V5.25a2.75 2.75 0 015.5 0V7"/>',
  more: '<path d="M3.5 8h.01M8 8h.01M12.5 8h.01" stroke-width="2.4"/>',
  check: '<path d="M3.25 8.25l3 3 6.5-6.5"/>',
  chevL: '<path d="M10 3.5L5.5 8 10 12.5"/>',
  chevR: '<path d="M6 3.5L10.5 8 6 12.5"/>',
  chevD: '<path d="M3.5 6L8 10.5 12.5 6"/>',
  railCollapse: '<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M6 2.5v11M10.5 6.25L8.75 8l1.75 1.75"/>',
  railExpand: '<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M6 2.5v11M9 6.25L10.75 8 9 9.75"/>',
  user: '<circle cx="8" cy="5.25" r="2.75"/><path d="M2.75 13.75c.5-2.6 2.6-4 5.25-4s4.75 1.4 5.25 4"/>',
  building: '<rect x="3" y="2" width="10" height="12" rx="1"/><path d="M6 5h.01M10 5h.01M6 8h.01M10 8h.01M6.5 14v-2.5h3V14"/>',
  users: '<circle cx="6" cy="5.5" r="2.5"/><path d="M1.75 13.5c.4-2.3 2.1-3.5 4.25-3.5s3.85 1.2 4.25 3.5M10.5 3.25a2.5 2.5 0 010 4.75M11.75 10.1c1.4.4 2.25 1.5 2.5 3.4"/>',
  signal: '<circle cx="8" cy="8" r="2"/><path d="M4.5 4.5a5 5 0 000 7M11.5 4.5a5 5 0 010 7"/>',
  cloudOff: '<path d="M2.25 2.25l11.5 11.5M5.5 4.1A4 4 0 0111.6 6.5 3 3 0 0113 12M10.5 12.5H4.5a3 3 0 01-.9-5.85"/>',
  moon: '<path d="M13.25 9.5A5.5 5.5 0 016.5 2.75a5.5 5.5 0 106.75 6.75z"/>',
  monitor: '<rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1"/><path d="M5.5 13.75h5M8 11v2.75"/>',
  hourglass: '<path d="M4 1.75h8M4 14.25h8M4.75 1.75c0 3 3.25 3.75 3.25 6.25S4.75 11.25 4.75 14.25M11.25 1.75c0 3-3.25 3.75-3.25 6.25s3.25 3.25 3.25 6.25"/>',
  send: '<path d="M8 13V3M3.75 7.25L8 3l4.25 4.25"/>',
  paperclip: '<path d="M13 7.5l-5.25 5.25a3.18 3.18 0 01-4.5-4.5L8.5 3a2.12 2.12 0 013 3l-5.25 5.25a1.06 1.06 0 01-1.5-1.5L9.5 4.9"/>',
  table: '<rect x="2" y="2.5" width="12" height="11" rx="1.25"/><path d="M2 6h12M2 9.5h12M6.25 6v7.5"/>',
  alignL: '<path d="M2.5 3.5h11M2.5 6.5h7M2.5 9.5h11M2.5 12.5h7"/>',
  alignC: '<path d="M2.5 3.5h11M4.5 6.5h7M2.5 9.5h11M4.5 12.5h7"/>',
  alignR: '<path d="M2.5 3.5h11M6.5 6.5h7M2.5 9.5h11M6.5 12.5h7"/>',
  alignJ: '<path d="M2.5 3.5h11M2.5 6.5h11M2.5 9.5h11M2.5 12.5h11"/>',
  listBul: '<path d="M6 4h7.5M6 8h7.5M6 12h7.5M2.5 4h.01M2.5 8h.01M2.5 12h.01"/>',
  listNum: '<path d="M6.5 4h7M6.5 8h7M6.5 12h7M2.25 3.1l1-.6V5.5M2 7.4c.2-.7 1.9-.7 1.9.3 0 .7-1.9 1.3-1.9 2h2M2 11.3h1.6l-.8.9c.6 0 1 .3 1 .8s-.5.9-1.1.9-.8-.2-.9-.5"/>',
  indentIn: '<path d="M2.5 3.5h11M7.5 6.5h6M7.5 9.5h6M2.5 12.5h11M2.5 6l3 2-3 2z"/>',
  indentOut: '<path d="M2.5 3.5h11M7.5 6.5h6M7.5 9.5h6M2.5 12.5h11M5.5 6l-3 2 3 2z"/>',
  undo: '<path d="M3.5 6.5h6a3.5 3.5 0 010 7H6M3.5 6.5L6 4M3.5 6.5L6 9"/>',
  redo: '<path d="M12.5 6.5h-6a3.5 3.5 0 000 7H10M12.5 6.5L10 4M12.5 6.5L10 9"/>',
  clearFormat: '<path d="M2.75 3.5h8M6.75 3.5v8M9.5 9.5l4 4M13.5 9.5l-4 4"/>',
  // --- Hukuk-office kinds. Same grid, same 1.5 stroke, outline only. ---
  icra: '<circle cx="8" cy="3.9" r="2.15"/><path d="M8 6.05v2.2M3.75 8.25h8.5c.55 0 1 .45 1 1v1.25h-10.5V9.25c0-.55.45-1 1-1zM2.75 13.5h10.5"/>',
  ceza: '<path d="M8 1.75l5 1.75v4c0 3-2.1 5.2-5 6.75C5.1 12.7 3 10.5 3 7.5v-4z"/><path d="M8 5v4"/>',
  arabuluculuk: '<path d="M1.5 5.5h2v6h-2zM12.5 5.5h2v6h-2z"/><path d="M3.5 6.25l3-1.5 2 .75 2.25-.75 1.75 1M3.5 10.75l3.5 2.5c.5.35 1.2.2 1.45-.3M8.3 12.9c.5.35 1.3.2 1.6-.4L12.5 8.8V6.5M5.75 8.5l2.25 1.75 1.75-1.5"/>',
  sorusturma: '<path d="M7.5 14.25H4c-.55 0-1-.45-1-1v-10.5c0-.55.45-1 1-1h4.5L11.5 4.5V6"/><path d="M8 1.75V4.5h3.5M5.25 6.75h2.5"/><circle cx="10.5" cy="10.5" r="2.75"/><path d="M12.5 12.5l2 2"/>',
  sirket: '<rect x="3.25" y="1.75" width="9.5" height="12.5" rx="1"/><path d="M6 4.75h.01M10 4.75h.01M6 7.5h.01M10 7.5h.01M6.75 14.25v-3h2.5v3"/>',
  durusma: '<path d="M6.2 4.3L8.7 1.8l4 4-2.5 2.5z"/><path d="M7.9 6.6L2.75 11.75M8.5 13.75h5"/>',
  mahkeme: '<path d="M1.75 6L8 2.25 14.25 6z"/><path d="M3.5 7.25v4.5M6.25 7.25v4.5M9.75 7.25v4.5M12.5 7.25v4.5M1.75 13.75h12.5"/>',
  gorev: '<rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2"/><path d="M5.25 8.25l2 2 3.5-4"/>',
  tebligat: '<rect x="1.75" y="3.5" width="12.5" height="9" rx="1.5"/><path d="M2.25 4.5L8 8.75l5.75-4.25"/><circle cx="8" cy="10.25" r="1"/>',
  dilekce: '<path d="M8.5 14.25H4c-.55 0-1-.45-1-1v-10.5c0-.55.45-1 1-1h5.25L12.5 5v2"/><path d="M9 1.75V5.25h3.5M5.5 7h3M5.5 9.5h1.5"/><path d="M9.5 12.75l3.25-3.25 1.5 1.5-3.25 3.25-2 .5z"/>',
  sablon: '<path d="M2.75 5.25c0-.55.45-1 1-1h4l2.75 2.75v6.25c0 .55-.45 1-1 1h-5.75c-.55 0-1-.45-1-1z"/><path d="M7.75 4.25V7h2.75"/><path d="M5.5 4.25v-1.5c0-.55.45-1 1-1h4l2.75 2.75v5.75c0 .55-.45 1-1 1h-.75"/>',
  tahsilat: '<circle cx="10" cy="8" r="4.25"/><path d="M1.5 8h5.25M4.75 5.75L7 8l-2.25 2.25"/>',
  masraf: '<circle cx="6" cy="8" r="4.25"/><path d="M10.5 8h4.5M12.75 5.75L15 8l-2.25 2.25"/>',
  anlasma: '<path d="M8.5 14.25H4c-.55 0-1-.45-1-1v-10.5c0-.55.45-1 1-1h5.25L12.5 5v3"/><path d="M9 1.75V5.25h3.5M5.5 5.75h2"/><path d="M5 11.5c.6-1.3 1.2-1.9 1.7-1.3s.8.9 1.4-.2 1.1.2 1.8-.5"/><path d="M10 13.5h3.5"/>',
  taksit: '<path d="M13.75 7V4.5c0-.83-.67-1.5-1.5-1.5h-8.5c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5H7"/><path d="M2.25 6.5h11.5M5.25 1.75v2.5M10.75 1.75v2.5"/><circle cx="11.25" cy="11.25" r="2.75"/>',
  makbuz: '<path d="M3.25 1.75h9.5v12.5l-1.6-1.1-1.6 1.1-1.55-1.1-1.55 1.1-1.6-1.1-1.6 1.1z"/><path d="M5.75 5.25h4.5M5.75 8h4.5"/>',
  not: '<path d="M3 2.75c0-.55.45-1 1-1h8c.55 0 1 .45 1 1V9l-4.25 4.25H4c-.55 0-1-.45-1-1z"/><path d="M8.75 13.25V10c0-.55.45-1 1-1H13M5.5 5.25h5M5.5 7.25h3"/>',
  saat: '<circle cx="8" cy="8" r="6"/><path d="M8 4.75V8l2.25 1.5"/>',
  drive: '<path d="M1.75 4.25c0-.55.45-1 1-1h3.4l1.4 1.5h5.7c.55 0 1 .45 1 1v6.5c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1z"/><path d="M5.75 11.25a1.5 1.5 0 01.2-2.9 2.25 2.25 0 014.2.6 1.15 1.15 0 01-.15 2.3z"/>',
  indir: '<path d="M8 2v8M4.75 7l3.25 3.25L11.25 7M3 13.5h10"/>',
  yukle: '<path d="M8 10.25V2.25M4.75 5L8 1.75 11.25 5M3 13.5h10"/>',
  arsiv: '<rect x="1.75" y="2.75" width="12.5" height="3" rx="1"/><path d="M2.75 5.75v6.5c0 .55.45 1 1 1h8.5c.55 0 1-.45 1-1v-6.5M6.25 8.75h3.5"/>',
  duzenle: '<path d="M10.75 2.5l2.75 2.75L5.5 13.25l-3.25.75.75-3.25zM9.25 4l2.75 2.75"/>',
  kopyala: '<rect x="5.5" y="5.5" width="8.25" height="8.25" rx="1.5"/><path d="M10.5 5.5V3.75c0-.55-.45-1-1-1H3.75c-.55 0-1 .45-1 1V9.5c0 .55.45 1 1 1H5.5"/>',
  bagla: '<path d="M6.75 9.25a2.75 2.75 0 003.9 0l2.35-2.35a2.75 2.75 0 00-3.9-3.9l-.7.7M9.25 6.75a2.75 2.75 0 00-3.9 0L3 9.1a2.75 2.75 0 003.9 3.9l.7-.7"/>',
  ayir: '<path d="M6.9 4.6l.7-.7a2.75 2.75 0 013.9 3.9l-.8.8M9.1 11.4l-.7.7a2.75 2.75 0 01-3.9-3.9l.8-.8M5.5 2.25v1.5M2.25 5.5h1.5M10.5 12.25v1.5M12.25 10.5h1.5"/>',
  birlestir: '<path d="M3 3.5h2.5C7 3.5 8 4.5 8 6v6.75M13 3.5h-2.5C9 3.5 8 4.5 8 6M5.5 10.75L8 13.25l2.5-2.5"/>',
  filtre: '<path d="M2.25 3h11.5L9.5 8.25v4.5l-3-1.5v-3z"/>',
  sirala: '<path d="M5 13V3M2.5 5.5L5 3l2.5 2.5M11 3v10M8.5 10.5L11 13l2.5-2.5"/>',
  genislet: '<path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9"/>',
  daralt: '<path d="M10 2.5v3.5h3.5M6 13.5V10H2.5M14 2l-4 4M2 14l4-4"/>',
  ayarlar: '<path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6"/><circle cx="10" cy="4.5" r="1.5"/><circle cx="6" cy="11.5" r="1.5"/>',
  kisiEkle: '<circle cx="6.5" cy="5.25" r="2.75"/><path d="M1.75 13.75c.5-2.6 2.2-4 4.75-4M12 8.5v5M9.5 11h5"/>',
  uyari: '<path d="M8 2.25L14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.75h.01"/>',
  bilgi: '<circle cx="8" cy="8" r="6"/><path d="M8 7.25v4M8 4.75h.01"/>',
  onay: '<circle cx="8" cy="8" r="6"/><path d="M5.25 8.25l2 2 3.5-4"/>',
  kilit: '<rect x="3.25" y="7" width="9.5" height="6.75" rx="1.5"/><path d="M5.25 7V5a2.75 2.75 0 015.5 0v2"/>',
  yenile: '<path d="M13.25 8a5.25 5.25 0 01-9.2 3.5M2.75 8a5.25 5.25 0 019.2-3.5M12.5 1.75v3h-3M3.5 14.25v-3h3"/>',
  disaAktar: '<path d="M9 2.5h4.5V7M13.5 2.5l-6 6M11.5 9.5v3c0 .55-.45 1-1 1H4c-.55 0-1-.45-1-1V6c0-.55.45-1 1-1h3"/>',
  yazdir: '<path d="M4.5 5.5V2.25h7V5.5M4.5 11H3c-.55 0-1-.45-1-1V6.5c0-.55.45-1 1-1h10c.55 0 1 .45 1 1V10c0 .55-.45 1-1 1h-1.5M4.5 9h7v5h-7z"/>',
  hukuk: '<path d="M2.75 12.75V3.25c0-.7.55-1.25 1.25-1.25h8.75v10.25H4c-.7 0-1.25.55-1.25 1.25zm0 0c0 .7.55 1.25 1.25 1.25h8.75v-2M6 4.75h4.5"/>',
  ictihat: '<path d="M2.75 12.5V3.25c0-.7.55-1.25 1.25-1.25h8.25v4.5"/><path d="M2.75 12.5c0-.7.55-1.25 1.25-1.25h2.25M4 14.25h2.5"/><circle cx="10" cy="10.5" r="2.5"/><path d="M11.9 12.4l2.1 2.1"/>',
  hesap: '<rect x="3" y="1.75" width="10" height="12.5" rx="1.5"/><path d="M5.5 4.75h5M5.75 8h.01M8 8h.01M10.25 8h.01M5.75 10.5h.01M8 10.5h.01M10.25 10.5h.01M5.75 12.5h.01M8 12.5h.01M10.25 12.5h.01"/>',
  gundem: '<rect x="2.25" y="2.5" width="11.5" height="11" rx="1.25"/><path d="M5 5.5h6M5 8h2.5M5 10.5h2.5M9.25 8h1.75v2.5H9.25z"/>',
} as const;

export type IkonAd = keyof typeof YOL;

/** Every name, in the order drawn (the unit test walks it). */
export const IKON_ADLARI = Object.keys(YOL) as IkonAd[];

/**
 * One outline icon. It is decoration (hidden from a screen reader) unless `baslik` is given: then it is a labelled image
 * and says that word. The colour is the text colour around it.
 */
export function Ikon({ ad, sm, baslik }: { ad: IkonAd; sm?: boolean; baslik?: string }) {
  return (
    <svg
      className={sm ? "ic ic--sm" : "ic"}
      viewBox="0 0 16 16"
      {...(baslik ? { role: "img", "aria-label": baslik } : { "aria-hidden": true })}
      dangerouslySetInnerHTML={{ __html: YOL[ad] }}
    />
  );
}
