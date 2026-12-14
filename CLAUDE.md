# Dragon Realm — aturan untuk Claude

Spesifikasi lengkap ada di `PRD.md`. Baca bagian yang relevan sebelum mengerjakan fase apa pun.

## Aturan tetap
- Proyek ini **hanya berjalan lokal** (`npm run dev`). Jangan menambahkan deploy, upload, Electron, Steam, hosting, analytics, atau pemanggilan ke server/API luar.
- Semua library dipasang lewat npm. Jangan pakai CDN.
- **Tanpa file aset**: visual dibuat dari geometri dan shader, suara dari Web Audio API. Jangan pakai addon Three.js yang butuh file tekstur (mis. `Water`).
- Kerjakan **hanya fase yang diminta**. Jangan mengimplementasikan fase berikutnya, dan jangan mengubah kode yang tidak terkait.
- Semua fitur yang sudah jalan harus tetap jalan. Tidak boleh ada error di Console.
- Setiap file maksimal sekitar 300 baris. Kalau lebih, pecah menjadi modul baru.
- Semua angka penyeimbang (damage, HP, kecepatan, posisi lokasi, kualitas grafis) ada di `src/config.js`, tidak ditulis langsung di file lain.
- Modul berkomunikasi lewat event bus `src/core/events.js`. Misalnya combat tidak memanggil quest secara langsung.
- Gunakan `getHeight(x, z)` dari `src/world/terrain.js` untuk semua yang berdiri atau bergerak di atas tanah.
- Fitur debug (panel F3, lil-gui) hanya aktif di mode dev (`import.meta.env.DEV`).

- Drive C hampir penuh. Jangan menyimpan apa pun ke C; cache npm sudah diarahkan ke `D:/npm-cache` lewat `.npmrc`.

## Setelah menyelesaikan fase
- Pastikan `npm run dev` jalan tanpa error di Console.
- Sebutkan kriteria selesai mana yang sudah terpenuhi dan mana yang belum.
- Setiap task selesai: stage, commit, lalu push ke `origin main` (https://github.com/Otik133040040/dragon). Jangan meng-commit file rahasia atau `node_modules`.
- Perbarui status task di Taskmaster (`.\task-master set-status ...`).
