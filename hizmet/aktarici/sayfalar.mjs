// KCD aktarıcı: the pages the relay writes itself (sign-in, the folder-linking page, the privacy page) and the tags that let
// a browser install the program as an app. Moved out of aktarici.mjs unchanged (17-S-01).

/** What lets a browser "install" the page as an app: its own window and an icon on the desktop, dock or home screen. */
export const KURULUM_BILDIRIMI = {
  name: "KCD Hukuk",
  short_name: "KCD Hukuk",
  lang: "tr",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#f6f5f2",
  theme_color: "#141b2d",
  icons: [
    { src: "/simge-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
    { src: "/simge-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
  ],
};
const KURULUM_BASLIGI = `<link rel="manifest" href="/kurulum.webmanifest"><link rel="apple-touch-icon" href="/simge-180.png"><link rel="icon" href="/simge-192.png"><meta name="theme-color" content="#141b2d"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="KCD Hukuk">`;
/** Puts the install tags into a page's head. The built page itself stays untouched, so it also runs where there is no relay. */
export const kurulumEkle = (html) => (html.includes("</head>") ? html.replace("</head>", `${KURULUM_BASLIGI}</head>`) : html.replace("<body", `${KURULUM_BASLIGI}<body`));

/** The sign-in sheet's look: the app's own tokens (Gökyüzü), light and dark, fluid text, one card on the canvas like the app's pop-ups. */
const GIRIS_BICIMI = `<style>
:root{color-scheme:light dark;--canvas:light-dark(#F2F2F7,#000);--surface:light-dark(#FFF,#1C1C1E);--ink:light-dark(#000,#FFF);--ink-3:light-dark(#636366,#AEAEB2);--line:light-dark(rgba(60,60,67,.2),rgba(84,84,88,.6));--accent:light-dark(#0040DD,#409CFF);--accent-solid:light-dark(#006CF7,#0A84FF);--on-accent:light-dark(#FFF,#000)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1rem;background:var(--canvas);color:var(--ink);font:400 clamp(.9375rem,.86rem + .3vw,1.0625rem)/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",sans-serif;-webkit-text-size-adjust:100%}
main{width:100%;max-width:24rem;padding:2rem 1.5rem 1.5rem;text-align:center;background:var(--surface);border-radius:16px;box-shadow:0 1px 2px light-dark(rgba(0,0,0,.07),transparent),0 12px 40px light-dark(rgba(0,0,0,.08),rgba(0,0,0,.5));border:.5px solid var(--line)}
img{border-radius:16px;display:block;margin:0 auto .9rem}
h1{font-size:clamp(1.375rem,1.2rem + .6vw,1.75rem);font-weight:700;letter-spacing:.011em;margin:0 0 .4rem}
p{margin:0}
.not{color:var(--ink-3);margin-bottom:1.5rem}
.dugme{display:flex;align-items:center;justify-content:center;min-height:2.75rem;padding:.6rem 1.25rem;border-radius:10px;background:var(--accent-solid);color:var(--on-accent);font-weight:600;text-decoration:none}
.dugme:hover{filter:brightness(.94)}
.dugme:focus-visible,a:focus-visible{outline:3px solid color-mix(in srgb,var(--accent-solid) 45%,transparent);outline-offset:2px}
.alt{margin-top:1.5rem;font-size:.8125rem;color:var(--ink-3)}
.alt a{color:var(--ink-3);text-decoration:none}
.alt a:hover,.alt button:hover{text-decoration:underline}
.alt form{display:inline;margin:0}
.alt button{all:unset;cursor:pointer;color:var(--ink-3)}
.alt button:focus-visible{outline:3px solid color-mix(in srgb,var(--accent-solid) 45%,transparent);outline-offset:2px}
</style>`;

export const SAYFA_KABUGU = (ileti, dugme) =>
  `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk</title>${GIRIS_BICIMI}
<body><main><img src="/simge-192.png" alt="" width="72" height="72"><h1>KCD Hukuk</h1>
<p class="not">${ileti}</p>${dugme}
<div class="alt"><form method="post" action="/aktarici/oturum/cikis"><button type="submit">Başka hesapla giriş yap</button></form> · <a href="/gizlilik">Gizlilik</a></div></main></body></html>`;
export const DUGME = (adres, metin) => `<a class="dugme" href="${adres}">${metin}</a>`;

/** The yönetici's page for linking the program's own Drive folders again (klasorBagla.mjs). */
export const KACIS = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KLASOR_DURUMU = { tamam: "yerinde", copte: "ÇÖP KUTUSUNDA", yok: "BULUNAMADI", bagli_degil: "bağlı değil" };
export const KLASOR_NEDENI = {
  rol_gecersiz: "Bu klasör buradan bağlanmaz.",
  adres_gecersiz: "Drive klasör bağlantısı anlaşılamadı.",
  klasor_yok: "Klasör bulunamadı.",
  klasor_degil: "Bu bir klasör değil.",
  klasor_copte: "Bu klasör çöp kutusunda.",
  klasor_disarida: "Klasör programın kendi klasörünün (KCDAI) içinde olmalı.",
  uygulama_klasoru_yok: "Programın kendi klasörü tanımlı değil.",
};
export const KLASOR_SATIRI = (k) => `<form method="post" action="/aktarici/klasorler" style="margin:14px 0;text-align:left"><p style="margin:0 0 6px"><strong>${KACIS(k.rol)}</strong>: ${KLASOR_DURUMU[k.durum] ?? k.durum}${k.ad ? ` · ${KACIS(k.ad)}` : ""}</p><input type="hidden" name="rol" value="${KACIS(k.rol)}"><input name="klasor" aria-label="${KACIS(k.rol)} için Drive klasör bağlantısı" placeholder="Drive klasör bağlantısı" autocomplete="off" style="width:100%;box-sizing:border-box;font:inherit;padding:8px;margin-bottom:6px"><button class="dugme" type="submit" style="width:100%;border:0;font:inherit;font-weight:600;cursor:pointer">Bağla</button></form>`;

/** Public: what the program is and what it does with data. Google asks for this page before the sign-in can be opened to the team. */
export const GIZLILIK_SAYFASI = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk · Gizlilik</title>
<body style="font:16px/1.55 system-ui;margin:0;background:#f6f5f2;color:#1c1c1a"><main style="max-width:40em;margin:0 auto;padding:2.5em 1.2em">
<h1 style="font-size:1.5em">KCD Hukuk · Gizlilik</h1>
<p>KCD Hukuk, KCD hukuk bürosunun kendi ekibi için kullandığı büro programıdır. Herkese açık bir hizmet değildir; yalnız büronun ekip listesindeki kişiler girebilir.</p>
<h2 style="font-size:1.1em">Girişte Google'dan ne istenir</h2>
<p>Ekip üyesi girerken yalnız kimliği (Google hesabının e-posta adresi) istenir. Bu adres, kişinin ekip listesinde olup olmadığını denetlemek için kullanılır. Üyenin kendi Drive'ına, e-postasına ya da takvimine erişim istenmez.</p>
<h2 style="font-size:1.1em">Büro verileri nerede durur</h2>
<p>Büro kayıtları programın Google Cloud veritabanında saklanır. Her yazmada kimin, ne zaman, hangi bölümü değiştirdiği de kaydedilir. Belgeler büronun Google Drive'ında, takvim kayıtları Google Takvim'inde durur; büro kayıtlarının tamamını (müvekkil bilgileri dahil) içeren yedek dosyaları büronun Drive'ındaki yedek klasörüne yazılır ve büro yöneticisi bunları kendi bilgisayarına indirebilir; yapay zekâ anahtarları yedeğe girmez. Program Drive'a ve Takvim'e büro yöneticisinin bir kez verdiği onayla erişir.</p>
<h2 style="font-size:1.1em">Kimlerle paylaşılır</h2>
<p>Veriler satılmaz ve reklam için kullanılmaz. Program Google Cloud üzerinde çalışır. Asistan kullanıldığında ilgili metin seçilen yapay zekâ sağlayıcısına gönderilir; metindeki adlar gizlenmez.</p>
<h2 style="font-size:1.1em">Erişimi kaldırma</h2>
<p>Büro yöneticisi, Google hesabının "Üçüncü taraf erişimi" sayfasından programın erişimini dilediği an kaldırabilir. Bir ekip üyesinin girişi, ekip listesinden çıkarılmasıyla sona erer.</p>
<h2 style="font-size:1.1em">İletişim</h2>
<p>Sorular için büro yöneticisine başvurun.</p>
<p style="margin-top:2em"><a href="/" style="color:#1c1c1a">Giriş sayfasına dön</a></p></main></body></html>`;

export const GIRIS_SAYFASI = (ileti) =>
  `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk</title>${GIRIS_BICIMI}
<body><main><img src="/simge-192.png" alt="" width="72" height="72"><h1>KCD Hukuk</h1>
<p class="not">${ileti}</p>
<a class="dugme" href="/aktarici/oturum/giris">Google ile giriş yap</a>
<p class="alt">KCD Hukuk Bürosu · büro programı · <a href="/gizlilik">Gizlilik</a></p></main></body></html>`;
