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
} as const;

export type IkonAd = keyof typeof YOL;

export function Ikon({ ad, sm }: { ad: IkonAd; sm?: boolean }) {
  return (
    <svg className={sm ? "ic ic--sm" : "ic"} viewBox="0 0 16 16" aria-hidden="true" dangerouslySetInnerHTML={{ __html: YOL[ad] }} />
  );
}
