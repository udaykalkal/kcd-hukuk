// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { Ictihat } from "./Ictihat";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("İçtihat", () => {
  it("with no service set up, asks for the address and the key and keeps them on this device", () => {
    render(<Ictihat />);
    const f = screen.getByRole("form", { name: "İçtihat hizmeti" });
    expect((within(f).getByRole("button", { name: "Bağlan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText("Erişim anahtarı"), { target: { value: "gizli" } });
    expect((within(f).getByRole("button", { name: "Bağlan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("nothing is searchable until a source is downloaded; the download shows its progress; then a search finds and opens a decision", async () => {
    const f = ictihatSahte();
    render(<Ictihat plug={f} />);
    expect(await screen.findByText(/Henüz aranabilir kaynak yok/)).toBeTruthy();
    expect(screen.queryByRole("form", { name: "İçtihat ara" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Yargıtay" })).toBeNull();
    // the lawyer's page has no download controls: the yönetici downloads in Ayarlar › Yönetim
    expect(screen.queryByRole("button", { name: "Yönetici" })).toBeNull();
    // Ayarlar › Yönetim downloads the source (the made-up service finishes after two steps); the page then finds it ready
    cleanup();
    await f.indir("yargitay");
    await act(async () => {
      f.ilerlet();
      f.ilerlet();
    });
    render(<Ictihat plug={f} />);
    await waitFor(() => expect(screen.getByRole("form", { name: "İçtihat ara" })).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira bedelinin" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    expect(within(liste).getByText(/3\. Hukuk Dairesi/)).toBeTruthy();
    fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
    const d = await screen.findByRole("dialog", { name: /3\. Hukuk Dairesi · 2025\/10 E\., 2026\/5 K\. · 12\.01\.2026/ });
    expect(d.textContent).toContain("kiracının itirazı yerindedir");
  });

  it("a search with no match says so", async () => {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    render(<Ictihat plug={f} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "zamanaşımı" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect(await screen.findByText("Bu aramayla karar bulunamadı.")).toBeTruthy();
  });

  it("an unreachable service is said in plain words", async () => {
    const kopuk = { ...ictihatSahte(), durum: async () => ({ ok: false as const, kod: "ictihat_ulasilamiyor" as const }) };
    render(<Ictihat plug={kopuk} />);
    expect((await screen.findByRole("alert")).textContent).toContain("İçtihat hizmetine ulaşılamıyor");
  });

  async function hazirKur() {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    return f;
  }

  it("Enter in the search box runs the search", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    const kutu = await screen.findByLabelText("Ne arıyorsunuz");
    fireEvent.change(kutu, { target: { value: "kira bedelinin" } });
    fireEvent.submit(kutu.closest("form")!);
    expect(await screen.findByRole("list", { name: "Sonuçlar" })).toBeTruthy();
    expect(screen.getByText(/^\d+ karar · uygunluk puanına göre sıralı$/)).toBeTruthy();
  });

  it("each state has its own sentence: not searched yet, waiting, failed, no source", async () => {
    const f = await hazirKur();
    let birak: () => void = () => undefined;
    const yavas = { ...f, ara: (i: Parameters<typeof f.ara>[0]) => new Promise<Awaited<ReturnType<typeof f.ara>>>((coz) => { birak = () => void f.ara(i).then(coz); }) };
    const { unmount } = render(<Ictihat plug={yavas} />);
    expect(await screen.findByText(/Henüz arama yapmadınız/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect(await screen.findByText("Aranıyor…")).toBeTruthy();
    await act(async () => { birak(); });
    await waitFor(() => expect(screen.queryByText("Aranıyor…")).toBeNull());
    unmount();

    const bozuk = { ...f, ara: async () => ({ ok: false as const, kod: "ictihat_ulasilamiyor" as const }) };
    render(<Ictihat plug={bozuk} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Arama olmadı: İçtihat hizmetine ulaşılamıyor");
    cleanup();

    render(<Ictihat plug={ictihatSahte()} />);
    expect(await screen.findByText(/Henüz aranabilir kaynak yok/)).toBeTruthy();
  });

  it("the decision window counts matches in the text", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "kira" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
    const d = await screen.findByRole("dialog");
    fireEvent.change(within(d).getByLabelText("Metinde ara"), { target: { value: "kira" } });
    expect(within(d).getByLabelText("Eşleşme sayısı").textContent).toMatch(/^1 \/ [1-9]\d*$/);
    expect(d.querySelectorAll("mark").length).toBeGreaterThan(0);
    expect(within(d).getByRole("button", { name: "Künyeyi kopyala" })).toBeTruthy();
  });

  it("the İçtihat page has no Yönetici button and no admin action in Kaynaklar (those are in Ayarlar › Yönetim)", async () => {
    const f = await hazirKur();
    render(<Ictihat plug={f} />);
    await screen.findByLabelText("Ne arıyorsunuz");
    expect(screen.queryByRole("button", { name: "Yönetici" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Yargıtay" })).toBeNull();
    expect(screen.getByRole("button", { name: "Kaynaklar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Karar ekle" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kaynaklar" }));
    const pencere = await screen.findByRole("dialog", { name: "Kaynaklar" });
    await within(pencere).findByText("Yargıtay");
    expect(within(pencere).queryByRole("button", { name: /Şimdi güncelle/ })).toBeNull();
    expect(within(pencere).queryByRole("button", { name: /İndir|Kaldır/ })).toBeNull();
  });

  it("only ready sources are offered as filter chips", async () => {
    render(<Ictihat plug={await hazirKur()} />);
    const cipler = await screen.findByRole("group", { name: "Aranacak kaynaklar" });
    expect(within(cipler).getByRole("button", { name: "Yargıtay" })).toBeTruthy();
    expect(cipler.textContent).not.toMatch(/hazır değil|hazırlanıyor/);
    expect(within(cipler).getAllByRole("button").length).toBe(1);
  });
});

describe("İçtihat: the office's own decisions and the sources view", () => {
  async function hazir() {
    const f = ictihatSahte();
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    return f;
  }
  const BASLIK = "T.C. YARGITAY 3. Hukuk Dairesi 2022/5678 E., 2023/910 K. 03.05.2023 tarihli karar. Kiracının tahliyesi istenmiştir.";

  it("Karar ekle: paste, read the künye, add; the decision is found at once and marked as the office's", async () => {
    render(<Ictihat plug={await hazir()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Karar ekle" }));
    const pencere = await screen.findByRole("dialog", { name: "Karar ekle" });
    fireEvent.change(within(pencere).getByLabelText("Karar metni"), { target: { value: BASLIK } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Künyeyi oku" }));
    fireEvent.click(await within(pencere).findByRole("button", { name: "Ekle" }));
    expect((await screen.findByRole("status")).textContent).toContain("Karar eklendi: Yargıtay 3. Hukuk Dairesi · 2022/5678 E., 2023/910 K. · 03.05.2023");
    expect(screen.queryByRole("dialog", { name: "Karar ekle" })).toBeNull();
    // the new source appears among the chips and the search finds the decision
    expect(within(await screen.findByRole("group", { name: "Aranacak kaynaklar" })).getByRole("button", { name: "Ofis kararları" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Ne arıyorsunuz"), { target: { value: "tahliyesi" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    expect(within(liste).getByText("Ofis kararı")).toBeTruthy();
  });

  it("Kaynaklar: each source with its count, newest decision and last check; read only here; the update button is in Ayarlar", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    render(<Ictihat plug={f} />);
    fireEvent.click(await screen.findByRole("button", { name: "Kaynaklar" }));
    const pencere = await screen.findByRole("dialog", { name: "Kaynaklar" });
    const yargitay = (await within(pencere).findByText("Yargıtay")).closest("li")!;
    expect(yargitay.textContent).toContain("Son kontrol 25.11.2026 10:00");
    const ofis = within(pencere).getByText("Ofis kararları").closest("li")!;
    expect(ofis.textContent).toContain("Son karar 03.05.2023");
    expect(ofis.textContent).toContain("Ofis kararı");
    expect(within(ofis as HTMLElement).queryByRole("button", { name: /Şimdi güncelle/ })).toBeNull();
    expect(within(yargitay as HTMLElement).queryByRole("button", { name: /Şimdi güncelle/ })).toBeNull();
  });

  it("the yönetici can take an office decision out of the search; it is not deleted", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    render(<Ictihat plug={f} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "tahliyesi" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    fireEvent.click(within(liste).getByRole("button", { name: "Kararı aç" }));
    const d = await screen.findByRole("dialog", { name: /3\. Hukuk Dairesi/ });
    fireEvent.click(within(d).getByRole("button", { name: "Aramadan çıkar" }));
    expect((await screen.findByText("Karar aramadan çıkarıldı. Kayıt silinmedi.")).tagName).toBe("P");
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
    expect((await f.karar("ofis:1")).ok).toBe(true);
  });

  it("Düzelt: the yönetici corrects the künye and the text of an office decision; the old one is archived (not deleted), the corrected one is searchable", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    render(<Ictihat plug={f} />);
    fireEvent.change(await screen.findByLabelText("Ne arıyorsunuz"), { target: { value: "tahliyesi" } });
    fireEvent.click(screen.getByRole("button", { name: "Ara" }));
    const liste = await screen.findByRole("list", { name: "Sonuçlar" });
    fireEvent.click(within(liste).getByRole("button", { name: "Kararı aç" }));
    const d = await screen.findByRole("dialog", { name: /3\. Hukuk Dairesi/ });
    fireEvent.click(within(d).getByRole("button", { name: "Düzelt" }));
    const p = await screen.findByRole("dialog", { name: "Kararı düzelt" });
    // nothing changed yet: Düzelt is off
    expect((within(p).getByRole("button", { name: "Düzelt" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(p).getByLabelText("Karar no"), { target: { value: "2023/911" } });
    fireEvent.change(within(p).getByLabelText("Karar metni"), { target: { value: "Düzeltilmiş metin: tahliyesi istenmiştir." } });
    fireEvent.click(within(p).getByRole("button", { name: "Düzelt" }));
    expect((await screen.findByText(/Karar düzeltildi:/)).textContent).toContain("2023/911 K.");
    expect(screen.queryByRole("dialog", { name: "Kararı düzelt" })).toBeNull();
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
    expect((await f.karar("ofis:1")).ok).toBe(true);
    const ara = await f.ara({ q: "tahliyesi" });
    expect(ara.ok && ara.deger.filter((k) => k.kaynak === "ofis").map((k) => k.karar)).toEqual(["2023/911"]);
  });

  it("Düzelt with the same künye (only the text changed) still works: the old entry is archived in the same step", async () => {
    const f = await hazir();
    await f.kararEkle({ metin: BASLIK });
    const r = await f.kararEkle({ metin: "Yeni metin tahliyesi", kunye: { mahkeme: "Yargıtay", daire: "3. Hukuk Dairesi", esas: "2022/5678", karar: "2023/910", tarih: "2023-05-03" }, yerine: "ofis:1" });
    expect(r.ok).toBe(true);
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
    // a decision that does not exist cannot be replaced, and nothing is archived
    expect((await f.kararEkle({ metin: BASLIK, kunye: { esas: "2020/1", mahkeme: "X" }, yerine: "ofis:99" })).ok).toBe(false);
    expect(f.arsivlenenler()).toEqual(["ofis:1"]);
  });
});
