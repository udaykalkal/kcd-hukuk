import { useKomut } from "../../kancalar";

/** "Makbuz kesildi" on a collection in the follow-up list (publish 2.10): the e-SMM mark of that record is set. */
export function MakbuzKesildi({ kayitNo, ad }: { kayitNo: string; ad: string }) {
  const komut = useKomut();
  return (
    <button type="button" className="btn sm" disabled={komut.calisiyor} aria-label={`Makbuz kesildi: ${ad}`} onClick={() => void komut.calistir("tahsilatDuzenle", { kayitNo, alanlar: { esmm: true } })}>
      Kesildi
    </button>
  );
}
