import { Link, Outlet } from 'react-router-dom';
import { ShieldCheck, LogOut, LayoutDashboard, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div>
      <div className="sandbox-banner">
        Mode Sandbox — bukan uang asli. Seluruh transaksi menggunakan simulasi Midtrans Sandbox.
      </div>
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand-mark">
            <img
              src="/gambar/Logo%20Gotong%20Dana.png"
              alt="Logo GotongDana"
              style={{ width: 34, height: 34, objectFit: 'contain', borderRadius: 6 }}
            />
            <span>GotongDana</span>
          </Link>

          <nav className="nav-actions">
            <Link to="/" className="btn btn-secondary btn-sm">
              Katalog
            </Link>
            {user ? (
              <>
                <Link to="/dashboard" className="btn btn-secondary btn-sm">
                  <LayoutDashboard size={15} />
                  Dashboard
                </Link>
                {user.role === 'ADMIN' && (
                  <Link to="/admin" className="btn btn-secondary btn-sm">
                    <ShieldAlert size={15} />
                    Admin
                  </Link>
                )}
                <button type="button" onClick={logout} className="btn btn-secondary btn-sm">
                  <LogOut size={15} />
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link to="/masuk" className="btn btn-secondary btn-sm">
                  Masuk
                </Link>
                <Link to="/daftar" className="btn btn-primary btn-sm">
                  Daftar
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="app-footer">
        <div className="footer-inner">
          <div>
            <div style={{ fontSize: '1.125rem', fontWeight: 800, marginBottom: 10 }}>GotongDana</div>
            <p style={{ margin: '0 0 16px', fontSize: '0.875rem', color: 'rgba(255,255,255,0.88)', maxWidth: 420 }}>
              Platform crowdfunding &amp; donasi online berbahasa Indonesia. Berjalan dalam Mode Sandbox (bukan uang asli) dengan verifikasi webhook Midtrans dan laporan pencairan publik.
            </p>
            <div style={{ fontSize: '0.875rem', fontWeight: 700, marginBottom: 8 }}>Bahasa</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span style={{ border: '1px solid rgba(255,255,255,0.55)', borderRadius: 999, padding: '4px 12px', fontSize: '0.8125rem' }}>
                Bahasa Indonesia
              </span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 12 }}>Tentang</div>
            <ul className="footer-links">
              <li><Link to="/">Katalog Kampanye</Link></li>
              <li><Link to="/dashboard/kampanye/baru">Galang Dana</Link></li>
              <li><Link to="/kyc">Verifikasi KYC</Link></li>
              <li><Link to="/dashboard">Dashboard</Link></li>
              <li><Link to="/faq">FAQ</Link></li>
              <li><Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link></li>
              <li><Link to="/masuk">Masuk / Daftar</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          © GotongDana 2026 · Mode Sandbox
        </div>
      </footer>
    </div>
  );
}
