// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MaliGirdi, MasrafGirdi, TahsilatGirdi } from "../../../alan/mali/tip";
import type { Deger } from "../../../cekirdek/kayit";
import { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { muvekkilMalisi, type MuvekkilMalisi } from "../../../oturum/maliVeri";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import veri from "../../../oturum/sahteOfis.json";
import { kur } from "../../../oturum/sahteKur";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";

import { benzerEslesmemis, MaliSekmesi } from "./MuvekkilMali";
import { muvekkilEkstresi } from "./MuvekkilMaliVeri";

const BUGUN = "2026-11-23";
const T = (no: string, tarih: string, net: number, ek: Partial<TahsilatGirdi> = {}): TahsilatGirdi => ({
  kayitNo: no, tarih, ay: "", muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo: "D-0001", net, brut: net, kdv: 0, stopaj: 0, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: `Ödeme ${no}`, ...ek,
});
const X = (no: string, tarih: string, ek: Partial<MasrafGirdi>): MasrafGirdi => ({ kayitNo: no, tarih, muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo: "D-0001", nevi: "Harç", aciklama: "", gelir: null, gider: null, durum: "Geçerli", tahsil: "", sorumlu: "", ...ek });

/** Twelve tahsilat of this year (100 TL, 200 TL … 1.200 TL), one of last year, one with a month only, one tied by the program; a masraf and an avans. */
function girdiKur(): MaliGirdi {
  const bu = Array.from({ length: 12 }, (_, i) => T(`T-${String(i + 1).padStart(4, "0")}`, `2026-0${(i % 9) + 1}-1${i % 9}`, (i + 1) * 10000));
  return {
    tahsilatlar: [
      ...bu,
      T("T-0013", "", 500000, { ay: "Kasım 2026", esmm: "Kesildi", aciklama: "Aylık ödeme", eslesme: { yol: "kesin_oneri", neden: "Adı tek müvekkile uyuyor" } }),
      T("T-0014", "2025-06-10", 777700, { aciklama: "Geçen yıl ödemesi" }),
      T("T-0099", "2026-05-05", 999900, { muvekkilNo: "M-0002", muvekkil: "Başka AŞ" }),
    ],
    anlasmalar: [],
    taksitler: [],
    masraflar: [X("X-0001", "2026-03-03", { gider: 5000, aciklama: "Posta" }), X("X-0002", "2026-03-04", { gelir: 20000, nevi: "Avans" })],
    muvekkiller: [{ no: "M-0001", ad: "Kurgu Ltd", buro: [], sorumlu: "" }, { no: "M-0002", ad: "Başka AŞ", buro: [], sorumlu: "" }],
    dosyalar: [],
  };
}
const maliKur = (girdi: MaliGirdi): MuvekkilMalisi => ({
  anlasmaOkundu: true,
  taksitOkundu: true,
  girdi,
  tahsilEdilen: 0 as never,
  bekleyen: 0 as never,
  anlasmalar: [
    { kayitNo: "A-0001", muvekkilNo: "M-0001", tur: "Dosya", tutar: 3000000 as never, dosya: "D-0001", odenenOran: 33, taksitler: [{ no: "1", vade: "2026-10-01", tutar: 1000000 as never, durum: "Ödendi", tahsilat: "T-0001" }, { no: "2", vade: "2026-12-01", tutar: 1000000 as never, durum: "Bekliyor", tahsilat: "" }, { no: "3", vade: "2027-01-01", tutar: 1000000 as never, durum: "Bekliyor", tahsilat: "" }] },
  ],
  tahsilatlar: [],
  masraf: { satirlar: [], bakiye: 0 as never, avans: 0 as never, gider: 0 as never },
  ekstre: { ozet: null, tahsilat: [], gider: [], avans: [] },
});

afterEach(cleanup);

function ac(mali: MuvekkilMalisi, ek: { donem?: "buYil" | "gecenYil" | "tumu"; onDonem?: (d: "buYil" | "gecenYil" | "tumu") => void; yazabilir?: boolean; ad?: string; no?: string } = {}) {
  return render(
    <OturumSaglayici oturum={sahteOturum().oturum}>
      <div className="muv-page muv-genis">
        <MaliSekmesi mali={mali} no={ek.no ?? "M-0001"} ad={ek.ad ?? "Kurgu Ltd"} donem={ek.donem ?? "buYil"} onDonem={ek.onDonem ?? (() => undefined)} yazabilir={ek.yazabilir ?? false} bugun={BUGUN} />
      </div>
    </OturumSaglayici>,
  );
}
const tablo = (ad: string) => screen.getByRole("table", { name: ad });
const govdeSatirlari = (ad: string) => within(tablo(ad)).getAllByRole("row").filter((r) => r.closest("tbody"));

describe("Müvekkil › Mali: the statement, with no cards of its own", () => {
  it("opens directly on the tahsilat table; the page's strip carries the figures, so no card row sits here", () => {
    ac(maliKur(girdiKur()));
    expect(screen.queryByRole("group", { name: "Ekstre özeti" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Kayıtları aç/ })).toBeNull();
    expect(document.querySelector(".ayar-rakamlar")).toBeNull();
    const bolumler = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(bolumler).toEqual(["Tahsilatlar", "Masraflar", "Anlaşmalar"]);
    expect(tablo("Tahsilatlar")).toBeTruthy();
    expect(tablo("Masraflar")).toBeTruthy();
    expect(tablo("Anlaşmalar")).toBeTruthy();
  });

  it("the period chips sit on the tahsilat table and change its rows and total; the masraf ledger stays whole", () => {
    const girdi = girdiKur();
    const onDonem = vi.fn();
    ac(maliKur(girdi), { onDonem });
    fireEvent.click(screen.getByRole("radio", { name: "Geçen yıl" }));
    expect(onDonem).toHaveBeenCalledWith("gecenYil");
    cleanup();
    ac(maliKur(girdi), { donem: "gecenYil" });
    expect(screen.getByRole("radio", { name: "Geçen yıl" }).getAttribute("aria-checked")).toBe("true");
    expect(govdeSatirlari("Tahsilatlar")).toHaveLength(1);
    expect(within(tablo("Tahsilatlar")).getByText(/^Toplam · 1 kayıt · Geçen yıl/).closest("tr")?.textContent).toContain("7.777,00");
    expect(govdeSatirlari("Masraflar")).toHaveLength(2);
  });

  it("a period with no tahsilat says so in the table's place, never an empty table", () => {
    ac(maliKur({ ...girdiKur(), tahsilatlar: [] }), { donem: "gecenYil" });
    expect(screen.getByText("Geçen yıl için tahsilat yok.")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Tahsilatlar" })).toBeNull();
  });
});

describe("Müvekkil › Mali: a column never shows a raw record number", () => {
  it("an empty açıklama (tahsilat) and an empty nevi and açıklama (masraf) show a muted dash, not T-… or X-…", () => {
    ac(maliKur({ ...girdiKur(), tahsilatlar: [T("T-0011", "2026-03-03", 10000, { aciklama: "" })], masraflar: [X("X-0007", "2026-03-03", { nevi: "", aciklama: "", gider: 5000 })] }));
    expect(within(tablo("Tahsilatlar")).queryByText("T-0011")).toBeNull();
    expect(within(tablo("Masraflar")).queryByText("X-0007")).toBeNull();
    expect(govdeSatirlari("Tahsilatlar")[0]?.querySelector(".muv-aciklama .muted")?.textContent).toBe("—");
    expect(govdeSatirlari("Masraflar")[0]?.querySelector(".muv-aciklama .muted")?.textContent).toBe("—");
  });
});

describe("Müvekkil › Mali: the tahsilat table", () => {
  it("shows ten rows a page with the pager, and a totals row for the whole period", () => {
    ac(maliKur(girdiKur()));
    expect(govdeSatirlari("Tahsilatlar")).toHaveLength(10);
    expect(screen.getAllByText("Sayfa 1 / 2").length).toBeGreaterThan(0);
    const toplam = within(tablo("Tahsilatlar")).getByText(/^Toplam · 13 kayıt/).closest("tr") as HTMLElement;
    // all 13 rows of the period, not only the ten on the page
    expect(toplam.textContent).toContain("12.800,00");
    fireEvent.click(screen.getAllByRole("button", { name: "Sonraki" })[0] as HTMLElement);
    expect(govdeSatirlari("Tahsilatlar")).toHaveLength(3);
    expect(screen.getAllByText("Sayfa 2 / 2").length).toBeGreaterThan(0);
  });

  it("sorts by date and by amount; the newest comes first at the start", () => {
    ac(maliKur(girdiKur()));
    const ilkTutar = () => within(govdeSatirlari("Tahsilatlar")[0] as HTMLElement).getAllByRole("cell").at(-1)?.textContent ?? "";
    // the month-only row (Kasım 2026) is the latest of the period
    expect(within(govdeSatirlari("Tahsilatlar")[0] as HTMLElement).getByText("Kasım 2026")).toBeTruthy();
    fireEvent.click(within(tablo("Tahsilatlar")).getByRole("button", { name: /^Tutar/ }));
    expect(ilkTutar()).toContain("5.000,00");
    fireEvent.click(within(tablo("Tahsilatlar")).getByRole("button", { name: /^Tutar/ }));
    expect(ilkTutar()).toContain("100,00");
    expect(within(tablo("Tahsilatlar")).getByRole("columnheader", { name: /Tutar/ }).getAttribute("aria-sort")).toBe("ascending");
  });

  it("writes a month-only row as the month, and a program tie as a small \"otomatik\" chip with its reason", () => {
    ac(maliKur(girdiKur()));
    const satir = within(tablo("Tahsilatlar")).getByText("Kasım 2026").closest("tr") as HTMLElement;
    expect(within(satir).queryByText("Kesildi")).toBeNull(); // 2.22.2: no e-SMM column
    expect(screen.queryByText(/e-SMM/)).toBeNull();
    const oto = within(satir).getByText("otomatik");
    expect(oto.closest(".rozet")?.getAttribute("title")).toContain("Adı tek müvekkile uyuyor");
    expect(within(tablo("Tahsilatlar")).getAllByText("otomatik")).toHaveLength(1);
  });

  it("a row is focusable and opens its detail in a window, which only reads", () => {
    ac(maliKur(girdiKur()));
    const satir = within(tablo("Tahsilatlar")).getByText("Kasım 2026").closest("tr") as HTMLElement;
    expect(satir.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(satir, { key: "Enter" });
    const p = screen.getByRole("dialog", { name: /Tahsilat T-0013/ });
    expect(p.textContent).toContain("Adı tek müvekkile uyuyor");
    // 2.27: the labels of the detail stand inside the window's own margin, not on its edge
    expect(within(p).getByRole("group", { name: "Ayrıntı" }).className).toContain("muv-ayrinti");
    expect(within(p).queryByRole("button", { name: /Sil/ })).toBeNull();
    fireEvent.click(within(p).getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("amounts never wrap and carry their currency as a quiet word", () => {
    ac(maliKur(girdiKur()));
    const hucre = within(govdeSatirlari("Tahsilatlar")[0] as HTMLElement).getAllByRole("cell").at(-1) as HTMLElement;
    expect(hucre.querySelector(".muv-para small")?.textContent).toBe("TL");
  });
});

describe("Müvekkil › Mali: masraf table, agreements, empty states", () => {
  it("lists the masraf and the avans with who paid and the Tahsil chip, and a totals row", () => {
    ac(maliKur(girdiKur()));
    const rows = govdeSatirlari("Masraflar");
    expect(rows).toHaveLength(2);
    const masraf = within(tablo("Masraflar")).getByText("Harç").closest("tr") as HTMLElement;
    expect(within(masraf).getByText("Ofis")).toBeTruthy();
    expect(within(masraf).getByText("Alınacak")).toBeTruthy();
    const avans = within(tablo("Masraflar")).getByText("Avans").closest("tr") as HTMLElement;
    expect(within(avans).getByText("Müvekkil")).toBeTruthy();
    const alt = within(tablo("Masraflar")).getByText(/^Toplam · 2 kayıt/).closest("tr") as HTMLElement;
    expect(alt.textContent).toContain("Bakiye");
    expect(alt.textContent).toContain("150,00");
    // the client does not owe: no words, no Kiremit
    expect(alt.textContent).not.toContain("müvekkil borçlu");
    expect(alt.querySelector(".mali-eksi")).toBeNull();
  });

  it("the masraf table carries the balance after every line, so the balance is read over time", () => {
    ac(maliKur(girdiKur()));
    // X-0001 Posta −50,00 (03.03), then X-0002 avans +200,00 (04.03): the balance goes −50,00 then +150,00; newest is on top
    const [yeniSatir, eskiSatir] = govdeSatirlari("Masraflar");
    expect(within(tablo("Masraflar")).getByRole("columnheader", { name: "Bakiye" })).toBeTruthy();
    expect(within(yeniSatir as HTMLElement).getAllByRole("cell").at(-1)?.textContent).toContain("150,00");
    expect(within(eskiSatir as HTMLElement).getAllByRole("cell").at(-1)?.textContent).toContain("-50,00");
  });

  it("when the client owes the office the balance line says \"müvekkil borçlu\" in words and takes the Kiremit; other amounts stay in ink", () => {
    const borclu: MaliGirdi = { ...girdiKur(), masraflar: [X("X-0001", "2026-03-03", { gider: 124000, aciklama: "Bilirkişi" })] };
    ac(maliKur(borclu));
    const alt = within(tablo("Masraflar")).getByText(/^Toplam · 1 kayıt/).closest("tr") as HTMLElement;
    expect(alt.textContent).toContain("müvekkil borçlu");
    expect(alt.querySelector(".mali-eksi")?.textContent).toContain("1.240,00");
    expect((govdeSatirlari("Masraflar")[0] as HTMLElement).querySelector(".mali-eksi")).toBeNull();
  });

  it("an agreement is a table row with its progress and the next due date; none says so in one line", () => {
    ac(maliKur(girdiKur()));
    const satir = govdeSatirlari("Anlaşmalar")[0] as HTMLElement;
    expect(satir.textContent).toContain("1 / 3 taksit");
    expect(satir.textContent).toContain("01.12.2026");
    expect(satir.textContent).toContain("Bekliyor");
    expect(within(satir).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    expect(screen.queryByRole("article")).toBeNull();
    cleanup();
    ac({ ...maliKur(girdiKur()), anlasmalar: [], ekstre: { ozet: null, tahsilat: [{ id: "x" }] as never, gider: [], avans: [] } });
    expect(screen.getByText("Anlaşma yok.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Anlaşma ekle" })).toBeTruthy();
  });

  it("each table has its own add button; the ones that write are closed when nobody is connected, with the reason", () => {
    ac(maliKur(girdiKur()));
    const t = screen.getByRole("button", { name: "Tahsilat ekle" }) as HTMLButtonElement;
    expect(t.disabled).toBe(true);
    // the reason is said in words on the page, not in a hover tip
    expect(screen.getByText(/büroyu açın/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Masraf ekle" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Anlaşma ekle" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Ekstre indir" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("a client with no record at all shows one quiet sentence with the three add buttons, and no table", () => {
    const bos: MaliGirdi = { ...girdiKur(), tahsilatlar: [], masraflar: [] };
    ac({ ...maliKur(bos), anlasmalar: [], ekstre: { ozet: null, tahsilat: [], gider: [], avans: [] } });
    expect(screen.getByText("Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    for (const ad of ["Tahsilat ekle", "Masraf ekle", "Anlaşma ekle"]) expect(screen.getByRole("button", { name: ad })).toBeTruthy();
  });
});

describe("Müvekkil › Mali: the unmatched notice", () => {
  const sonuc = (gruplar: { etiket: string; satir: number }[]) => ({ turler: { tahsilat: { satir: 0, toplam: {}, gruplar } } }) as unknown as ReturnType<typeof eslesmemisListesi>;

  it("counts the rows of unmatched names that resemble the client, by the first distinctive word", () => {
    expect(benzerEslesmemis("HAKSAN MAKİNA Sanayi Ltd. Şti.", sonuc([{ etiket: "Haksan; Zorkaya", satir: 3 }, { etiket: "Başka", satir: 9 }]))).toEqual({ sayi: 3, ara: "haksan" });
    expect(benzerEslesmemis("Kurgu Ltd", sonuc([{ etiket: "Başka", satir: 9 }]))).toEqual({ sayi: 0, ara: "" });
    expect(benzerEslesmemis("Kurgu Ltd", null)).toEqual({ sayi: 0, ara: "" });
  });

  it("is one warning line with the link to the Eşleşmemiş pop-up when rows resemble the client, and nothing otherwise", async () => {
    const MUV = [{ "KCD NO": "M-0095", "AD / UNVAN": "HAKSAN MAKİNA", DURUM: "Aktif" }];
    const TH = [{ "KCD NO": "T-0004", "TARİH": "05.03.2026", "MÜVEKKİL": "Haksan; Zorkaya", "NET (TL)": "400,00", DURUM: "Geçerli" }];
    const dosyalar = veri as unknown as Record<string, { ad: string; sekmeler: Record<string, Deger[][]>; idler: Record<string, number> }>;
    const tohumla = (s: Parameters<NonNullable<Parameters<typeof kur>[1]>>[0]) => {
      const yaz = (id: string, sekme: string, satirlar: Record<string, string>[], ekle: boolean) => {
        const d = dosyalar[id];
        const bas = d?.sekmeler[sekme]?.[0];
        if (!d || !bas) throw new Error(sekme);
        const eski = ekle ? d.sekmeler[sekme]?.slice(1) ?? [] : [];
        s.dosyaKur(id, d.ad, { ...d.sekmeler, [sekme]: [bas, ...eski, ...satirlar.map((r) => bas.map((b) => r[String(b)] ?? ""))] }, { sekmeIdleri: d.idler });
      };
      yaz(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER", MUV, true);
      yaz(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar", TH, false);
      return s;
    };
    const { o } = await kur({}, tohumla);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const mali = muvekkilMalisi(m, "M-0095", "2026-11-25");
    if (!mali) throw new Error("no gelir");
    render(
      <OturumSaglayici oturum={o}>
        <MaliSekmesi mali={mali} no="M-0095" ad="HAKSAN MAKİNA" donem="buYil" onDonem={() => undefined} yazabilir bugun="2026-11-25" />
      </OturumSaglayici>,
    );
    const not = screen.getByRole("status");
    expect(not.textContent).toContain("Bu ada benzeyen 1 eşleşmemiş kayıt var");
    expect(decodeURIComponent((within(not).getByRole("link", { name: "Gözden geçir" }) as HTMLAnchorElement).getAttribute("href") ?? "")).toBe("#mali?s=gelir&p=eslesmemis&e=haksan");
    cleanup();
    render(
      <OturumSaglayici oturum={o}>
        <MaliSekmesi mali={mali} no="M-0095" ad="Kurgu Ltd" donem="buYil" onDonem={() => undefined} yazabilir bugun="2026-11-25" />
      </OturumSaglayici>,
    );
    expect(screen.queryByText(/Bu ada benzeyen/)).toBeNull();
    // the old stray link is gone for good
    expect(screen.queryByText(/Eşleşmemiş kayıtlarda ara/)).toBeNull();
  });
});

describe("muvekkilEkstresi: one source of numbers", () => {
  it("cuts the Mali queries for the client: cards, rows and the join with the sheet row", () => {
    const e = muvekkilEkstresi(girdiKur(), "M-0001", "buYil", BUGUN);
    expect(e.tahsilatlar).toHaveLength(13);
    expect(e.tahsilatlar.find((t) => t.kayitNo === "T-0013")).toMatchObject({ ay: "2026-11", tarih: "", otomatik: "Adı tek müvekkile uyuyor" });
    expect(e.masraflar.map((m) => [m.kayitNo, m.odeyen, m.tahsil])).toEqual([["X-0001", "Ofis", "Alınacak"], ["X-0002", "Müvekkil", ""]]);
    expect(e.grup?.bakiye).toBe(15000);
    expect(muvekkilEkstresi(girdiKur(), "M-0001", "tumu", BUGUN).tahsilatlar).toHaveLength(14);
  });
});
