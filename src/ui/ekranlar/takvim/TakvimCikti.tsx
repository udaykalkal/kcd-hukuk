import { gunAdi, gunMetni, TUR_ADI, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { KagitYazdir } from "../ortak/KagitYazdir";

/** The calendar on paper (publish 2.5): the entries the screen shows, day by day, for the office wall or for court. */
export function TakvimCikti({ baslik, bugunMetni, ogeler, onBitti }: { baslik: string; bugunMetni: string; ogeler: readonly TakvimOgesi[]; onBitti: () => void }) {
  const gunler = new Map<string, TakvimOgesi[]>();
  for (const x of ogeler) gunler.set(x.gun, [...(gunler.get(x.gun) ?? []), x]);
  return (
    <KagitYazdir onBitti={onBitti}>
      <h1>{baslik}</h1>
      <p className="hk-yazdir-tarih">Yazdırma: {bugunMetni}</p>
      {gunler.size === 0 ? <p>Kayıt yok.</p> : null}
      {[...gunler].map(([gun, liste]) => (
        <section key={gun}>
          <h2>{gunMetni(gun)} · {gunAdi(gun)}</h2>
          <table className="hk-yazdir-tablo">
            <tbody>
              {liste.map((x) => (
                <tr key={x.id}>
                  <td className="hk-yazdir-saat">{x.saat ?? ""}</td>
                  <td>
                    <strong>{TUR_ADI[x.tur]}</strong> · {x.baslik}
                    <br />
                    {[[x.muvekkil, x.karsi].filter(Boolean).join(" – "), x.esas, x.dosyaNo, x.yer !== x.baslik ? x.yer : ""].filter(Boolean).join(" · ")}
                  </td>
                  <td>{x.kisiler.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </KagitYazdir>
  );
}
