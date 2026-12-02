import type { Taslak } from "../../../alan/belge/sorgular";
import type { Kanal } from "../../../alan/belge/sorgular";
import type { Bicim } from "../../../servis/disaAktar";
import type { IctihatPlug } from "../../../servis/ictihat";
import { NedenSatiri, Pencere as Kutu } from "../../ds";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import { DriveFormu, SunulduFormu } from "./BelgeFormlari";
import { ISAKISI_AD, type IsAkisiPenceresi, type Pencere } from "./belgeSekmeler";
import { BelgeIsAkisi } from "./BelgeIsAkisi";
import { AcikSureOnerisi, DosyayaEklePenceresi } from "./DosyalaPencereleri";

/** The windows that open over the document window: İçtihat, Drive, move to a dosya, deadlines to close, Sunuldu. */
export function BelgePencereleri({
  taslak, simdi, kim, baglandi, pencere, setPencere, ictihatPlug, ictihatAcik, setIctihatAcik, karardanEkle, atifOnce, driveKaydet,
  bicim, setBicim, kanal, setKanal, tarih, setTarih, evrak, setEvrak, isaretHata, isaretle,
}: {
  taslak: Taslak;
  simdi: string;
  kim: string;
  baglandi: boolean;
  pencere: Pencere;
  setPencere: (p: Pencere) => void;
  ictihatPlug: IctihatPlug | null;
  ictihatAcik: boolean;
  setIctihatAcik: (a: boolean) => void;
  karardanEkle: (kunye: string, secilen: string) => void;
  atifOnce: (ad: string, devam: () => void) => Promise<void>;
  driveKaydet: () => Promise<void>;
  bicim: Bicim;
  setBicim: (b: Bicim) => void;
  kanal: Kanal;
  setKanal: (k: Kanal) => void;
  tarih: string;
  setTarih: (t: string) => void;
  evrak: string;
  setEvrak: (e: string) => void;
  isaretHata: string;
  isaretle: () => void;
}) {
  return (
    <>
      {ictihatAcik && ictihatPlug ? (
        <IctihatPenceresi
          plug={ictihatPlug}
          onKapat={() => setIctihatAcik(false)}
          eylemler={(k) => (
            <>
            {k.secilen.trim() ? null : <NedenSatiri neden="Önce karardan bir bölüm seçin." />}
            <button
              type="button"
              className="btn sm primary"
              disabled={!k.secilen.trim()}
              title={k.secilen.trim() ? "Seçili bölümü dilekçeye yeni bir paragraf olarak ekler" : "Önce karardan bir bölüm seçin"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => karardanEkle(k.ad, k.secilen)}
            >
              Dilekçeye ekle
            </button>
            </>
          )}
        />
      ) : null}
      {pencere === "drive" ? <DriveFormu taslak={taslak} bicim={bicim} onBicim={setBicim} onKaydet={() => { setPencere(null); void atifOnce("Yine de kaydet", () => void driveKaydet()); }} onKapat={() => setPencere(null)} /> : null}
      {pencere === "tur" || pencere === "inceleme" || pencere === "bagli" || pencere === "ekler" || pencere === "karsilastir" || pencere === "notlar" ? (
        <Kutu baslik={ISAKISI_AD[pencere as IsAkisiPenceresi]} onKapat={() => setPencere(null)} boyut="M">
          <BelgeIsAkisi taslak={taslak} kim={kim} zaman={simdi} bolum={pencere} />
        </Kutu>
      ) : null}
      {pencere === "dosyala" ? <DosyayaEklePenceresi taslakId={taslak.id} onKapat={() => setPencere(null)} /> : null}
      {pencere === "sureler" && baglandi ? <AcikSureOnerisi dosyaNo={taslak.dosyaNo} gun={simdi.slice(0, 10)} onKapat={() => setPencere(null)} /> : null}
      {pencere === "sunuldu" ? (
        <SunulduFormu kanal={kanal} onKanal={setKanal} tarih={tarih} onTarih={setTarih} evrak={evrak} onEvrak={setEvrak} hata={isaretHata} onIsaretle={isaretle} onKapat={() => setPencere(null)} />
      ) : null}
    </>
  );
}
