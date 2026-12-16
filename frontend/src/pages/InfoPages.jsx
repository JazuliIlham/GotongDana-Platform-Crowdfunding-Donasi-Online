import { Link } from 'react-router-dom';

export function FaqPage() {
  const items = [
    {
      q: 'Apakah transaksi di GotongDana menggunakan uang asli?',
      a: 'Tidak. Aplikasi ini berjalan dalam Mode Sandbox (lingkungan uji coba) sehingga seluruh transaksi dan pencairan adalah simulasi.',
    },
    {
      q: 'Berapa biaya platform yang dikenakan?',
      a: 'Kategori BENCANA dikenakan biaya platform 0% (100% donasi diterima kampanye). Kategori lain (MEDIS, PENDIDIKAN, SOSIAL, KREATIF) dikenakan biaya platform 5% dibulatkan ke bawah.',
    },
    {
      q: 'Bagaimana cara menjadi penggalang dana (Campaigner)?',
      a: 'Daftar akun, lalu ajukan verifikasi KYC dengan mengunggah NIK 16 digit dan foto KTP. Setelah disetujui admin, Anda dapat membuat kampanye.',
    },
    {
      q: 'Bagaimana transparansi penggunaan dana dijamin?',
      a: 'Setiap donasi diverifikasi lewat webhook Midtrans (SHA-512 & anti kredit ganda), dan setiap pencairan dana wajib disertai bukti transfer yang dipublikasikan di tab Dana.',
    },
  ];

  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <h1 style={{ fontSize: '1.375rem', fontWeight: 800, margin: '0 0 16px' }}>Pertanyaan Umum (FAQ)</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {items.map((item) => (
            <div key={item.q} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>{item.q}</div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{item.a}</p>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 20 }}>
          <Link to="/" className="btn btn-primary btn-sm">Kembali ke Katalog</Link>
        </div>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <h1 style={{ fontSize: '1.375rem', fontWeight: 800, margin: '0 0 12px' }}>Syarat &amp; Ketentuan</h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
          GotongDana adalah platform crowdfunding &amp; donasi online berbahasa Indonesia dalam Mode Sandbox untuk keperluan demonstrasi dan portofolio.
        </p>
        <ul style={{ paddingLeft: 20, fontSize: '0.9rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <li>Penggalang dana wajib menyelesaikan verifikasi KYC sebelum membuat kampanye.</li>
          <li>Data NIK dienkripsi menggunakan AES-256-GCM dan foto KTP hanya dapat diakses oleh admin.</li>
          <li>Donasi minimal Rp 10.000 dan pencairan minimal Rp 50.000 sesuai saldo tersedia.</li>
          <li>Admin berhak menangguhkan kampanye jika ditemukan pelanggaran.</li>
        </ul>
        <div style={{ marginTop: 20 }}>
          <Link to="/" className="btn btn-primary btn-sm">Kembali ke Katalog</Link>
        </div>
      </div>
    </div>
  );
}
