// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bakimOku, bakimYaz } from "../../../cekirdek/bakim";
import { kur } from "../../../oturum/sahteKur";
import type { IkinciKopyaKaydi } from "../../../oturum/yedekTipleri";
import { yedekSahte, type SahteYedek } from "../../../oturum/sahteYedek";
import { OturumSaglayici } from "../../kancalar";
import { yedekUyarisiOku, yedekUyarisiYaz } from "../../app/yedekUyari";
import { useYedekDurumu } from "./useYedekDurumu";
import { YedekKarti } from "./YedekKarti";

const saat = () => new Date("2026-11-23T07:00:00Z");
const indirilen: string[] = [];
beforeEach(() => {
  indirilen.length = 0;
  URL.createObjectURL = () => "blob:yedek";
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    indirilen.push(this.download);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  bakimYaz(false);
});

function Dene({ kapi }: { kapi: SahteYedek }) {
  return <YedekKarti d={useYedekDurumu(kapi)} />;
}
async function ac(kapi: SahteYedek) {
  const k = await kur({}, undefined, { yonetici: true, yedek: kapi });
  render(
    <OturumSaglayici oturum={k.o}>
      <Dene kapi={kapi} />
    </OturumSaglayici>,
  );
  const kart = within(await screen.findByRole("region", { name: "Yedekleme" }));
  await waitFor(() => expect(kart.queryByText("Yedek durumu okunuyor…")).toBeNull());
  return { ...k, kart };
}
const dosya = (id: string, ad: string, ek: Partial<{ fazla: boolean; durum: "tamam" | "dogrulanamadi" }> = {}) => ({ id, ad, bayt: 51_200, durum: "tamam" as const, zaman: null, fazla: false, ...ek });
const pencere = () => within(screen.getByRole("dialog", { name: "Yedekler" }));

describe("Ayarlar › Yedekleme: the state is said plainly", () => {
  it("carries no label of its own; with no backup it says so, and 'Şimdi yedekle' takes one and shows it verified", async () => {
    const kapi = yedekSahte({ saat });
    yedekUyarisiYaz("eski uyarı");
    const t = await ac(kapi);
    expect(t.kart.queryByText("Yönetici")).toBeNull(); // the page says it once, in one line above the cards
    expect(t.kart.getByText("Henüz yedek yok.")).toBeTruthy();
    fireEvent.click(t.kart.getByRole("button", { name: "Şimdi yedekle" }));
    await waitFor(() => expect(t.kart.getByText("Son yedek: 23.11.2026 10:00 · doğrulandı")).toBeTruthy());
    expect(kapi.cagri).toContain("al");
    // the page's warning about today's backup is no longer true
    expect(yedekUyarisiOku()).toBe("");
  });

  it("19-UB-01: 'Şimdi yedekle' is tinted: the card has no filled button", async () => {
    const t = await ac(yedekSahte({ saat }));
    expect(t.kart.getByRole("button", { name: "Şimdi yedekle" }).className).not.toContain("primary");
  });

  it("a failed attempt is an alert with its reason, and the last good backup stays named", async () => {
    const kapi = yedekSahte({ saat, durum: { son: { gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "basarisiz", hata: "yedek_yazilamadi" }, sonBasarili: { gun: "2026-11-22", zaman: "2026-11-22T06:00:00Z", kim: "a", durum: "tamam" } } });
    const t = await ac(kapi);
    expect(t.kart.getByRole("alert").textContent).toContain("Son yedek denemesi başarısız (23.11.2026 09:00)");
    expect(t.kart.getByRole("alert").textContent).toContain("Yedek klasörüne yazılamadı");
    expect(t.kart.getByText("Son sağlam yedek: 22.11.2026 09:00")).toBeTruthy();
  });

  it("2.19.2: a refused Drive request says the step in words and gives the administrator one detail line; no 'unknown reason', no 'check your internet'", async () => {
    const kapi = yedekSahte({ saat, durum: { son: { gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "basarisiz", hata: "drive_yasak", adim: "bayt", oturumAnahtarlari: ["uploadType", "upload_id", "upload_protocol"], kimlikUzunlugu: 400 } } });
    const t = await ac(kapi);
    const metin = t.kart.getByRole("alert").textContent ?? "";
    expect(metin).toContain("Program bu Drive isteğine izin vermedi; yedek alınamadı. Destek ile paylaşın: Drive'a yazılırken.");
    expect(metin).not.toContain("Neden bilinmiyor");
    expect(metin).not.toContain("internet bağlantınızı");
    expect(t.kart.getByText(/Ayrıntı: kod: drive_yasak · adım: bayt · oturum adresi anahtarları: uploadType, upload_id, upload_protocol · oturum kimliği uzunluğu: 400/)).toBeTruthy();
  });

  it("20-UB-11 (replaces the 2.19.2 one-piece test): a backup taken by the two-step route shows ONE quiet line saying so, nothing amber", async () => {
    const kapi = yedekSahte({ saat, durum: { son: { gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "tamam", yol: "oturumlu" } } });
    const t = await ac(kapi);
    expect(t.kart.getByText("Son yedek: 23.11.2026 09:00 · doğrulandı")).toBeTruthy();
    expect(t.kart.getByText("Ayrıntı: iki adımlı gönderim")).toBeTruthy();
    expect(t.kart.queryByText(/İki adımlı gönderim çalışmadı/)).toBeNull();
  });

  it("20-UB-11: a backup taken in one piece after the two-step route failed says which route wrote it and why, in one calm amber sentence, with the copyable detail (names and lengths, never values)", async () => {
    const kapi = yedekSahte({ saat, durum: { son: { gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "tamam", yol: "tek-parca", oturumHatasi: { adim: "bayt", kod: "drive_yasak", http: 403, oturumAnahtarlari: ["uploadType", "upload_id"], kimlikUzunlugu: 400 } } } });
    const t = await ac(kapi);
    expect(t.kart.getByText("Son yedek: 23.11.2026 09:00 · doğrulandı")).toBeTruthy();
    const uyari = t.kart.getByText(/İki adımlı gönderim çalışmadı/);
    expect(uyari.textContent).toBe("İki adımlı gönderim çalışmadı (Drive'a yazılırken · drive_yasak); yedek tek parça yolla alındı. 5 MB'ı aşan yedek alınamaz: destek ile paylaşın.");
    expect(uyari.className).toContain("ayar-uyari");
    const ayrinti = t.kart.getByText(/^Ayrıntı: /).textContent ?? "";
    expect(ayrinti).toContain("tek parça gönderim (yedek yol)");
    expect(ayrinti).toContain("adım: bayt");
    expect(ayrinti).toContain("kod: drive_yasak");
    expect(ayrinti).toContain("http: 403");
    expect(ayrinti).toContain("oturum adresi anahtarları: uploadType, upload_id");
    expect(ayrinti).toContain("oturum kimliği uzunluğu: 400");
  });

  it("20-UB-11: a member has no backup card at all", async () => {
    const { container } = render(<YedekKarti d={{ kapi: null, durum: null, hata: "", yenile: async () => undefined } as never} />);
    expect(container.textContent).toBe(""); // no relay door for a member: the card is not drawn
  });

  it("a backup that could not be verified is never called a backup; a code the page does not know is shown as it is (2.19.2: not 'unknown')", async () => {
    const kapi = yedekSahte({ saat, durum: { son: { gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "dogrulanamadi", hata: "bilmedigim_kod" } } });
    const t = await ac(kapi);
    expect(t.kart.getByRole("alert").textContent).toContain("Son yedek doğrulanamadı (23.11.2026 09:00)");
    expect(t.kart.getByRole("alert").textContent).toContain("bilmedigim_kod");
    expect(t.kart.getByRole("alert").textContent).not.toContain("Neden bilinmiyor");
    expect(t.kart.queryByText(/· doğrulandı/)).toBeNull();
  });

  it("'Şimdi yedekle' that fails says why", async () => {
    const kapi = yedekSahte({ saat });
    kapi.hata.al = "yedek_klasoru_yok";
    const t = await ac(kapi);
    fireEvent.click(t.kart.getByRole("button", { name: "Şimdi yedekle" }));
    await waitFor(() => expect(t.kart.getAllByRole("alert")[0]?.textContent).toContain("Yedek klasörü bulunamadı"));
  });

  it("a status that cannot be read says so and can be read again", async () => {
    const kapi = yedekSahte({ saat });
    kapi.hata.durum = "baglanti_yok";
    const t = await ac(kapi);
    expect(t.kart.getByRole("alert").textContent).toContain("ulaşılamıyor");
    delete kapi.hata.durum;
    fireEvent.click(t.kart.getByRole("button", { name: "Yeniden dene" }));
    await waitFor(() => expect(t.kart.getByText("Henüz yedek yok.")).toBeTruthy());
  });

  it("a half-done restore is an alert", async () => {
    const kapi = yedekSahte({ saat, durum: { sonGeriYukleme: { zaman: "2026-11-23T06:00:00Z", kim: "a", ad: "KCD Yedek 2026-11-20.zip", durum: "yarim" } } });
    const t = await ac(kapi);
    expect(t.kart.getByRole("alert").textContent).toContain("Geri yükleme yarım kaldı");
  });
});

describe("19-UB-15: the second copy on the backup card (only when the feature is on)", () => {
  const sonIle = (ikinci?: IkinciKopyaKaydi) => ({ gun: "2026-11-23", zaman: "2026-11-23T06:00:00Z", kim: "a", durum: "tamam" as const, ...(ikinci ? { ikinciKopya: ikinci } : {}) });
  it("off: no line about it", async () => {
    const t = await ac(yedekSahte({ saat, durum: { son: sonIle() } }));
    expect(t.kart.queryByText(/İkinci kopya/)).toBeNull();
  });
  it("on and taken: its time, and the Drive line stays as it was", async () => {
    const t = await ac(yedekSahte({ saat, durum: { son: sonIle({ durum: "tamam", ad: "x.zip", zaman: "2026-11-23T06:05:00Z" }) } }));
    expect(t.kart.getByText("İkinci kopya: 23.11.2026 09:05 · alındı ve boyutu doğrulandı")).toBeTruthy();
    expect(t.kart.getByText("Son yedek: 23.11.2026 09:00 · doğrulandı")).toBeTruthy();
  });
  it("on and failed: an alert with the reason in words, and Drive's backup is not called failed", async () => {
    const t = await ac(yedekSahte({ saat, durum: { son: sonIle({ durum: "alinamadi", ad: "x.zip", zaman: "2026-11-23T06:05:00Z", neden: "yetki", ileti: "ikinci kopya alınamadı" }) } }));
    const uyari = t.kart.getByRole("alert");
    expect(uyari.textContent).toContain("İkinci kopya alınamadı");
    expect(uyari.textContent).toContain("yazma yetkisi yok");
    expect(uyari.textContent).toContain("Drive’daki yedek etkilenmedi");
    expect(t.kart.getByText("Son yedek: 23.11.2026 09:00 · doğrulandı")).toBeTruthy();
  });
});

describe("Ayarlar › Yedekleme: the monthly copy on a computer", () => {
  it("reminds until a backup is downloaded, then names the day", async () => {
    const kapi = yedekSahte({ saat, durum: { indirmeGerekli: true }, dosyalar: [dosya("y1", "KCD Yedek 2026-11-22.zip")] });
    const t = await ac(kapi);
    expect(t.kart.getByText(/Bu ay bir yedeği kendi bilgisayarınıza indirin/)).toBeTruthy();
    fireEvent.click(t.kart.getByRole("button", { name: "Yedekler" }));
    fireEvent.click(await pencere().findByRole("button", { name: "22.11.2026 yedeğini indir" }));
    await waitFor(() => expect(indirilen).toEqual(["KCD Yedek 2026-11-22.zip"]));
    await waitFor(() => expect(t.kart.queryByText(/Bu ay bir yedeği/)).toBeNull());
    expect(t.kart.getByText("Bilgisayara son indirme: 23.11.2026")).toBeTruthy();
  });

  it("a download that fails saves nothing and says why", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [dosya("y1", "KCD Yedek 2026-11-22.zip")] });
    kapi.hata.indir = "yedek_bozuk";
    const t = await ac(kapi);
    fireEvent.click(t.kart.getByRole("button", { name: "Yedekler" }));
    fireEvent.click(await pencere().findByRole("button", { name: "22.11.2026 yedeğini indir" }));
    await waitFor(() => expect(pencere().getByRole("alert").textContent).toContain("bozuk"));
    expect(indirilen).toEqual([]);
  });
});

describe("Ayarlar › Yedekleme: the list and the way back", () => {
  it("lists newest first, flags what is past keeping and says the program deletes nothing", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [dosya("y3", "KCD Yedek 2026-11-22 15.30.00 geri yükleme öncesi.zip"), dosya("y2", "KCD Yedek 2026-11-21.zip", { durum: "dogrulanamadi" }), dosya("y1", "KCD Yedek 2025-01-05.zip", { fazla: true })] });
    const t = await ac(kapi);
    fireEvent.click(t.kart.getByRole("button", { name: "Yedekler" }));
    const satirlar = await pencere().findAllByRole("listitem");
    expect(satirlar.map((s) => s.querySelector(".ls-t")?.textContent)).toEqual(["22.11.2026 15:30 · geri yükleme öncesi", "21.11.2026", "05.01.2025"]);
    expect(satirlar[1]?.textContent).toContain("Doğrulanamadı");
    expect(satirlar[2]?.textContent).toContain("Süresi geçti");
    expect(pencere().getByText(/Program Drive’dan dosya silmez/)).toBeTruthy();
    expect(pencere().queryByRole("button", { name: /sil/i })).toBeNull();
  });

  it("restore asks for the day of the backup before it does anything, then says where the earlier state is", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [dosya("y1", "KCD Yedek 2026-11-22.zip")] });
    const t = await ac(kapi);
    fireEvent.click(t.kart.getByRole("button", { name: "Yedekler" }));
    fireEvent.click(await pencere().findByRole("button", { name: "22.11.2026 yedeğini geri yükle" }));
    const onay = within(screen.getByRole("dialog", { name: "Yedeği geri yükle" }));
    expect(onay.getByText(/Önce bugünkü durum ayrı bir yedek olarak saklanır/)).toBeTruthy();
    expect(onay.getByText(/Giriş yapabilenler listesi/)).toBeTruthy();
    const dugme = onay.getByRole("button", { name: "Geri yükle" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.change(onay.getByLabelText(/yedeğin gününü yazın/), { target: { value: "21.11.2026" } });
    expect(dugme.disabled).toBe(true);
    expect(kapi.cagri.some((c) => c.startsWith("geri:"))).toBe(false);
    fireEvent.change(onay.getByLabelText(/yedeğin gününü yazın/), { target: { value: " 22.11.2026 " } });
    fireEvent.click(dugme);
    await waitFor(() => expect(onay.getByRole("status").textContent).toContain("Geri yüklendi"));
    expect(kapi.cagri).toContain("geri:y1:KCD Yedek 2026-11-22.zip");
    expect(onay.getByRole("status").textContent).toContain("geri yükleme öncesi");
    expect(onay.queryByRole("button", { name: "Geri yükle" })).toBeNull();
    await waitFor(() => expect(t.kart.getByText(/Son geri yükleme: 23.11.2026 10:00/)).toBeTruthy());
  });

  it("a restore left half-way says the writes are closed and where the earlier state is", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [dosya("y1", "KCD Yedek 2026-11-22.zip")] });
    kapi.hata.geriYukle = "geri_yukleme_yarim";
    const t = await ac(kapi);
    fireEvent.click(t.kart.getByRole("button", { name: "Yedekler" }));
    fireEvent.click(await pencere().findByRole("button", { name: "22.11.2026 yedeğini geri yükle" }));
    const onay = within(screen.getByRole("dialog", { name: "Yedeği geri yükle" }));
    fireEvent.change(onay.getByLabelText(/yedeğin gününü yazın/), { target: { value: "22.11.2026" } });
    fireEvent.click(onay.getByRole("button", { name: "Geri yükle" }));
    await waitFor(() => expect(onay.getByRole("alert").textContent).toContain("yarım kaldı"));
    expect(onay.getByRole("alert").textContent).toContain("geri yükleme öncesi");
    expect(bakimOku()).toBe(true);
  });
});
