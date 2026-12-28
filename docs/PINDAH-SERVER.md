# Pindah server atau ganti domain

## Sebelum apa pun: punya salinan di luar server
Dari komputer Anda (bukan di server):

    bash scripts/pull-backup.sh ubuntu@IP_SERVER ~/path/kunci.key PROYEK FOLDER_APP

Hasilnya `feedbaq-migration-*.tar.gz` di `~/feedbaq-backups`, berisi database dan `.env` (rahasia).
`PROYEK` adalah nama proyek Docker Compose (`docker compose ls`), `FOLDER_APP` folder aplikasi di server.

## Pindah ke VPS lain (domain tetap)
VPS baru: Ubuntu/Debian, 2 vCPU, 4 GB (8 GB+ jika memakai model balasan lokal).

1. Turunkan TTL DNS menjadi 300 detik, sehari sebelumnya.
2. Matikan aplikasi di server lama agar tidak ada data baru: `docker compose -p PROYEK stop app`.
3. Jalankan `pull-backup.sh` (perintah di atas).
4. Kirim bundle dan skrip ke server baru:

       scp ~/feedbaq-backups/feedbaq-migration-*.tar.gz scripts/bootstrap.sh ubuntu@IP_BARU:

5. Di server baru: `bash bootstrap.sh feedbaq-migration-....tar.gz`
   (memasang Docker, mengambil kode, memulihkan data dan `.env`, mengunduh model, memasang cron).
6. Buka port 22, 80, 443 (firewall penyedia dan firewall server).
7. Ubah DNS A record ke IP baru. Sertifikat HTTPS terbit otomatis.
8. Cek `https://DOMAIN/api/health`, masuk, dan coba satu penjualan. Lalu hapus berkas bundle di server baru.

Kalau gagal: arahkan DNS kembali ke IP lama dan `docker compose -p PROYEK start app`.
Perintah berikutnya di server baru memakai proyek `feedbaq`.

## Ganti domain
1. Arahkan DNS domain **lama dan baru** ke server (A record untuk `@`, `app`, dan `ops` jika dipakai).
2. Di server, di folder aplikasi: `bash scripts/set-domain.sh domainbaru.com PROYEK --dry-run`
3. Jika nilainya benar, jalankan tanpa `--dry-run`. Skrip mengubah `.env`, membangun ulang, dan mengalihkan domain lama.
4. Selesaikan daftar yang dicetak skrip (Google, Paddle, email). Tambahkan `--email` hanya setelah domain email baru terverifikasi.

**Jangan lepas domain lama** selama masih ada QR code tercetak atau pelanggan API yang memakainya.
