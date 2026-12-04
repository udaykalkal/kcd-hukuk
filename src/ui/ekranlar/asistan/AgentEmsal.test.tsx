// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { red, tamam } from "../../../cekirdek/yanit";
import { isaretciSec } from "../../../oturum/isaretci";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { sahteOturum } from "../../../oturum/sahteOturum";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { emsalTemizle } from "../belge/emsalDurum";
import { AsistanKonusma, type KonusmaDosyasi } from "./AsistanKonusma";

const AN = new Date("2026-11-23T07:00:00Z");
const METIN = "Kira bedelinin tespiti davasında kiracının itirazı yerindedir. Mahkemece emsal kira bedelleri araştırılmalıdır.";
const KARARLAR = [
  { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12", metin: METIN },
  { kimlik: "yargitay:2", kaynak: "yargitay", mahkeme: "6. Hukuk Dairesi", esas: "2020/1", karar: "2021/2", tarih: "2021-03-01", metin: "Kiracının itirazı reddedilmelidir." },
];
const KUNYE1 = "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5";
const DOSYA: KonusmaDosyasi = {
  kayitNo: "D-0001",
  baslik: "Kira bedelinin tespiti",
  klasor: "",
  emsal: { metin: "Konu: Kira bedelinin tespiti\n\nDava özeti:\nKiracı kira artışına itiraz ediyor.\n\nSon notlar:\n- Bilirkişi raporu bekleniyor", adlar: ["Ayşe Yılmaz", "Mavi Gıda"] },
};

/** The case-law server in memory: every search finds both decisions, and the words it was asked are kept. */
function sahteSunucu() {
  const aranan: string[] = [];
  const ozet = (k: (typeof KARARLAR)[number]): KararOzeti => ({ kimlik: k.kimlik, kaynak: k.kaynak, mahkeme: k.mahkeme, esas: k.esas, karar: k.karar, tarih: k.tarih, parca: k.metin, uzunluk: k.metin.length, puan: 50 });
  const yok = async () => red("kayit_yok" as const);
  const plug: IctihatPlug = {
    durum: async () => tamam([{ kaynak: "yargitay", ad: "Yargıtay", karar: 2, indirme_mb: 1, yil: "2026", hazir: true, is: { durum: "bitti" } }]),
    async ara(i) {
      aranan.push(i.q);
      return tamam(KARARLAR.map(ozet));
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

/** The made-up model: states two questions, scores the candidates. */
function sahteModel() {
  const istemler: string[] = [];
  return {
    istemler,
    host: {
      async sample(istem: string) {
        istemler.push(istem);
        if (istem.includes("hukuki soruları belirle")) return { text: '{"sorular":[{"soru":"Kira bedelinin tespitinde emsal araştırması zorunlu mu?","sozler":"kira tespit emsal"},{"soru":"Kiracının itiraz hakkı","sozler":"kiracı itiraz"}]}', model: "sahte" };
        return {
          text: JSON.stringify({
            puanlar: [
              { id: "A1", soru: 40, olay: 20, mahkeme: 15, guncel: 9, gerekce: 9, toplam: 93, neden: "Aynı hukuki soruyu doğrudan çözüyor.", yon: "lehe", alinti: "kiracının itirazı yerindedir" },
              { id: "A2", soru: 30, olay: 10, mahkeme: 15, guncel: 3, gerekce: 5, neden: "Aksi yönde karar verilmiş.", yon: "aleyhe", alinti: "" },
            ],
          }),
          model: "sahte",
        };
      },
    },
  };
}

async function ac(secenek: { anahtarsiz?: boolean } = {}) {
  const m = sahteModel();
  const t = sahteOturum({ model: m.host, kimlik: "ayse@example.test", ...(secenek.anahtarsiz ? { anahtarlar: {} } : {}) });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  const s = sahteSunucu();
  render(
    <OturumSaglayici oturum={t.oturum}>
      <AsistanKonusma simdi={AN} dosya={DOSYA} onBelgeAc={() => undefined} ictihat={s.plug} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  const emsaller = () => (izgaraGorunumu(ofisFotografi(t.oturum.al().magaza))?.emsaller ?? []).slice(1).map((r) => r.join("|"));
  return { m, s, emsaller };
}

/** `/emsal` and Enter: the precedent steps open beside the conversation. */
async function emsalKomutu() {
  const kutu = await screen.findByLabelText("Asistana yazın");
  fireEvent.change(kutu, { target: { value: "/emsal" } });
  fireEvent.keyDown(kutu, { key: "Enter" });
}

beforeEach(() => {
  localStorage.clear();
  emsalTemizle();
});
afterEach(cleanup);

describe("Emsal bul in the Agent panel of a dosya", () => {
  it("states the questions from the dosya, saves a candidate to the dosya's Emsal list with the question and side, and goes back to the conversation", async () => {
    const { m, emsaller } = await ac();
    await emsalKomutu();
    // no draft is open: the questions come from the dosya's fields, Dava özeti and notes
    fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
    const soru = (await screen.findByLabelText("1. hukuki soru")) as HTMLTextAreaElement;
    expect(soru.value).toBe("Kira bedelinin tespitinde emsal araştırması zorunlu mu?");
    const istek = m.istemler.find((i) => i.includes("hukuki soruları belirle")) ?? "";
    expect(istek).toContain("Kiracı kira artışına itiraz ediyor.");
    expect(istek).toContain("Bilirkişi raporu bekleniyor");
    fireEvent.click(screen.getByRole("button", { name: "Kaldır: 2. soru" }));
    fireEvent.click(screen.getByRole("button", { name: "Ara ve puanla" }));
    const kart = (await screen.findByRole("heading", { name: "Kira bedelinin tespitinde emsal araştırması zorunlu mu?" })).closest("section") as HTMLElement;
    await within(kart).findByText("93");
    // no draft: no "Taslağa ekle"
    expect(screen.queryByRole("button", { name: "Taslağa ekle" })).toBeNull();
    fireEvent.click(within(kart).getAllByRole("button", { name: "Dosyanın emsallerine ekle" })[0]!);
    await waitFor(() => expect(emsaller().some((r) => r.includes(KUNYE1) && r.includes("Hukuki soru: Kira bedelinin tespitinde") && r.includes("Lehe"))).toBe(true));
    await within(kart).findByText("Eklendi");
    // the decision opens in the same window, without the draft's buttons
    fireEvent.click(within(kart).getAllByRole("button", { name: "Kararı aç" })[0]!);
    const pencere = await screen.findByRole("dialog", { name: KUNYE1 });
    await within(pencere).findByText("İlgili bölüm 1 / 2");
    expect(within(pencere).queryByRole("button", { name: "Dilekçeye ekle" })).toBeNull();
    fireEvent.click(within(pencere).getByRole("button", { name: "Pencereyi kapat" }));
    fireEvent.click(screen.getByRole("button", { name: "Konuşmaya dön" }));
    expect(await screen.findByLabelText("Asistana yazın")).toBeTruthy();
  });

  it("2.24: a typed topic is what the search starts from, not the dosya's own text", async () => {
    const { m } = await ac();
    const kutu = await screen.findByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "ihtiyaç nedeniyle tahliye için emsal karar bul" } });
    await act(async () => { fireEvent.keyDown(kutu, { key: "Enter" }); });
    expect(await screen.findByText(/Arama yazdığınız konudan başlayacak: “ihtiyaç nedeniyle tahliye/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Emsal bul" }));
    await screen.findByLabelText("1. hukuki soru");
    const istek = m.istemler.find((i) => i.includes("hukuki soruları belirle")) ?? "";
    expect(istek).toContain("ihtiyaç nedeniyle tahliye");
    expect(istek).not.toContain("Bilirkişi raporu bekleniyor");
  });

  it("with a draft of this dosya open a candidate can go into it", async () => {
    const m = sahteModel();
    const t = sahteOturum({ model: m.host, kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    const s = sahteSunucu();
    const atiflar: string[] = [];
    render(
      <OturumSaglayici oturum={t.oturum}>
        <AsistanKonusma simdi={AN} dosya={DOSYA} onBelgeAc={() => undefined} ictihat={s.plug} taslak={{ uygula: () => true, geriAl: () => undefined, atifEkle: (k) => (atiflar.push(k.kimlik), true) }} />
      </OturumSaglayici>,
    );
    await act(async () => {
      await t.oturum.ac();
    });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    await emsalKomutu();
    fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
    await screen.findByLabelText("1. hukuki soru");
    fireEvent.click(screen.getByRole("button", { name: "Ara ve puanla" }));
    const kart = (await screen.findByRole("heading", { name: "Kira bedelinin tespitinde emsal araştırması zorunlu mu?" })).closest("section") as HTMLElement;
    await within(kart).findByText("93");
    fireEvent.click(within(kart).getAllByRole("button", { name: "Taslağa ekle" })[0]!);
    expect(atiflar).toEqual(["yargitay:1"]);
  });

  it("without a model key it is the plain search with the dosya's subject already written in, and one line saying why", async () => {
    const { s } = await ac({ anahtarsiz: true });
    await emsalKomutu();
    expect(await screen.findByText(/Emsal bul için bir model anahtarı gerekir/)).toBeTruthy();
    expect(await screen.findByDisplayValue("Kira bedelinin tespiti")).toBeTruthy();
    await waitFor(() => expect(s.aranan).toContain("Kira bedelinin tespiti"));
    // the question flow is not offered
    expect(screen.queryByLabelText("1. hukuki soru")).toBeNull();
  });
});

describe("2.14 Emsal beside the chat, not instead of it", () => {
  it("the messages stay in the document while the Emsal search is open", async () => {
    await ac();
    fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: "Merhaba, kira tespiti hakkında bilgi ver" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
    });
    expect(await screen.findByText("Merhaba, kira tespiti hakkında bilgi ver")).toBeTruthy();
    await emsalKomutu();
    expect(await screen.findByRole("region", { name: "Emsal araması" })).toBeTruthy();
    expect(screen.getByText("Merhaba, kira tespiti hakkında bilgi ver")).toBeTruthy();
  });
});

describe("18-A-14 /emsal in the docked document view starts from the selection", () => {
  async function ac2(secilen: string) {
    const m = sahteModel();
    const t = sahteOturum({ model: m.host, kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    const s = sahteSunucu();
    const taslak = { baglam: () => ({ ad: "Cevap", metin: "Sayın Mahkeme", secilen, hedef: { belge: "t1", surum: 1, secim: { tur: "imlec" } as never } }), uygula: () => true, geriAl: () => undefined };
    render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} yer="belge" dosya={DOSYA} onBelgeAc={() => undefined} ictihat={s.plug} taslak={taslak} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    await emsalKomutu();
    return m;
  }

  it("the selected words are shown first and are the text the questions are drawn from; the file's fields stay out", async () => {
    const m = await ac2("Kiracının yenilenen dönem kirasına itirazı");
    expect(await screen.findByText(/Arama seçtiğiniz sözlerden başlayacak: “Kiracının yenilenen dönem kirasına itirazı”/)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
    await screen.findByLabelText("1. hukuki soru");
    const istek = m.istemler.find((i) => i.includes("hukuki soruları belirle")) ?? "";
    expect(istek).toContain("Kiracının yenilenen dönem kirasına itirazı");
    expect(istek).not.toContain("Kiracı kira artışına itiraz ediyor.");
  });

  it("with nothing selected it starts from the file's fields, as before", async () => {
    const m = await ac2("");
    expect(screen.queryByText(/Arama seçtiğiniz sözlerden başlayacak/)).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" }));
    await screen.findByLabelText("1. hukuki soru");
    expect(m.istemler.find((i) => i.includes("hukuki soruları belirle")) ?? "").toContain("Kiracı kira artışına itiraz ediyor.");
  });
});
