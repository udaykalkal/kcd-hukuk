import { Logo } from "./Logo";

/**
 * The published page is given only to a signed-in member. If it still can not learn who that is (the office's server did
 * not answer when it started, or the sign-in ran out), there is nothing to choose: try again, or sign in again.
 */
export function UlasilamadiEkrani() {
  return (
    <div className="gate">
      <div className="gate-in">
        <Logo boy={56} />
        <h1 className="serif">Büroya ulaşılamıyor</h1>
        <p className="muted">İnternet bağlantınızı kontrol edip yeniden deneyin. Sürerse Google ile yeniden giriş yapın.</p>
        <div className="gate-eylem">
          <button type="button" className="btn primary" onClick={() => location.reload()}>Yeniden dene</button>
          <a className="btn" href="/aktarici/oturum/giris">Google ile giriş yap</a>
        </div>
      </div>
    </div>
  );
}
