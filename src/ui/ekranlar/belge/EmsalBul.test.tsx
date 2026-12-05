// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { red, tamam } from "../../../cekirdek/yanit";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { emsalTemizle } from "./emsalDurum";
import { taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const GECITLI = "Kira bedelinin tespiti davasında kiracının itirazı yerindedir. Mahkemece emsal kira bedelleri araştırılmalıdır.";
const KARARLAR = [
  { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12", metin: GECITLI },
  { kimlik: "yargitay:2", kaynak: "yargitay", mahkeme: "6. Hukuk Dairesi", esas: "2020/1", karar: "2021/2", tarih: "2021-03-01", metin: "Kiracının itirazı reddedilmelidir." },
  { kimlik: "danistay:1", kaynak: "danistay", mahkeme: "Danıştay 4. Daire", esas: "2019/7", karar: "2020/8", tarih: "2020-05-05", metin: "Vergi davası." },
];
const KUNYE1 = "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5";

/** The case-law server in memory: every search finds every decision (Yargıtay alone when asked), and the words it was asked. */
function sahteSunucu() {
  const aranan: string[] = [];
  const ozet = (k: (typeof KARARLAR)[number]): KararOzeti => ({ kimlik: k.kimlik, kaynak: k.kaynak, mahkeme: k.mahkeme, esas: k.esas, karar: k.karar, tarih: k.tarih, parca: k.metin, uzunluk: k.metin.length, puan: 50 });
  const yok = async () => red("kayit_yok" as const);
  const plug: IctihatPlug = {
    durum: async () => tamam([]),
    async ara(i) {
      aranan.push(i.q);
      return tamam(KARARLAR.filter((k) => !i.kaynak || i.kaynak.includes(k.kaynak)).map(ozet));
    },
    async karar(kimlik) {
      const k = KARARLAR.find((x) => x.kimlik === kimlik);
      return k ? tamam(k) : red("kayit_yok");
    },
    indir: yok,
    kaldir: yok,
    kaynaklar: async () => tamam([]),
    kararOnizle: yok,
    kararEkle: yok,
    arsivle: yok,
    guncelle: yok,
  };
  return { plug, aranan };
}

/** The made-up model: the questions, the scores of one batch, or a summary, by what it is asked. */
function sahteModel() {
  const istemler: string[] = [];
  return {
    istemler,
    host: {
      async sample(istem: string) {
        istemler.push(istem);
        if (istem.includes("Taslağın dayandığı hukuki soruları")) {
          return { text: '{"sorular":[{"soru":"Kira bedelinin tespitinde emsal araştırması zorunlu mu?","sozler":"kira tespit emsal Yılmaz 12345678901"},{"soru":"Kiracının itiraz hakkı","sozler":"kiracı itiraz"}]}', model: "sahte" };
        }
        if (istem.includes("Aday kararlar")) {
          return {
            text: JSON.stringify({
              puanlar: [
                { id: "A1", soru: 40, olay: 20, mahkeme: 15, guncel: 9, gerekce: 9, toplam: 120, neden: "Aynı hukuki soruyu doğrudan çözüyor.", yon: "lehe", alinti: "kiracının itirazı yerindedir" },
                { id: "A2", soru: 30, olay: 10, mahkeme: 15, guncel: 3, gerekce: 5, neden: "Aksi yönde karar verilmiş.", yon: "aleyhe", alinti: "" },
                { id: "A3", soru: 1, olay: 1, mahkeme: 5, guncel: 5, gerekce: 1, neden: "Başka bir konu.", yon: "notr", alinti: "" },
              ],
            }),
            model: "sahte",
          };
        }
        return { text: '{"ozet":"Kiracının itirazı “haklı” bulunmuştur."}', model: "sahte" };
      },
    },
  };
}

function Bagli({ id, plug }: { id: string; plug: IctihatPlug }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo, konu: "Kira", muvekkil: "Ayşe Yılmaz", karsi: "Mavi Gıda" }} ictihat={plug} />;
}

async function ac(modelli = true) {
  const m = sahteModel();
  const t = sahteOturum(modelli ? { model: m.host } : {});
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const s = sahteSunucu();
  const tk = taslakMetinden("Cevap dilekçesi", "Kira bedelinin tespiti\n\nDavacı Ayşe Yılmaz kiracıdır.", "2026-11-22T10:00:00Z", "oturum", "D-0001");
  render(<OturumSaglayici oturum={t.oturum}><Bagli id={tk.id} plug={s.plug} /></OturumSaglayici>);
  fireEvent.click(screen.getByRole("tab", { name: "İçtihat" }));
  const emsaller = () => (izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))?.emsaller ?? []).slice(1).map((r) => r.join("|"));
  return { m, s, id: tk.id, emsaller };
}

/** Emsal bul → the questions → Ara ve puanla → the card of the first question. */
async function puanla() {
  fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
  const soru = (await screen.findByLabelText("1. hukuki soru")) as HTMLTextAreaElement;
  expect(soru.value).toBe("Kira bedelinin tespitinde emsal araştırması zorunlu mu?");
  // the search words passed the gate: no name, no identity number
  expect((screen.getByLabelText("1. sorunun arama sözcükleri") as HTMLInputElement).value).toBe("kira tespit emsal");
  fireEvent.click(screen.getByRole("button", { name: "Kaldır: 2. soru" }));
  fireEvent.click(screen.getByRole("button", { name: "Ara ve puanla" }));
  const kart = (await screen.findByRole("heading", { name: "Kira bedelinin tespitinde emsal araştırması zorunlu mu?" })).closest("section") as HTMLElement;
  await within(kart).findByText("93");
  return kart;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  emsalTemizle();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

describe("Emsal bul in the document window", () => {
  it("states the draft's legal questions; their search words carry no name and no identity number", async () => {
    const { m, s } = await ac();
    await puanla();
    // the questions fold away while the candidates show, and come back to be edited
    expect(screen.queryByLabelText("1. hukuki soru")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Soruları düzenle" }));
    expect(screen.getByLabelText("1. hukuki soru")).toBeTruthy();
    expect(s.aranan).toEqual(["kira tespit emsal", "kira tespit emsal"]);
    // the draft went through the gate: the request carries the draft, never the eleven-digit number
    expect(m.istemler[0]).toContain("Davacı Ayşe Yılmaz kiracıdır.");
    expect(m.istemler.join("\n")).not.toContain("12345678901");
  });

  it("scores by the rubric with the sum of the parts, says lehe or aleyhe, shows the contrary one and labels the estimate", async () => {
    await ac();
    const kart = await puanla();
    const satirlar = within(kart).getAllByRole("listitem");
    expect(within(satirlar[0] as HTMLElement).getByText(KUNYE1)).toBeTruthy();
    expect(within(satirlar[0] as HTMLElement).getByText("Aynı hukuki soruyu doğrudan çözüyor.")).toBeTruthy();
    expect(within(satirlar[0] as HTMLElement).getByText("Lehe")).toBeTruthy();
    expect(within(kart).getByText("63")).toBeTruthy();
    expect(within(kart).getByText("Aleyhe")).toBeTruthy();
    expect(within(kart).getByText("Nötr")).toBeTruthy();
    expect(screen.getByText(/Puan Asistan’ın tahminidir/)).toBeTruthy();
  });

  it("opens the decision with the passage highlighted, steps through and finds; Dilekçeye ekle puts the stored words after the künye", async () => {
    const { id, emsaller } = await ac();
    const kart = await puanla();
    fireEvent.click(within(kart).getByText(KUNYE1));
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    await within(pencere).findByText("İlgili bölüm 1 / 2");
    expect(pencere.querySelector("mark.su")?.textContent).toBe("Kira bedelinin tespiti davasında kiracının itirazı yerindedir.");
    fireEvent.click(within(pencere).getByRole("button", { name: "Sonraki ilgili bölüm" }));
    expect(pencere.querySelector("mark.su")?.textContent).toBe("Mahkemece emsal kira bedelleri araştırılmalıdır.");
    fireEvent.change(within(pencere).getByLabelText("Metinde ara"), { target: { value: "itiraz" } });
    expect(within(pencere).getByLabelText("Eşleşme sayısı").textContent).toBe("1 / 1");
    // the capitals of a heading are the same word (Turkish: i and İ)
    fireEvent.change(within(pencere).getByLabelText("Metinde ara"), { target: { value: "İTİRAZ" } });
    expect(within(pencere).getByLabelText("Eşleşme sayısı").textContent).toBe("1 / 1");
    fireEvent.change(within(pencere).getByLabelText("Metinde ara"), { target: { value: "" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Dilekçeye ekle" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: KUNYE1 })).toBeNull());
    const metinler = (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);
    expect(metinler).toContain(`${KUNYE1}: “Mahkemece emsal kira bedelleri araştırılmalıdır.”`);
    expect(taslakBul(id)?.atiflar).toEqual([expect.objectContaining({ kimlik: "yargitay:1", soru: "Kira bedelinin tespitinde emsal araştırması zorunlu mu?" })]);
    expect(within(kart).getByText("Eklendi")).toBeTruthy();
    // kept for next time: in the dosya's Emsal list (the office's Emsal library) with its legal question and side
    await waitFor(() => expect(emsaller().some((r) => r.includes(KUNYE1) && r.includes("Hukuki soru: Kira bedelinin tespitinde") && r.includes("Lehe"))).toBe(true));
  });

  it("Kendi cümlemle özetle puts in a sentence with no quotation marks", async () => {
    const { id } = await ac();
    const kart = await puanla();
    fireEvent.click(within(kart).getByText(KUNYE1));
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    fireEvent.click(await within(pencere).findByRole("button", { name: "Kendi cümlemle özetle" }));
    fireEvent.click(await within(pencere).findByRole("button", { name: "Özeti ekle" }));
    await waitFor(() => expect((taslakBul(id)?.paragraflar ?? []).some((p) => p.metin.includes(`Kiracının itirazı haklı bulunmuştur (${KUNYE1}).`))).toBe(true));
    expect((taslakBul(id)?.paragraflar ?? []).some((p) => p.metin.includes("“Kiracının"))).toBe(false);
  });

  it("a candidate is set aside with one word, and comes back with Geri al", async () => {
    await ac();
    const kart = await puanla();
    // publish 1.11: a result can be opened and added from its own row, not only set aside
    for (const ad of ["Kararı aç", "Atıf ekle", "Alıntıyla ekle"]) expect(within(kart).getAllByRole("button", { name: ad }).length, ad).toBeGreaterThan(0);
    fireEvent.click(within(kart).getByRole("button", { name: "Ele: Danıştay 4. Daire, 05.05.2020, E. 2019/7, K. 2020/8" }));
    fireEvent.click(within(kart).getByRole("button", { name: "Eski" }));
    expect(within(kart).getByText("Elendi · Eski")).toBeTruthy();
    fireEvent.click(within(kart).getByRole("button", { name: "Geri al" }));
    expect(within(kart).queryByText("Elendi · Eski")).toBeNull();
  });

  it("Atıf kontrolü passes an exact quote and marks one the lawyer changed; an export waits for the lawyer", async () => {
    const { id } = await ac();
    const kart = await puanla();
    fireEvent.click(within(kart).getByText(KUNYE1));
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    await within(pencere).findByText("İlgili bölüm 1 / 2");
    fireEvent.click(within(pencere).getByRole("button", { name: "Dilekçeye ekle" }));
    fireEvent.click(await screen.findByRole("button", { name: "Atıf kontrolü" }));
    await screen.findByText("1 atıf için künye ve alıntı kontrolü tamamlandı. Hukuki dayanağı avukat değerlendirir.");
    const t = taslakBul(id);
    if (!t) throw new Error("taslak yok");
    taslakYaz({ ...t, paragraflar: t.paragraflar.map((p) => (p.metin.startsWith(KUNYE1) ? { ...p, metin: p.metin.replace("yerindedir", "yerinde değildir") } : p)) });
    fireEvent.click(screen.getByRole("button", { name: "Atıf kontrolü" }));
    await screen.findByText("1 atıf tutmuyor.");
    expect(within(screen.getByRole("region", { name: "Tutmayan atıflar" })).getByText("Alıntı kararda yok")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Kontrol" }));
    expect(screen.getByText(`Alıntı kararda yok: ${KUNYE1}`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İndir" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Word (.docx)" }));
    await screen.findByText("1 atıf kontrolden geçmedi; Kontrol sekmesinde işaretli.");
    expect(screen.getByRole("button", { name: "Yine de indir" })).toBeTruthy();
  });

  it("without a model key the tab is the search alone, with one line saying why", async () => {
    await ac(false);
    expect(await screen.findByText(/Emsal bul için bir model anahtarı gerekir/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Emsal bul" })).toBeNull();
    expect(screen.getByLabelText("İçtihatta ara")).toBeTruthy();
  });
});

describe("16-U-11: precedent scoring two at a time (E21)", () => {
  const DORT = JSON.stringify({ sorular: ["Kira tespiti", "Kiracının itirazı", "Tahliye şartları", "Depozito iadesi"].map((soru, i) => ({ soru: `${soru} nasıl çözülür?`, sozler: `kira konu${i}` })) });
  const PUAN = JSON.stringify({ puanlar: [{ id: "A1", soru: 40, olay: 20, mahkeme: 15, guncel: 9, gerekce: 9, toplam: 120, neden: "Doğrudan çözüyor.", yon: "lehe", alinti: "" }] });

  /** A model that, like the relay, refuses a third call made while two are still running. */
  async function dortSoru() {
    const durum = { aktif: 0, en: 0, reddedilen: 0, istekler: [] as string[] };
    const host = {
      async sample(istem: string) {
        durum.istekler.push(istem);
        if (istem.includes("Taslağın dayandığı hukuki soruları")) return { text: DORT, model: "sahte" };
        durum.aktif += 1;
        durum.en = Math.max(durum.en, durum.aktif);
        try {
          if (durum.aktif > 2) {
            durum.reddedilen += 1;
            throw new Error("mesgul");
          }
          await new Promise((r) => setTimeout(r, 15));
          return { text: PUAN, model: "sahte" };
        } finally {
          durum.aktif -= 1;
        }
      },
    };
    const t = sahteOturum({ model: host });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const tk = taslakMetinden("Cevap dilekçesi", "Kira bedelinin tespiti\n\nDavacı Ayşe Yılmaz kiracıdır.", "2026-11-22T10:00:00Z", "oturum", "D-0001");
    render(<OturumSaglayici oturum={t.oturum}><Bagli id={tk.id} plug={sahteSunucu().plug} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("tab", { name: "İçtihat" }));
    return durum;
  }

  it("four questions are all scored although the model refuses a third call at once; never more than two run together", async () => {
    const durum = await dortSoru();
    fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
    await screen.findByLabelText("4. hukuki soru");
    fireEvent.click(screen.getByRole("button", { name: "Ara ve puanla" }));
    await waitFor(() => expect(screen.getAllByText("93")).toHaveLength(4), { timeout: 4000 });
    expect(durum.reddedilen).toBe(0);
    expect(durum.en).toBeLessThanOrEqual(2);
    expect(screen.queryByText(/Puanlanamadı/)).toBeNull();
  });
});

/** The first question as the lawyer rewrites it, then Ara ve puanla. */
async function soruylaAra(soru: string, sozler: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
  fireEvent.change(await screen.findByLabelText("1. hukuki soru"), { target: { value: soru } });
  fireEvent.change(screen.getByLabelText("1. sorunun arama sözcükleri"), { target: { value: sozler } });
  fireEvent.click(screen.getByRole("button", { name: "Kaldır: 2. soru" }));
  fireEvent.click(screen.getByRole("button", { name: "Ara ve puanla" }));
}

describe("what the search asks for and what the scores are made from", () => {
  it("an Anayasa Mahkemesi question searches both of its sources", async () => {
    const { s } = await ac();
    const kaynaklar: (readonly string[] | undefined)[] = [];
    const ara = s.plug.ara;
    s.plug.ara = async (i) => (kaynaklar.push(i.kaynak), ara(i));
    await soruylaAra("Anayasa Mahkemesi bireysel başvurusunda süre nedir?", "bireysel başvuru süre");
    await waitFor(() => expect(kaynaklar).toContainEqual(["aym_norm", "aym_bb"]));
  });

  it("when no decision holds every word, decisions with any of them are shown, and it says so", async () => {
    const { s } = await ac();
    const ara = s.plug.ara;
    s.plug.ara = async (i) => (i.herhangi ? ara(i) : tamam([]));
    await soruylaAra("Kira bedelinin tespitinde emsal araştırması zorunlu mu?", "kira tespit emsal");
    expect(await screen.findByText(KUNYE1)).toBeTruthy();
    expect(screen.getByText(/sözcüklerden herhangi birini taşıyan/)).toBeTruthy();
  });

  it("the scores are made from the decision's own relevant passage, not from the short line of the list", async () => {
    const { m, s } = await ac();
    const ara = s.plug.ara;
    s.plug.ara = async (i) => {
      const r = await ara(i);
      return r.ok ? tamam(r.deger.map((k) => ({ ...k, parca: "Yalnız başlık satırı" }))) : r;
    };
    await puanla();
    const puanlama = m.istemler.find((x) => x.includes("Aday kararlar")) ?? "";
    expect(puanlama).toContain("Mahkemece emsal kira bedelleri araştırılmalıdır.");
  });

  it("the opened decision says its score, its five parts and why", async () => {
    await ac();
    const kart = await puanla();
    fireEvent.click(within(kart).getByText(KUNYE1));
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    const satir = await within(pencere).findByLabelText("Puan");
    expect(satir.textContent).toContain("93 / 100");
    expect(satir.textContent).toContain("Lehe");
    for (const parca of ["Soru 40/40", "Olay 20/25", "Mahkeme 15/15", "Güncellik 9/10", "Gerekçe 9/10"]) expect(satir.textContent).toContain(parca);
    expect(satir.textContent).toContain("Aynı hukuki soruyu doğrudan çözüyor.");
  });

  it("a summary of a long decision reads its end, where the ruling is", async () => {
    const { m, s } = await ac();
    const uzun = `${GECITLI} ${"Dosyanın usul geçmişi anlatılmıştır.\n".repeat(900)}HÜKÜM: Davanın kesin olarak reddine karar verilmiştir.`;
    const karar = s.plug.karar;
    s.plug.karar = async (k) => {
      const r = await karar(k);
      return r.ok ? tamam({ ...r.deger, metin: uzun }) : r;
    };
    const kart = await puanla();
    fireEvent.click(within(kart).getByText(KUNYE1));
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    fireEvent.click(await within(pencere).findByRole("button", { name: "Kendi cümlemle özetle" }));
    await within(pencere).findByRole("button", { name: "Özeti ekle" });
    expect(m.istemler.at(-1)).toContain("Davanın kesin olarak reddine karar verilmiştir.");
  });
});
