# Retro Car Town Garage — Playable 2D Drag Race & Anti-Exploit Backend Simulator



Proyek ini aku bangun untuk mensimulasikan **mekanisme backend anti-exploit** di balik game browser klasik bergaya *Car Town*—lengkap dengan mini-game **2D Drag Race** yang bisa langsung dimainkan (**Mustang Retro vs Mitsubishi Xpander**).



Awalnya, proyek ini aku buat sebagai eksperimen belajar sekaligus demonstrasi nyata bagaimana sebuah server game mencegah *race condition* (misalnya pemain yang melakukan *spam-click* atau mengirim banyak request secara bersamaan untuk menggandakan Fuel/Cash), dengan arsitektur *serverless* tanpa perlu menyewa VPS berbayar.



---



## Apa Itu Golang (Go)?



Kalau kamu baru pertama kali mendengar **Golang** (atau biasa disebut **Go**), singkatnya: **Go adalah bahasa pemrograman *backend* buatan Google yang dirancang supaya cepat, ringan, dan aman untuk menangani banyak permintaan secara bersamaan (*concurrency*).**



Alasan aku memilih Go di proyek ini:

1. **Performa Tinggi & Ringan:** Go dikompilasi langsung menjadi kode mesin (*compiled language*), sehingga eksekusi logikanya sangat cepat dan hemat memori—cocok untuk *serverless function* seperti di Vercel.

2. **Andal Menangani *Spam* / Request Bersamaan:** Di dunia game dan aplikasi transaksi, banyak user bisa menekan tombol yang sama di milidetik yang sama. Go memiliki dukungan bawaan untuk alur kerja paralel dan transaksi database yang rapi.

3. **Sintaks Bersih & Mudah Dibaca:** Tidak seribet C++, tetapi jauh lebih cepat dan terstruktur dibanding beberapa bahasa *scripting*. Cocok untuk siapa pun yang baru mulai belajar *backend engineering*.

4. **Satu File Satu Tanggung Jawab:** Di proyek ini, setiap *endpoint* API (`status`, `claim`, `reward`, `race`, `race-finish`) aku pisahkan menjadi file `.go` kecil yang langsung berperan sebagai *serverless handler*.



---



## Fitur Utama



- **Cumulative Fuel Regeneration:** Sistem pengisian bahan bakar otomatis di sisi server (`+10 Fuel` setiap `30 detik`, maksimal `100 Fuel`). Perhitungan waktu dilakukan berdasarkan *timestamp* di database, bukan di browser pemain.

- **Mini-Game 2D Drag Race Playable:**

  - Klik **Race (-20 Fuel)** untuk masuk ke arena balap 2D tampak samping.

  - Dilengkapi *countdown* `3, 2, 1... GO!` dan efek suara retro berbasis Web Audio API (tanpa file audio eksternal).

  - Pemain mengemudikan **Mustang merah retro** dan harus melakukan *spam* tombol **`ArrowRight` (`→`)** di keyboard (atau tap tombol **GAS** di HP) untuk mengalahkan AI **Mitsubishi Xpander** yang melaju konstan.

  - Tombol yang ditahan (*key hold*) otomatis diabaikan lewat pengecekan `!e.repeat` agar pemain wajib *spam* secara adil.

- **Anti-Exploit & Transaksi Database:**

  - Saat balapan dimulai (`POST /api/race`), server langsung memotong **-20 Fuel** di dalam transaksi database. Hadiah **+$100 Cash** tidak diberikan di awal, melainkan hanya jika balapan selesai dengan kemenangan (`POST /api/race-finish`).

  - Dilengkapi tombol **Simulate Spam Click (5x Burst Test)** yang menembakkan 5 request `POST /api/claim` secara bersamaan menggunakan `Promise.all()` untuk membuktikan bahwa server hanya mengizinkan 1 klaim valid (`200 OK`) dan memblokir 4 sisanya dengan status `409 Conflict`.

- **Live Server Inspector:** Panel terminal bergaya macOS/glassmorphism di sebelah kanan layar untuk memantau *request*, *HTTP status code*, pesan server, dan durasi eksekusi (`ms`) secara *real-time*.

- **Mini Reward Box:** Peti harta karun interaktif yang muncul setiap `60 detik` di sebelah mobil untuk mengklaim `+50 Coins`.



---



## Arsitektur & Tech Stack



- **Frontend:** React + Vite + Tailwind CSS + Lucide Icons

- **Backend:** Golang (`go 1.21`) sebagai Vercel Serverless Functions

- **Database:** Supabase PostgreSQL (menggunakan driver `github.com/lib/pq`)

- **Asset Hosting:** Cloudinary (gambar garasi, lintasan drag strip, sprite Mustang, Xpander, koin, dan jerigen bensin)

- **Deployment:** GitHub + Vercel



### Struktur Folder Proyek

```text

├── api/

│   ├── claim.go         # POST /api/claim        -> Klaim Fuel kumulatif dengan row-level locking

│   ├── dev-reset.go     # POST /api/dev-reset    -> Reset state garasi untuk keperluan testing

│   ├── race.go          # POST /api/race         -> Memulai drag race & memotong -20 Fuel

│   ├── race-finish.go   # POST /api/race-finish  -> Memproses menang/kalah & hadiah +$100 Cash

│   ├── reward.go        # POST /api/reward       -> Klaim Mini Reward Box (+50 Coins)

│   └── status.go        # GET  /api/status       -> Mengambil state garasi terbaru

├── shared/

│   └── db.go            # Koneksi database, pool limit, helper CORS & JSON

├── src/

│   ├── App.jsx          # Seluruh UI garasi, Live Inspector, & mini-game 2D Drag Race

│   ├── index.css        # Styling & animasi retro

│   └── main.jsx         # Entry point React

├── go.mod               # Konfigurasi module Go (module cartown-backend)

└── vercel.json          # Routing API Go & frontend Vite

```



---



## Bedah Konsep Golang di Proyek Ini



Bagian ini aku rangkum sebagai catatan belajar cara kerja *backend* Go di proyek nyata:



### 1. Package & Module (`go.mod`)

Di Go, setiap proyek punya identitas *module* di file `go.mod`. Di proyek ini, nama module-nya adalah:

```go

module cartown-backend

```

Artinya, ketika file di dalam folder `api/` ingin memanggil kode dari folder `shared/`, path import-nya wajib mengikuti nama module tersebut:

```go

import "cartown-backend/shared"

```

Jika path import tidak sesuai dengan isi `go.mod`, proses build akan gagal dengan error `package ... is not in std`.



### 2. SQL Transaction & Row-Level Locking (`FOR UPDATE`)

Ini adalah inti dari sistem **anti-exploit**. Saat 5 request `POST /api/claim` datang bersamaan dalam milidetik yang sama:

```go

tx, err := db.Begin()

defer tx.Rollback()



var fuel, cash int

err = tx.QueryRow(`

    SELECT fuel, cash

    FROM garage_state

    WHERE user_id = 'player_1'

    FOR UPDATE

`).Scan(&fuel, &cash)

```

Perintah **`FOR UPDATE`** akan mengunci baris data `player_1` di PostgreSQL selama transaksi berlangsung. Request ke-2 sampai ke-5 harus mengantre sampai request ke-1 selesai (`tx.Commit()`). Begitu antrean dibuka, sisa request akan melihat bahwa jatah Fuel sudah diklaim, sehingga server langsung mengembalikan **`409 Conflict`**.



Sementara **`defer tx.Rollback()`** adalah fitur khas Go: kalau terjadi error di tengah jalan sebelum `tx.Commit()` dipanggil, Go otomatis membatalkan seluruh perubahan agar data di database tidak rusak.



### 3. Connection Pooling di Serverless (`shared/db.go`)

Karena berjalan di **Vercel Serverless + Supabase**, setiap *endpoint* Go bisa membuat koneksi database sendiri. Tanpa pembatasan, koneksi di Supabase cepat penuh dan memicu error `500 | Database not connected`.



Solusi yang aku terapkan di `shared/db.go`:

```go

db.SetMaxOpenConns(1)

db.SetMaxIdleConns(0)

db.SetConnMaxLifetime(30 * time.Second)

```

Maksimal koneksi aktif dibatasi 1 per container serverless, ditambah `sync.Mutex` agar inisialisasi koneksi aman saat beberapa goroutine memanggil `GetDB()` secara bersamaan, serta `dbInstance.Ping()` untuk mengecek kesehatan koneksi secara otomatis sebelum query dijalankan (*auto-reconnect* jika koneksi terputus).



### 4. Standard Library `net/http` & JSON Response

Go memiliki web server bawaan yang sangat ringan tanpa framework tambahan:

- Memvalidasi HTTP method (`if r.Method != http.MethodPost`).

- Membaca request body JSON ke struct menggunakan `json.NewDecoder(r.Body).Decode(&req)`.

- Mengirim response JSON yang konsisten lewat helper `shared.WriteJSON(w, status, data)`.



---



## Catatan Tantangan & Solusi Selama Pembuatan



Beberapa pelajaran penting yang aku temui selama pengembangan proyek ini:

1. **Error `package ... is not in std` saat Deploy di Vercel:** Terjadi karena path import tidak cocok dengan nama di `go.mod` (`cartown-backend`). Setelah import diseragamkan menjadi `"cartown-backend/shared"`, build Go kembali hijau.

2. **Error `500 | Database not connected` pada endpoint tertentu:** Disebabkan batas koneksi Supabase Session Pooler yang padat saat banyak fungsi serverless aktif bersamaan. Diatasi dengan `SetMaxOpenConns(1)` dan *auto-reconnect* di `shared/db.go`.

   - *Tips tambahan:* Pada `DATABASE_URL` di Vercel, port dapat diganti dari `:5432/` ke `:6543/` (Transaction Pooler) dengan tambahan `?default_query_exec_mode=simple_protocol`.

3. **Menjaga Helper & Konstanta Bersama:** Memastikan seluruh konstanta game (`MaxFuel`, `FuelIntervalSeconds`, `FuelPerInterval`, `RewardCooldownSeconds`, `RewardCoinsAmount`) serta helper `SetCORS` dan `WriteJSON` tetap terpusat di `shared/db.go` agar konsisten di semua handler.



---



## Cara Menjalankan di Lokal & Deploy



1. Pastikan sudah menginstal **Node.js**, **Go 1.21+**, dan **Vercel CLI**.

2. Clone repository ini, lalu install dependensi frontend:

   ```bash

   npm install

   ```

3. Siapkan tabel `garage_state` dan `claim_audit_logs` di Supabase PostgreSQL.

4. Set environment variable **`DATABASE_URL`** (isi dengan connection string PostgreSQL dari Supabase) di lokal maupun di dashboard **Vercel → Settings → Environment Variables**.

5. Jalankan lewat Vercel Dev agar fungsi Go di folder `api/` ikut berjalan:

   ```bash

   vercel dev

   ```

6. Untuk memperbarui deployment setelah melakukan perubahan (misalnya mengubah kecepatan AI Xpander di `src/App.jsx`):

   ```bash

   git add src/App.jsx

   git commit -m "Update AI Xpander speed"

   git push

   ```



---



## Ide Pengembangan Selanjutnya



- Menambahkan leaderboard waktu balapan tercepat di PostgreSQL.

- Memvalidasi durasi minimum balapan di backend (`api/race-finish.go`) agar pemain tidak bisa langsung menembak API dengan `won: true` tanpa benar-benar balapan.

- Menambahkan pilihan mobil lawan lain selain Mitsubishi Xpander.
