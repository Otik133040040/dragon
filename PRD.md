# PRD — Game Fantasi Open-World 3D dengan Naga (Lokal di Browser)

| Item | Isi |
|---|---|
| Nama kerja | **Dragon Realm** (ganti sesuai keinginan) |
| Versi dokumen | 1.2 — 14 Desember 2026 |
| Pemilik | Otik |
| Status | Draft, siap dipakai untuk vibe coding di VS Code |
| Cara kerja | VS Code + Claude Code (atau ekstensi Claude), satu fase = satu prompt utama |

### Perubahan di v1.2
- Bagian baru "Arah visual" (1.1): stylized 3D tanpa file aset, dengan material PBR, cahaya lingkungan dari langit prosedural, SSAO, dan bloom.
- HUD ditambah quest tracker di kiri atas.

### Perubahan dari v1.0
- Audio memakai Web Audio API (disintesis dari kode), bukan Howler.js, supaya tetap tanpa file aset.
- Air memakai shader buatan sendiri, bukan addon `Water` (yang butuh file tekstur).
- Fase Combat sekarang datang sebelum Quest, karena quest butuh musuh dan boss.
- Pintu masuk dungeon dan jamur dibuat di Fase 1, supaya quest-nya bisa dikerjakan.
- Fase 5 dipecah menjadi 5a (visual dunia) dan 5b (dungeon, kualitas, FPS).
- Bagian baru: premis, peta dunia (bagian 5), arsitektur dan state (bagian 6), aturan gameplay (bagian 8).
- Debug panel (F3), lil-gui, `git init`, dan `.gitignore` sekarang masuk Fase 0.
- File `CLAUDE.md` berisi aturan tetap untuk AI.

---

## 1. Ringkasan

Game action-RPG fantasi 3D yang berjalan di browser, dibangun dengan Three.js. Pemain menjelajahi dunia terbuka (bukit, danau, sungai, desa, kastil), menunggangi naga merah, mengambil quest dari penduduk desa, melawan troll dan skeleton, lalu mengalahkan boss di dalam kastil. Game hanya dijalankan secara lokal di laptop lewat dev server Vite (`localhost`) dan dibuka di Chrome. Tidak ada upload, deploy, atau rilis ke platform mana pun.

Semua aset dibuat dari kode: visual dari geometri primitif dan shader, suara dari Web Audio API. Tidak ada file gambar, model 3D, atau audio, sehingga proyek ringan dan mudah diubah oleh AI.

**Premis:** Di Lembah Azura, pohon-pohon berdaun biru menyimpan sihir tua. Varkhul, ksatria batu yang dulu menjaga lembah, kini menguasai kastil di atas bukit dan mengirim troll serta skeleton ke desa. Pemain adalah pengembara yang bersahabat dengan naga merah terakhir di lembah, membantu penduduk desa, lalu menantang Varkhul di kastilnya.

### 1.1 Arah visual: stylized 3D

Targetnya dunia 3D penuh yang terasa berdimensi (cahaya, bayangan, kedalaman), dengan bentuk sederhana dan warna yang tegas, **tanpa file aset**. Bukan tampilan flat/polos, dan bukan realistis.

| Aspek | Ketentuan |
|---|---|
| Palet | Matahari terbenam: langit jingga-merah muda, bukit hijau, pohon berdaun biru, naga merah, batu abu-abu hangat, dungeon ungu gelap dengan lava jingga |
| Material | `MeshStandardMaterial` (PBR) dengan roughness/metalness per jenis objek (batu kasar, air dan baju besi mengilap). Variasi warna lewat vertex color, bukan tekstur |
| Cahaya | Matahari (directional) + hemisphere light. **Cahaya lingkungan dibuat dari langit prosedural** (PMREMGenerator dari scene langit), tanpa file HDR. Tone mapping ACES Filmic |
| Kedalaman | Bayangan lembut, SSAO/GTAO ringan di mode Tinggi, kabut jarak supaya bukit jauh memudar, bloom untuk api, obor, lava, dan matahari |
| Bentuk | Tidak sekadar kotak: naga dari kurva (TubeGeometry/LatheGeometry, sayap berupa membran melengkung), boss dari bongkahan batu bersudut tak beraturan, pohon dengan mahkota daun bertingkat |
| HUD | Bar HP dan stamina kiri bawah, minimap bulat kanan bawah, gold kanan atas, kompas atas tengah, quest tracker kiri atas, health bar boss di atas tengah. Gaya panel gelap semi-transparan dengan sudut membulat |

Model glTF (karakter lebih detail dengan animasi rangka) bukan bagian dari v1; lihat bagian 14.

## 2. Tujuan

1. Prototipe yang bisa dimainkan dari awal sampai akhir: jelajah → quest → combat → boss → menang/game over.
2. Berjalan lancar (target 60 FPS, minimal 30 FPS) di laptop biasa dengan GPU terintegrasi.
3. Struktur kode modular supaya setiap fitur bisa ditambah lewat satu prompt tanpa merusak fitur lain.
4. Seluruhnya berjalan lokal: cukup `npm install` lalu `npm run dev`, tanpa akun, server, atau layanan online.

### Bukan tujuan (non-goals) untuk versi 1

- Multiplayer atau server online.
- Dunia sebesar game AAA. Fokusnya satu peta kecil yang padat dan rapi.
- Aset 3D profesional, voice acting, atau cerita panjang.
- Dukungan mobile/touch.
- Sistem save di cloud (cukup localStorage).
- **Upload, deploy, atau rilis ke mana pun** (Steam, itch.io, hosting web, app store). Tidak ada Electron, steamworks, atau build untuk distribusi.
- Analytics, tracking, atau pemanggilan API eksternal apa pun.

## 3. Tech stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Bahasa | JavaScript (ES modules) | TypeScript opsional, bisa diaktifkan nanti |
| Render 3D | **Three.js** (versi terbaru dari npm) | Pakai `three/addons` untuk post-processing dan helper, **kecuali** addon yang butuh file tekstur (mis. `Water`) |
| Build/dev server | **Vite** | `npm run dev` untuk hot reload. `npm run build` opsional, hanya untuk mengecek build tidak error |
| UI/HUD | HTML + CSS di atas canvas | Tanpa framework UI supaya ringan |
| Noise terrain | **simplex-noise** | Untuk bukit, variasi tanah, dan normal air |
| Fisika | Kustom sederhana (gravitasi, tinggi terrain, kolisi bola/kapsul) | Ganti ke **Rapier** (`@dimforge/rapier3d-compat`) hanya jika perlu |
| Audio | **Web Audio API** (bawaan browser) | Efek suara dan musik disintesis dari kode, tanpa file audio |
| Alat setel angka | **lil-gui** | Hanya mode dev, untuk menyetel nilai di `config.js` saat main |
| Save game | localStorage | Lihat skema di bagian 8.5 |
| Menjalankan | `npm run dev` → buka `http://localhost:5173` di Chrome | Hanya lokal |
| Versi kode | Git + GitHub (`Otik133040040/dragon`) | Setiap task selesai: stage, commit, push ke `main`. Repo hanya untuk menyimpan kode, bukan untuk deploy atau rilis |
| Editor | VS Code + Claude Code | Ekstensi tambahan: ESLint, Prettier |

### Perintah awal

Jalankan di folder proyek ini (folder yang berisi `PRD.md`):

```bash
npm create vite@latest . -- --template vanilla
npm install three simplex-noise
npm install -D lil-gui
git init
npm run dev
```

Kalau Vite bertanya karena folder tidak kosong, pilih untuk mengabaikan file yang ada (jangan hapus `PRD.md` dan `CLAUDE.md`).

## 4. Struktur folder

```
dragon/                     # root proyek (folder ini)
├── index.html              # canvas + elemen HUD
├── PRD.md                  # dokumen ini
├── CLAUDE.md               # aturan tetap untuk AI
├── .gitignore              # node_modules, dist
├── .npmrc                  # cache npm di D:/npm-cache (drive C hampir penuh)
├── .claude/skills/         # skill Three.js: shaders, performance, lighting, postprocessing
├── .taskmaster/            # tasks/tasks.json: task per fase (format Taskmaster)
├── src/
│   ├── main.js             # bootstrap, game loop
│   ├── config.js           # semua angka: kecepatan, damage, HP, ukuran dunia, kualitas grafis
│   ├── core/
│   │   ├── state.js        # state machine game (bagian 6)
│   │   ├── events.js       # event bus sederhana (bagian 6)
│   │   ├── input.js        # keyboard, mouse, pointer lock
│   │   ├── camera.js       # kamera orang ketiga + kamera naga, anti tembus terrain
│   │   ├── save.js         # simpan/muat ke localStorage, dengan versi
│   │   └── debug.js        # panel F3 + lil-gui (hanya mode dev)
│   ├── world/
│   │   ├── terrain.js      # bukit, fungsi getHeight(x, z)
│   │   ├── water.js        # danau dan sungai (shader kustom)
│   │   ├── props.js        # pohon, batu, jembatan, jamur
│   │   ├── village.js      # rumah dan NPC
│   │   ├── castle.js       # kastil + arena boss
│   │   ├── dungeon.js      # pintu masuk (Fase 1), interior dengan obor dan lava (Fase 5b)
│   │   └── sky.js          # langit, matahari, siklus siang-malam, bintang, bulan
│   ├── entities/
│   │   ├── hero.js         # model, gerak, lompat, roll, block
│   │   ├── dragon.js       # model, animasi sayap/ekor, terbang, napas api
│   │   ├── enemy.js        # troll dan skeleton (AI kejar dan serang)
│   │   └── boss.js         # Varkhul dengan 3 serangan
│   ├── systems/
│   │   ├── combat.js       # hitbox, damage, stamina, loot
│   │   ├── quests.js       # data quest, progres, hadiah
│   │   ├── particles.js    # api, percikan, debu
│   │   └── audio.js        # efek suara dan musik dengan Web Audio API
│   └── ui/
│       ├── hud.js          # health, stamina, gold, kompas
│       ├── minimap.js      # minimap bulat
│       ├── dialogue.js     # kotak dialog NPC
│       ├── questlog.js     # panel quest (J)
│       └── screens.js      # klik untuk main, menu utama, pause, game over, menang
└── package.json
```

Aturan: setiap file maksimal sekitar 300 baris. Kalau lebih, pecah lagi.

## 5. Peta dunia

- Ukuran dunia: **800 × 800 unit**, pusat di (0, 0). Batas dunia di ±400 pada sumbu X dan Z; pemain dan naga tidak bisa keluar batas.
- Skala: 1 unit = 1 meter. Tinggi hero sekitar 1,8 unit.
- Sumbu: −Z = utara, +Z = selatan, +X = timur.

| Lokasi | Posisi (x, z) | Keterangan |
|---|---|---|
| Spawn & sumur desa | (0, 150) | Titik awal dan titik respawn setelah mati |
| Desa | sekitar (0, 150), radius 50 | 6–8 rumah, 5 NPC, sumur di tengah |
| Danau | (−180, 60), radius 70 | Sumber sungai |
| Sungai | dari (−110, 60) ke timur sampai (400, 20) | Lebar sekitar 12 unit |
| Jembatan batu | (100, 45) | Penjaga jembatan (NPC) berdiri di sini |
| Hutan jamur | sekitar (−230, 180) | Tempat 5+ jamur yang bisa diambil |
| Hutan troll | sekitar (220, 120), di timur sungai | Zona spawn troll |
| Pintu dungeon | (−230, −180), di sisi tebing | Zona spawn skeleton di sekitarnya |
| Kastil di atas bukit | (180, −230) | Bukit tertinggi di peta; gerbang menghadap selatan |

```
           Utara (−Z)
 ┌──────────────────────────────────┐
 │                                  │
 │   [Pintu dungeon]      [KASTIL]  │
 │     skeleton            bukit    │
 │                                  │
 │                                  │
 │     ~~~~~~                       │
 │   ~~ DANAU ~~=====sungai====#====│  # = jembatan batu
 │     ~~~~~~                hutan  │
 │                           troll  │
 │  hutan          [DESA]           │
 │  jamur          * spawn          │
 │                                  │
 └──────────────────────────────────┘
           Selatan (+Z)
```

Semua posisi di atas disimpan sebagai konstanta di `config.js` (mis. `LOCATIONS.castle`), bukan ditulis langsung di banyak file.

## 6. Arsitektur dan state

### Game loop
- Satu loop `requestAnimationFrame` di `main.js`.
- Delta time (`dt`) dalam detik, **dibatasi maksimal 0,1 detik** supaya game tidak "melompat" setelah lag atau pindah tab.
- Setiap entitas dan sistem punya fungsi `update(dt)`. `main.js` hanya memanggil fungsi-fungsi itu sesuai state.

### State machine (`core/state.js`)

| State | Arti | Yang berjalan |
|---|---|---|
| `CLICK_TO_PLAY` | Layar awal sebelum pointer lock aktif | Hanya UI |
| `MENU` | Menu utama | Hanya UI (dunia boleh tampil sebagai latar) |
| `PLAYING` | Main di darat | Semua |
| `RIDING` | Menunggangi naga | Semua, kontrol naga |
| `DIALOG` | Bicara dengan NPC | Dunia jalan, input hero berhenti, kursor bebas |
| `PAUSED` | Menu pause | Tidak ada update dunia |
| `GAME_OVER` | Hero mati | Hanya UI |
| `VICTORY` | Boss kalah | Hanya UI |

Bila tab tidak aktif (`visibilitychange`) atau pointer lock lepas saat `PLAYING`/`RIDING`, game otomatis masuk `PAUSED`.

### Event bus (`core/events.js`)
Modul saling berkomunikasi lewat event, bukan saling import langsung. Contoh: `combat.js` tidak tahu apa pun tentang quest; ia hanya mengirim `enemyKilled`, lalu `quests.js` yang mendengarkan.

| Event | Data | Dikirim oleh |
|---|---|---|
| `enemyKilled` | `{ type: 'troll' \| 'skeleton' \| 'boss' }` | combat |
| `itemCollected` | `{ item: 'mushroom' }` | props |
| `areaEntered` | `{ area: 'dungeonDoor' \| 'castle' \| ... }` | world |
| `npcTalked` | `{ npcId }` | dialogue |
| `goldChanged` | `{ amount, total }` | combat, quests |
| `playerDied` | `{}` | hero |
| `questCompleted` | `{ questId }` | quests |

## 7. Kontrol

| Tombol | Di darat | Di atas naga |
|---|---|---|
| WASD | Bergerak | W mempercepat, S memperlambat |
| Mouse | Melihat sekeliling | Mengarahkan naga |
| Space | Lompat | Naik |
| Shift | Lari (pakai stamina) | Turun |
| Klik kiri | Ayun pedang | Napas api |
| Klik kanan | Block | — |
| Q | Roll / menghindar | — |
| E | Bicara dengan NPC | — |
| F | Naik ke naga (jika dekat) | Mendarat dan turun |
| R | Panggil naga (bersiul) | — |
| J | Buka/tutup quest log | Buka/tutup quest log |
| M | Perbesar minimap | Perbesar minimap |
| Esc | Pause | Pause |
| F3 | Debug panel (hanya mode dev) | Debug panel (hanya mode dev) |

Menu klik kanan browser (`contextmenu`) dimatikan di atas canvas.

## 8. Aturan gameplay

Semua angka di bawah adalah nilai awal di `config.js` dan boleh disetel lewat lil-gui.

### 8.1 Hero
- HP 100, stamina 100. Stamina pulih 20/detik setelah 1 detik tidak dipakai.
- Jalan 5 unit/detik, lari 9 unit/detik (stamina 15/detik).
- Roll: stamina 25, kebal selama 0,4 detik.
- Pedang: damage 20, jeda 0,6 detik antar serangan.
- Block: mengurangi damage 70% dari depan, stamina 10 per pukulan yang ditahan.

### 8.2 Naga
- Kecepatan terbang 15–40 unit/detik (W/S mengatur).
- Tidak bisa menembus terrain; tinggi terbang maksimal 150 unit di atas permukaan.
- **Memanggil (R):** naga terbang ke dekat pemain dan mendarat dalam sekitar 3 detik. Jeda 10 detik antar panggilan. Tidak bisa dipanggil di dalam dungeon atau kastil.
- **Mendarat (F):** tidak bisa di atas air. Muncul tulisan "Tidak bisa mendarat di sini" bila dicoba.
- **Napas api:** damage 30/detik ke musuh dalam kerucut di depan naga, jarak 15 unit. **Tidak melukai NPC desa.** Tidak bisa dipakai melawan boss (boss ada di dalam kastil).

### 8.3 Musuh
| Musuh | HP | Damage | Kecepatan | Jarak mulai mengejar | Gold | Respawn |
|---|---|---|---|---|---|---|
| Troll | 120 | 25 | 3 unit/detik | 20 unit | 15 | 60 detik |
| Skeleton | 40 | 10 | 6 unit/detik | 25 unit | 5 | 45 detik |

Musuh berhenti mengejar dan kembali ke zonanya bila pemain menjauh lebih dari 40 unit.

### 8.4 Boss: Varkhul, ksatria batu
- Ada di halaman dalam kastil (arena tertutup). Masuk lewat gerbang selatan; gerbang tertutup di belakang pemain sampai boss kalah atau pemain mati.
- HP 600. Health bar besar di atas layar saat pertarungan.
- Setiap serangan didahului **tanda merah di tanah** selama 1 detik:
  1. **Hantaman Tanah** — lingkaran radius 6 di sekitar boss, damage 30.
  2. **Sapuan Kapak** — kerucut 120° di depan boss, jarak 5, damage 25.
  3. **Lemparan Batu** — batu dilempar ke posisi pemain (lingkaran radius 3), damage 20.
- **Fase 2 (HP < 50%):** gerak lebih cepat 30%, tanda merah hanya 0,6 detik, lempar 3 batu sekaligus.

### 8.5 Mati dan save
- Saat HP hero 0: layar game over. Tombol respawn mengembalikan pemain ke sumur desa dengan HP penuh dan **kehilangan 10% gold**.
- Pertarungan boss di-reset bila pemain mati (HP boss kembali penuh).
- Game tersimpan otomatis setiap quest selesai, setiap 30 detik, dan saat pause.
- Skema save di localStorage (kunci `dragonRealm.save`):

```json
{
  "version": 1,
  "player": { "x": 0, "y": 0, "z": 150, "hp": 100, "gold": 0 },
  "quests": { "mushrooms": { "status": "active", "progress": 3 } },
  "bossDefeated": false,
  "settings": { "quality": "high", "mouseSensitivity": 1, "volume": 0.8 }
}
```

- Bila `version` tidak cocok atau data rusak, save diabaikan dan game mulai baru (tanpa error di Console).

### 8.6 Kamera
- Kamera tidak boleh masuk ke bawah terrain atau menembus dinding rumah/kastil. Bila terhalang, kamera mendekat ke pemain.
- Transisi kamera saat naik/turun naga: 0,5 detik, halus (easing).

## 9. Fitur dan kriteria selesai (per fase)

Setiap fase dianggap selesai jika semua kriteria terpenuhi, tidak ada error di Console, dan fitur fase sebelumnya masih berjalan.

### Fase 0 — Setup proyek
- Proyek Vite jalan di folder ini, Three.js terpasang, struktur folder seperti bagian 4 (modul boleh masih kosong).
- `git init` sudah dijalankan, `.gitignore` berisi `node_modules` dan `dist`.
- Scene dasar dengan kamera, cahaya, dan bidang tanah tampil di browser.
- `config.js` berisi semua konstanta dari bagian 5 dan 8.
- `state.js` dan `events.js` sudah ada dan dipakai oleh `main.js`.
- Debug panel F3 (hanya mode dev): FPS, posisi pemain, state game. lil-gui untuk menyetel nilai `config.js`.
- Layar "Klik untuk main" yang mengaktifkan pointer lock.

### Fase 1 — Dunia
- Terrain bukit hijau dari noise, dengan fungsi `getHeight(x, z)` yang dipakai semua entitas. Tata letak sesuai bagian 5.
- Danau dan sungai dengan shader air kustom (gelombang dan pantulan cahaya dari noise, tanpa file tekstur). Jembatan batu di atas sungai.
- Pohon berdaun biru (pakai InstancedMesh), batu-batu.
- Jamur yang bisa diambil dengan E di hutan jamur (mengirim event `itemCollected`).
- Kastil di atas bukit (eksterior dan gerbang), desa kecil berisi 6–8 rumah.
- Pintu masuk dungeon di sisi tebing (eksterior saja; mendekat mengirim event `areaEntered`).
- Hero orang ketiga: WASD, mouse look dengan pointer lock, lompat, berjalan mengikuti tinggi terrain, tidak bisa menembus rumah dan kastil.
- Kamera tidak menembus terrain atau dinding (bagian 8.6).
- Pencahayaan golden hour dengan bayangan lembut. Area bayangan mengikuti pemain (bukan seluruh peta).
- Tampilan sesuai bagian 1.1 sejak awal: material PBR, cahaya lingkungan dari langit prosedural, tone mapping ACES, kabut jarak.

### Fase 2 — Naga
- Naga merah dari geometri kurva (bukan kotak, lihat bagian 1.1), sayap membran melengkung yang mengepak, ekor panjang **minimal 10 segmen** yang mengikuti gerak dengan jeda (bergerak luwes).
- Muncul tulisan "Tekan F untuk naik" saat jarak ke naga kurang dari 5 unit.
- Kontrol terbang sesuai tabel kontrol, aturan terbang dan mendarat sesuai bagian 8.2, naga tidak bisa menembus terrain.
- Panggil naga dengan R.
- Napas api berupa partikel bercahaya. Area api memanggil `combat.applyDamage()` ke target di dalamnya; untuk pengujian, pasang satu boneka latihan di dekat desa. Efek ke musuh sungguhan diuji di Fase 3.
- Kamera mengikuti dari belakang naga dengan transisi 0,5 detik saat naik dan turun.

### Fase 3 — Combat dan boss
- Pedang (klik kiri) dengan hitbox dan jeda antar serangan, block (klik kanan) mengurangi damage, roll (Q) memakai stamina dan memberi waktu kebal singkat. Angka sesuai bagian 8.1.
- HUD dasar: bar health dan stamina (kiri bawah).
- Troll dan skeleton di zonanya (bagian 5) yang mengejar saat pemain mendekat, dengan health bar di atas kepala. Angka sesuai bagian 8.3.
- Napas api naga melukai troll dan skeleton.
- Musuh menjatuhkan gold saat mati, lalu respawn setelah beberapa waktu. Kematian musuh mengirim event `enemyKilled`.
- Boss Varkhul di arena kastil sesuai bagian 8.4, berupa ksatria dari bongkahan batu bersudut dengan kapak besar.
- Layar game over dengan tombol respawn (bagian 8.5), layar menang setelah boss kalah.

### Fase 4 — Quest dan HUD
- 5 NPC di desa dengan nama melayang di atas kepala, dialog lewat tombol E.
- Quest disimpan sebagai array biasa di `quests.js` dan bergerak maju **hanya lewat event** (bagian 6):
  1. Kumpulkan 5 jamur (`itemCollected`).
  2. Kalahkan 3 troll (`enemyKilled`).
  3. Antar surat ke penjaga jembatan (`npcTalked`).
  4. Temukan pintu dungeon (`areaEntered`).
  5. Kalahkan Varkhul di kastil (`enemyKilled` dengan type `boss`).
- Quest log (J) menampilkan quest aktif, progres, dan yang sudah selesai.
- Hadiah gold saat quest selesai, dengan notifikasi di layar.
- HUD lengkap: kompas (atas), minimap bulat (kanan bawah), jumlah gold (kanan atas), quest tracker (kiri atas) yang menampilkan quest aktif dan progresnya.
- Progres tersimpan ke localStorage dan dimuat ulang saat halaman dibuka (bagian 8.5).

### Fase 5a — Visual dunia
- Cahaya matahari terbenam dengan bayangan panjang, kabut tipis di lembah.
- Rumput yang bergoyang tertiup angin (shader + instancing).
- Cahaya menembus pepohonan (efek bloom ringan atau god rays).
- SSAO/GTAO ringan supaya sudut, celah, dan kaki objek tampak menyatu dengan tanah.
- Siklus siang-malam dengan bintang dan bulan purnama. Satu hari penuh = 10 menit (bisa disetel).

### Fase 5b — Dungeon, kualitas, dan performa
- Interior dungeon: masuk lewat pintu dari Fase 1, gelap, dengan obor berkedip dan retakan lava bercahaya. Berisi beberapa skeleton dan satu peti berisi gold.
- Toggle kualitas Rendah/Tinggi di menu pause: bayangan, jumlah rumput, jarak pandang, post-processing (SSAO dan bloom mati di mode Rendah).
- Target 60 FPS di mode Tinggi pada GPU menengah, minimal 30 FPS di mode Rendah pada GPU terintegrasi. Cek dengan debug panel F3.

### Fase 6 — Polish
- Menu utama, menu pause, pengaturan sensitivitas mouse dan volume.
- Suara langkah, pedang, api, dan musik latar, semuanya disintesis dengan Web Audio API di `audio.js` (tanpa file audio). Audio baru mulai setelah klik pertama (aturan autoplay browser).
- Tutorial singkat di awal game.

### Fase 7 — Uji coba lokal
- Main dari awal sampai tamat di laptop sendiri, catat bug dan bagian yang terasa kaku.
- Setel angka di `config.js` (kecepatan, damage, stamina) lewat lil-gui sampai terasa enak, lalu salin nilainya ke `config.js`.
- Cek FPS di mode Rendah dan Tinggi.
- Daftar ide orisinal untuk dikembangkan berikutnya.

## 10. Kebutuhan non-fungsional

- **Performa**: gunakan InstancedMesh untuk objek berulang, gabungkan geometri statis, batasi jumlah lampu dinamis (maksimal sekitar 4), batasi partikel.
- **Kode**: ES modules, nama variabel jelas, semua angka penyeimbang (damage, kecepatan, HP, posisi lokasi) disimpan di `config.js`. Modul berkomunikasi lewat event bus.
- **Stabilitas**: tidak ada error di Console. Bila tab tidak aktif, game otomatis pause.
- **Kompatibilitas**: Chrome dan Edge terbaru; Firefox sebaiknya jalan.

## 11. Prompt per fase (untuk Claude di VS Code)

Aturan tetap untuk AI ada di `CLAUDE.md` dan dibaca otomatis oleh Claude Code, jadi prompt di bawah cukup pendek. Pakai berurutan. Setelah setiap fase jalan, commit ke Git lokal.

**Fase 0**
> Read PRD.md. Set up the project in this folder exactly as described in sections 3 and 4: Vite vanilla, three, simplex-noise and lil-gui installed, git initialized with .gitignore, the folder structure with empty modules. Implement config.js (sections 5 and 8), state.js and events.js (section 6), the click-to-play screen, a basic scene (camera, light, ground plane), and the dev-only F3 debug panel with lil-gui. Do not implement later phases yet.

**Fase 1**
> Read PRD.md and implement Phase 1 (World) only. Follow the map layout in section 5. Build everything from code with no external assets, including the water shader. Expose getHeight(x, z) from terrain.js and use it for the hero and the camera. Meet every acceptance criterion in Phase 1.

**Fase 2**
> Read PRD.md and implement Phase 2 (Dragon) only. Follow the control table in section 7 and the dragon rules in section 8.2. Keep all existing features working.

**Fase 3**
> Read PRD.md and implement Phase 3 (Combat and boss) only. Use the numbers in sections 8.1, 8.3 and 8.4 from config.js. Emit events as listed in section 6. Keep all existing features working.

**Fase 4**
> Read PRD.md and implement Phase 4 (Quests and HUD) only. Put quest data in quests.js as a plain array so I can add more quests later. Quests must progress only through the event bus. Use the save schema in section 8.5. Keep all existing features working.

**Fase 5a**
> Read PRD.md and implement Phase 5a (World visuals) only. Keep all existing features working and check that FPS does not drop below the targets.

**Fase 5b**
> Read PRD.md and implement Phase 5b (Dungeon, quality, performance) only. Add the Low/High quality toggle and check the FPS targets with the F3 panel. Keep all existing features working.

**Fase 6**
> Read PRD.md and implement Phase 6 (Polish) only. Synthesize all sounds with the Web Audio API, no audio files. Keep all existing features working.

**Fase 7**
> Read PRD.md. Do not add any deployment, packaging, upload, or external service. Review the whole codebase for bugs, console errors, and performance problems, list them, then fix them one by one. Extend the F3 debug panel with the current quest state.

**Prompt perbaikan (pakai kapan saja)**
> This error appears in the browser console: [tempel error]. Find the cause and fix it without changing unrelated code.

## 12. Milestone

| Milestone | Fase | Hasil |
|---|---|---|
| M1 — Bisa jalan-jalan | 0–1 | Dunia bisa dijelajahi |
| M2 — Bisa terbang | 2 | Naga bisa ditunggangi dan dipanggil |
| M3 — Bisa bertarung | 3 | Combat, musuh, boss, menang/kalah |
| M4 — Bisa dimainkan tamat | 4 | Quest dan HUD lengkap, ada tujuan dari awal sampai akhir |
| M5 — Layak dipamerkan | 5a–6 | Visual, dungeon, suara, menu |
| M6 — Stabil di lokal | 7 | Bisa dimainkan tamat tanpa bug besar di laptop |

## 13. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| AI mengubah kode yang sudah jalan | Satu fase per prompt, aturan di `CLAUDE.md`, commit Git tiap fase |
| AI menebak detail yang tidak tertulis | Peta, angka, dan aturan gameplay tertulis di bagian 5 dan 8 |
| Modul saling terikat dan sulit diubah | Komunikasi lewat event bus (bagian 6) |
| FPS turun saat dunia makin ramai | Instancing, toggle kualitas, cek FPS setiap fase lewat panel F3 |
| Kontrol terasa kaku | Semua angka di `config.js`, disetel langsung lewat lil-gui |
| File terlalu panjang dan sulit diedit AI | Batas sekitar 300 baris per file, pecah modul |
| Save lama merusak game setelah update | Field `version` di save; save yang tidak cocok diabaikan |
| Game terasa generik | Setelah M4, tambahkan ide orisinal sendiri (cerita, mekanik unik) sebelum polish |

## 14. Ide pengembangan setelah versi 1

- Lebih banyak quest dan jenis musuh.
- Upgrade naga (kecepatan, api lebih kuat) memakai gold.
- Inventori dan toko di desa.
- Model glTF dari Blender atau aset gratis untuk menggantikan bentuk primitif.
