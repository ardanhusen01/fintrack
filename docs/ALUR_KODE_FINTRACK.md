# Peta Alur Kode FinTrack

> Dokumentasi *Code Walkthrough*, *Code Tracing*, *Data Flow*, dan *Control Flow* untuk proyek **FinTrack** (React 19 + Vite + Tailwind CSS v4 + HeroUI v3 + Three.js + Supabase + PWA).  
> Seluruh tautan memakai path relatif dari folder `docs/` lengkap dengan nomor baris terverifikasi. **Tidak ada secret / `.env` yang dibaca maupun dicetak.**

---

## 1. Peta Folder & Arsitektur Besar

### Pohon Folder Ringkas

```text
FinTrack/
├── index.html                           # Dokumen akar HTML, meta viewport/PWA, favicon & font Plus Jakarta Sans
├── package.json                         # Daftar dependensi (React 19, HeroUI v3, Three.js, Recharts, jsPDF, XLSX, Supabase, VitePWA)
├── vite.config.js                       # Konfigurasi Vite + VitePWA (manifest, icon precache, Workbox caching)
├── vercel.json                          # Aturan SPA rewrite & header no-cache untuk sw.js dan manifest.webmanifest
├── docs/
│   ├── fintrack-desk-glb.md             # Spesifikasi koordinat, bone, animasi, & material aset 3D Blender
│   └── ALUR_KODE_FINTRACK.md            # Peta alur kode ini
├── public/                              # Aset statis publik (ikon resmi, foto kreator, model 3D .glb)
│   ├── fintrack-logo.png                # Logo sumber tunggal resmi (81 KB)
│   ├── favicon-32x32.png                # Favicon tab browser (1.2 KB)
│   ├── apple-touch-icon.png             # Ikon layar utama iOS (5.5 KB)
│   ├── pwa-192x192.png                  # Ikon PWA 192×192 (5.8 KB)
│   ├── pwa-512x512.png                  # Ikon PWA 512×512 (18.4 KB)
│   ├── pwa-maskable-512x512.png         # Ikon PWA maskable 512×512 (14.4 KB)
│   ├── images/creator-photo.jpg         # Foto profil kreator pada Landing Page (55 KB)
│   └── models/fintrack-desk.glb         # Model 3D low-poly meja kerja + karakter (267 KB, 30 fps)
├── supabase/
│   ├── schema.sql                       # Arsip skema 10 tabel public, RLS, index, storage policy, RPC 5.1–5.9
│   └── migrations/
│       ├── 20261225_soft_delete_trash.sql              # Kolom deleted_at 6 tabel, index & RPC Sampah 30 hari
│       ├── 20261226_update_pocket_opening_balance.sql  # Trigger sync Target (deleted_at) & RPC edit saldo awal
│       ├── 20261226_delete_account_and_storage_limits.sql # Limit bucket avatars 2 MB & RPC delete_my_account()
│       └── 20261227_cleanup_user_before_delete.sql     # Trigger BEFORE DELETE pada auth.users (anak → induk)
└── src/
    ├── main.jsx                         # Entry point React: mount <App /> ke #root & impor index.css
    ├── App.jsx                          # Pembungkus provider global: Auth, Theme, Feedback + AppRouter + PwaStatusBanner
    ├── index.css                        # Token warna Light/Dark, utilitas FinTrack, CSS tanggal iOS, modal safe-area, tour & hero viewport
    ├── lib/supabaseClient.js            # Instance tunggal Supabase Client (persistSession, autoRefreshToken, detectSessionInUrl)
    ├── router/AppRouter.jsx             # Peta seluruh rute (Guest, Recovery, Protected, Onboarding, Main App, Lazy Landing)
    ├── context/                         # State global lintas halaman (Auth, Theme, Feedback toast, Interactive Tour)
    ├── layouts/                         # Kerangka halaman: AppLayout (dock), AuthLayout (split navy), OnboardingLayout (2 baris mobile)
    ├── components/
    │   ├── common/BrandLogo.jsx         # Komponen logo resmi tunggal (wadah gelap #0B1220 + wordmark FinTrack)
    │   ├── ui/                          # Komponen reusable: BrandLogo (re-export), FinSelect, DeleteConfirmModal, ConfirmModal, LegalModal, PageLoader
    │   ├── guards/RouteGuards.jsx       # Penjaga rute: GuestRoute, ProtectedRoute, OnboardingGuard
    │   ├── goals/GoalCelebrationModal.jsx # Modal selebrasi confetti saat Target 100% tercapai
    │   ├── pockets/PocketGoalWarningModal.jsx # Modal peringatan hapus/nonaktifkan kantong bertarget aktif
    │   ├── pwa/                         # usePwaInstall.js, PwaInstallCard.jsx, PwaStatusBanner.jsx
    │   ├── settings/DeleteAccountModal.jsx # Modal hapus akun permanen 3 lapis verifikasi
    │   ├── tour/InteractiveTourOverlay.jsx # Overlay SVG <mask>, pulse ring, panah animasi, pill praktik & pemilih topik
    │   └── transactions/                # TransactionFormModal.jsx (input desimal/split/auto-fill) & ExportTransactionsModal.jsx
    ├── constants/                       # legalContent.js, pocketOptions.js (ikon/warna/parser ribuan+desimal), tourSteps.js (13 langkah v2)
    ├── data/creatorProfile.js           # Data statis kreator & tautan distribusi untuk Landing Page
    ├── features/landing/                # Landing Page 3D scrollytelling (LandingPage, LandingCanvas, HeroDeskModel, LandingHeader, LaptopStageFrame, CreatorSection, WebGLFallback, demos/)
    ├── pages/                           # Halaman fitur: auth/, onboarding/, dashboard/, pockets/, transactions/, goals/, notes/, settings/, trash/
    ├── services/                        # Layer akses database Supabase & ekspor file (dashboard, pocket, transaction, goal, note, settings, trash)
    └── utils/                           # authErrors.js, formatters.js (desimal/sen/tanggal), imageCompressor.js (<canvas>), platform.js
```

Tautan file akar & modul kunci: [index.html:1](../index.html#L1), [package.json:1](../package.json#L1), [vite.config.js:1](../vite.config.js#L1), [vercel.json:1](../vercel.json#L1), [src/main.jsx:1](../src/main.jsx#L1), [src/App.jsx:1](../src/App.jsx#L1), [src/index.css:1](../src/index.css#L1), [src/lib/supabaseClient.js:1](../src/lib/supabaseClient.js#L1), [src/router/AppRouter.jsx:1](../src/router/AppRouter.jsx#L1), [supabase/schema.sql:1](../supabase/schema.sql#L1), [docs/fintrack-desk-glb.md](fintrack-desk-glb.md).

### Diagram Bootstrap Aplikasi

```mermaid
flowchart TD
  HTML["index.html (#root + font + meta PWA)"] --> MAIN["src/main.jsx (createRoot + index.css)"]
  MAIN --> APP["src/App.jsx"]
  APP --> AUTH["AuthProvider (session, profile, hasPocket)"]
  AUTH --> THEME["ThemeProvider (light/dark -> DOM & profiles)"]
  THEME --> FEED["FeedbackProvider (antrean toast & Undo)"]
  FEED --> ROUTER["AppRouter (BrowserRouter)"]
  FEED --> PWAB["PwaStatusBanner (offline & update SW)"]
  ROUTER --> LAND["/ : LandingPage (lazy)"]
  ROUTER --> GUEST["GuestRoute -> /login, /register, /forgot-password"]
  ROUTER --> REC["/reset-password"]
  ROUTER --> PROT["ProtectedRoute"]
  PROT --> ONB["/onboarding/pocket & /onboarding/allocation/:pocketId"]
  PROT --> OGUARD["OnboardingGuard (hasPocket wajib true)"]
  OGUARD --> LAYOUT["AppLayout + TourProvider + InteractiveTourOverlay"]
  LAYOUT --> PAGES["Pages (Dashboard, Transactions, Pockets, Notes, Goals, Settings, Trash)"]
  PAGES --> SVC["src/services/* & src/utils/*"]
  SVC --> SUPA["Supabase (Auth / Postgres RPC & RLS / Storage avatars)"]
```

### Pola Komunikasi Antar-Layer

- **Entry & Provider Global:** [src/App.jsx:16](../src/App.jsx#L16) menumpuk `AuthProvider` → `ThemeProvider` → `FeedbackProvider`. `TourProvider` hanya dipasang di dalam [src/layouts/AppLayout.jsx:90](../src/layouts/AppLayout.jsx#L90) agar panduan interaktif tidak aktif di Landing Page atau halaman login.
- **Guard Rute:** [src/components/guards/RouteGuards.jsx:11](../src/components/guards/RouteGuards.jsx#L11) (`GuestRoute`), [src/components/guards/RouteGuards.jsx:31](../src/components/guards/RouteGuards.jsx#L31) (`ProtectedRoute`), dan [src/components/guards/RouteGuards.jsx:55](../src/components/guards/RouteGuards.jsx#L55) (`OnboardingGuard`) membaca state `user`, `hasPocket`, `loading` dari `useAuth()` ([src/context/AuthContext.jsx:245](../src/context/AuthContext.jsx#L245)).
- **UI → Service → Supabase:** Halaman/modal menyimpan state formulir & loading lokal, lalu memanggil fungsi di `src/services/*`. Operasi finansial atomik (yang mengubah lebih dari 1 saldo/tabel) selalu melewati **RPC PostgreSQL** (`create_transaction`, `update_transaction`, `soft_delete_transaction`, `restore_transaction`, `save_pocket_allocations`, `update_pocket_opening_balance`, `create_goal`, `add_goal_contribution`, `complete_goal`, `delete_my_account`), bukan update saldo langsung dari browser.
- **Exception terarah:** Beberapa form Auth/Onboarding memanggil `supabase.auth.*` atau `supabase.from('pockets'/'allocations')` / `supabase.rpc(...)` langsung dari komponen halaman ([RegisterPage.jsx:133](../src/pages/auth/RegisterPage.jsx#L133), [InitialPocketPage.jsx:247](../src/pages/onboarding/InitialPocketPage.jsx#L247), [InitialAllocationPage.jsx:334](../src/pages/onboarding/InitialAllocationPage.jsx#L334)).
- **Umpan Balik Global:** `useFeedback()` ([src/context/FeedbackContext.jsx:394](../src/context/FeedbackContext.jsx#L394)) dipakai lintas halaman untuk toast sukses/error (maks 3 toast, auto-dismiss `3600ms`, mendukung tombol **Urungkan/Undo** dan sensor nominal bila mode privasi `fintrack-hide-balance` aktif).

---

## 2. *Code Tracing* & *Data Flow* Lengkap per Alur Fitur

### 2.1 Landing Page, Animasi 3D (Three.js/WebGL), Scroll, & Responsivitas Tablet

1. **Pemuatan Route Lazy:** [src/router/AppRouter.jsx:55](../src/router/AppRouter.jsx#L55) memuat `LandingPage` secara lazy (`React.lazy`). Jika `isNativeApp()` bernilai `true` ([src/utils/platform.js:8](../src/utils/platform.js#L8)), `/` otomatis diarahkan ke `/dashboard` ([src/router/AppRouter.jsx:117](../src/router/AppRouter.jsx#L117)).
2. **Pembentukan Scene 3D & GLB:**
   - [src/features/landing/components/LandingCanvas.jsx:153](../src/features/landing/components/LandingCanvas.jsx#L153) mengecek dukungan WebGL via `detectWebGLSupport()` ([LandingCanvas.jsx:40](../src/features/landing/components/LandingCanvas.jsx#L40)), membungkus `<Canvas>` dengan `SceneErrorBoundary` ([LandingCanvas.jsx:20](../src/features/landing/components/LandingCanvas.jsx#L20)), dan memakai fallback 2D [WebGLFallback.jsx:5](../src/features/landing/components/WebGLFallback.jsx#L5) bila WebGL gagal atau `webglcontextlost`.
   - Pencahayaan dibatasi 2 lampu utama: `hemisphereLight` + `directionalLight` dengan shadow map `512×512` (HP) / `1024×1024` (desktop) ([LandingCanvas.jsx:177](../src/features/landing/components/LandingCanvas.jsx#L177)–[LandingCanvas.jsx:218](../src/features/landing/components/LandingCanvas.jsx#L218)).
   - [src/features/landing/components/HeroDeskModel.jsx:209](../src/features/landing/components/HeroDeskModel.jsx#L209) memuat `/models/fintrack-desk.glb` lewat `useGLTF` ([HeroDeskModel.jsx:217](../src/features/landing/components/HeroDeskModel.jsx#L217), preload di [HeroDeskModel.jsx:599](../src/features/landing/components/HeroDeskModel.jsx#L599)) dan membaca koordinat/normal lampu meja + layar laptop sesuai [docs/fintrack-desk-glb.md](fintrack-desk-glb.md) (fallback di [HeroDeskModel.jsx:16](../src/features/landing/components/HeroDeskModel.jsx#L16)).
   - Layar `Laptop_Screen` memakai `CanvasTexture` 512×512 yang digambar oleh `drawLaptopDashboard()` ([HeroDeskModel.jsx:56](../src/features/landing/components/HeroDeskModel.jsx#L56)), di-throttle ~10 fps (`screenAccumRef >= 0.1`), dan dijeda selama user aktif scroll `< 160ms` ([HeroDeskModel.jsx:481](../src/features/landing/components/HeroDeskModel.jsx#L481)).
   - Mode gelap menyalakan lampu meja halus (`lampFactorRef`, cone shader `createLampConeMaterial()` di [HeroDeskModel.jsx:158](../src/features/landing/components/HeroDeskModel.jsx#L158) + light pool `createLightPoolTexture()` di [HeroDeskModel.jsx:35](../src/features/landing/components/HeroDeskModel.jsx#L35)).
3. **Sinkronisasi Viewport Tablet & Lapisan Tinggi CSS:**
   - Lapisan background gradien, `<LandingCanvas />`, dan scrim dipisah dari sticky wrapper dan diberi class `.ft-hero-bg` (`height: 100vh; height: 100lvh;`) di [LandingPage.jsx:153](../src/features/landing/LandingPage.jsx#L153)–[LandingPage.jsx:178](../src/features/landing/LandingPage.jsx#L178) & [src/index.css:514](../src/index.css#L514) agar tidak muncul blok gelap kosong di bawah canvas saat address bar tablet menyusut.
   - Lapisan UI kartu hero berada di `.ft-hero-sticky` (`100vh` → `100svh` → `100dvh`) di [LandingPage.jsx:184](../src/features/landing/LandingPage.jsx#L184) & [src/index.css:521](../src/index.css#L521), dibungkus `overflow-x-clip` ([LandingPage.jsx:151](../src/features/landing/LandingPage.jsx#L151)).
   - Komponen `ViewportSync` ([LandingCanvas.jsx:115](../src/features/landing/components/LandingCanvas.jsx#L115)) memantau `ResizeObserver` pada parent canvas, `window.resize`, dan `visualViewport.resize` untuk memanggil `gl.setSize(w, h, false)`, memperbarui `camera.aspect`, `camera.updateProjectionMatrix()`, dan `invalidate()`.
   - Media query tinggi layar di [src/index.css:565](../src/index.css#L565) (`max-height: 780px`) dan [src/index.css:594](../src/index.css#L594) (`max-height: 660px`) merapatkan padding/font kartu hero agar tetap *above the fold* pada laptop pendek dan tablet landscape.
4. **Rumus Scroll Progress, Kamera Arc, & Interaksi Mug Kopi:**
   - Listener scroll murni berbasis ref (tanpa `setState` per piksel) di [LandingPage.jsx:64](../src/features/landing/LandingPage.jsx#L64):
     - `trackProgress = clamp(-rect.top / max(rect.height - vh, 1), 0, 1)` dengan `vh = visualViewport?.height || innerHeight`.
     - `zoomNorm = clamp((trackProgress - 0.32) / 0.56, 0, 1)` (diam di `0..0.32`, zoom masuk ke layar laptop di `0.32..0.88`).
     - `heroOp = clamp(1 - (trackProgress - 0.18) / 0.16, 0, 1)` (*grace zone* solid `0..0.18`, pudar tuntas di `0.34`).
     - `scrimOp = clamp(1 - trackProgress / 0.28, 0, 1)`.
     - `shouldPause = trackProgress >= 0.99` → mengubah `frameloop` `<Canvas>` dari `"always"` ke `"demand"` ([LandingCanvas.jsx:183](../src/features/landing/components/LandingCanvas.jsx#L183)) untuk hemat GPU/baterai.
   - `CameraRig` ([LandingCanvas.jsx:57](../src/features/landing/components/LandingCanvas.jsx#L57)) menerapkan `easeInOutCubic` + offset kurva `arc = Math.sin(z * Math.PI)` + `THREE.MathUtils.damp` menuju `ZOOM_CAM_POS` di depan `Laptop_Screen` ([LandingCanvas.jsx:16](../src/features/landing/components/LandingCanvas.jsx#L16)).
   - Klik pada mesh `Hero_Mug` atau `Coffee_Liquid` memicu `handlePointerDown()` ([HeroDeskModel.jsx:428](../src/features/landing/components/HeroDeskModel.jsx#L428)) → `triggerDrinkCoffee()` ([HeroDeskModel.jsx:364](../src/features/landing/components/HeroDeskModel.jsx#L364)) yang cross-fade klip NLA `Typing` → `DrinkCoffee` lalu kembali otomatis saat event `finished` ([HeroDeskModel.jsx:409](../src/features/landing/components/HeroDeskModel.jsx#L409)). Animasi juga dijadwalkan acak tiap 30–60 detik ([HeroDeskModel.jsx:9](../src/features/landing/components/HeroDeskModel.jsx#L9)).
5. **Navbar, Section Demo, & Kreator:**
   - [LandingHeader.jsx:23](../src/features/landing/components/LandingHeader.jsx#L23) memakai `IntersectionObserver` untuk highlight menu aktif (`layoutId="header-active-nav"`), `BrandLogo` ([BrandLogo.jsx:17](../src/components/common/BrandLogo.jsx#L17)), tombol `toggleTheme`, serta tombol Daftar/Masuk/Buka Dashboard dinamis (`appTarget`).
   - 4 panggung fitur dibungkus [LaptopStageFrame.jsx:9](../src/features/landing/components/LaptopStageFrame.jsx#L9) (`DemoPocketAllocation`, `DemoCashflow`, `DemoGoals`, `DemoPdfReport`) lalu [CreatorSection.jsx:28](../src/features/landing/components/CreatorSection.jsx#L28) yang membaca [src/data/creatorProfile.js:6](../src/data/creatorProfile.js#L6).

```mermaid
flowchart LR
  Scroll["Scroll event (ref)"] --> Calc["trackProgress (0..1)"]
  Calc -->|"0..0.18"| HeroSolid["Kartu Hero solid"]
  Calc -->|"0.18..0.34"| HeroFade["Kartu Hero & scrim memudar"]
  Calc -->|"0.32..0.88"| Zoom["CameraRig arc zoom -> Laptop_Screen"]
  Calc -->|">= 0.99"| Pause["frameloop='demand' (hemat GPU)"]
  ClickMug["Klik Hero_Mug / Coffee_Liquid"] --> Drink["Cross-fade Typing -> DrinkCoffee -> Typing"]
```

---

### 2.2 Autentikasi, Sesi, & Protected Route

- **Inisialisasi Sesi & Listener Global:** [src/context/AuthContext.jsx:78](../src/context/AuthContext.jsx#L78) memanggil `supabase.auth.getSession()` dan memasang `onAuthStateChange`. Event `PASSWORD_RECOVERY` menyalakan `isPasswordRecovery`; `SIGNED_OUT` / `USER_UPDATED` mematikannya ([AuthContext.jsx:108](../src/context/AuthContext.jsx#L108)). Saat `user?.id` siap, `Promise.all` memuat `profiles` (`queryUserProfile`, [AuthContext.jsx:17](../src/context/AuthContext.jsx#L17)) dan mengecek kantong aktif (`queryHasActivePocket` dengan `.eq('is_active', true).is('deleted_at', null)`, [AuthContext.jsx:36](../src/context/AuthContext.jsx#L36)).
- **Register (`/register`):**
  1. Ketik username → debounce `400ms` → `supabase.rpc('is_username_available')` ([RegisterPage.jsx:133](../src/pages/auth/RegisterPage.jsx#L133), fungsi SQL [schema.sql:527](../supabase/schema.sql#L527)).
  2. Mencentang checkbox S&K / Privasi otomatis membuka [LegalModal.jsx:12](../src/components/ui/LegalModal.jsx#L12) terlebih dahulu (konten dari [legalContent.js:6](../src/constants/legalContent.js#L6)); user menyetujui lewat `onAgree` ([RegisterPage.jsx:554](../src/pages/auth/RegisterPage.jsx#L554)).
  3. `handleSubmit` ([RegisterPage.jsx:172](../src/pages/auth/RegisterPage.jsx#L172)): validasi nama ≥ 2 huruf, format username (`isValidUsernameFormat`, [authErrors.js:18](../src/utils/authErrors.js#L18)), email regex, sandi ≥ 6 karakter, konfirmasi cocok, kedua checkbox aktif → cek ulang RPC username ([RegisterPage.jsx:254](../src/pages/auth/RegisterPage.jsx#L254)) → `supabase.auth.signUp()` dengan metadata `{ full_name, username }` ([RegisterPage.jsx:270](../src/pages/auth/RegisterPage.jsx#L270)).
  4. Di Supabase, trigger `on_auth_user_created` ([schema.sql:521](../supabase/schema.sql#L521)) menjalankan `public.handle_new_user()` ([schema.sql:483](../supabase/schema.sql#L483)) untuk otomatis membuat baris `public.profiles` + kategori bawaan Indonesia. Jika `data.session` null, UI menampilkan instruksi cek email ([RegisterPage.jsx:299](../src/pages/auth/RegisterPage.jsx#L299)); jika langsung ada sesi, `GuestRoute` ([RouteGuards.jsx:21](../src/components/guards/RouteGuards.jsx#L21)) mengarahkan ke `/onboarding/pocket`.
- **Login (`/login`):** `handleSubmit` ([LoginPage.jsx:58](../src/pages/auth/LoginPage.jsx#L58)) → validasi email & password → `supabase.auth.signInWithPassword()` ([LoginPage.jsx:87](../src/pages/auth/LoginPage.jsx#L87)). Opsi **Ingat Saya** hanya menyimpan/menghapus email di `localStorage` kunci `fintrack-remember-email` ([LoginPage.jsx:23](../src/pages/auth/LoginPage.jsx#L23)); sesi token tetap dikelola `supabaseClient.js` (`persistSession: true`, `autoRefreshToken: true`, [supabaseClient.js:24](../src/lib/supabaseClient.js#L24)). Error diterjemahkan oleh `translateAuthError()` ([authErrors.js:26](../src/utils/authErrors.js#L26)).
- **Lupa & Reset Password:**
  - `/forgot-password`: `handleSubmit` ([ForgotPasswordPage.jsx:40](../src/pages/auth/ForgotPasswordPage.jsx#L40)) memanggil `supabase.auth.resetPasswordForEmail()` dengan `redirectTo: `${window.location.origin}/reset-password`` ([ForgotPasswordPage.jsx:61](../src/pages/auth/ForgotPasswordPage.jsx#L61)–[L63](../src/pages/auth/ForgotPasswordPage.jsx#L63)).
  - `/reset-password`: [ResetPasswordPage.jsx:49](../src/pages/auth/ResetPasswordPage.jsx#L49) memeriksa `session` dari URL token (`detectSessionInUrl: true`, [supabaseClient.js:28](../src/lib/supabaseClient.js#L28)) lalu memanggil `supabase.auth.updateUser({ password })` ([ResetPasswordPage.jsx:76](../src/pages/auth/ResetPasswordPage.jsx#L76)).
- **Logout:** `signOut()` ([AuthContext.jsx:192](../src/context/AuthContext.jsx#L192)) dipanggil dari tombol kanan [AppLayout.jsx:206](../src/layouts/AppLayout.jsx#L206), [OnboardingLayout.jsx:60](../src/layouts/OnboardingLayout.jsx#L60), atau konfirmasi modal di [SettingsPage.jsx:451](../src/pages/settings/SettingsPage.jsx#L451).
- **Layout Panel Auth:** [AuthLayout.jsx:492](../src/layouts/AuthLayout.jsx#L492) menempatkan `BrandLogo` di pojok kiri atas panel navy dan hak cipta sejajar di kiri bawah, sedangkan blok judul + kartu pratinjau + `AuthTypingShowcase` terpusat simetris (`mx-auto max-w-[440px] lg:my-auto`).

---

### 2.3 Onboarding Awal

- **Guard:** User baru tanpa kantong aktif (`hasPocket === false`) diarahkan `OnboardingGuard` ([RouteGuards.jsx:65](../src/components/guards/RouteGuards.jsx#L65)) ke `/onboarding/pocket`.
- **Navbar Responsif & Safe-Area:** [OnboardingLayout.jsx:31](../src/layouts/OnboardingLayout.jsx#L31) menambahkan `paddingTop: calc(env(safe-area-inset-top, 0px) + 0.75rem)` untuk notch iOS PWA; di layar `< md` header disusun 2 baris simetris (`rounded-2xl`: baris 1 Logo + Tema/Keluar, baris 2 Stepper `1. Kantong Pertama > 2. Bagi Alokasi`), di `md+` menjadi 1 baris (`md:rounded-full`).
- **Langkah 1 — Buat Kantong Pertama (`/onboarding/pocket`):**
  - `handleSubmit` ([InitialPocketPage.jsx:141](../src/pages/onboarding/InitialPocketPage.jsx#L141)) mem-parse saldo via `parseCurrencyInput` (`inputMode="decimal"`, [InitialPocketPage.jsx:527](../src/pages/onboarding/InitialPocketPage.jsx#L527)).
  - Simpan kantong ke `public.pockets` (mode edit jika kembali dari Langkah 2 dengan `?pocketId=...`, [InitialPocketPage.jsx:247](../src/pages/onboarding/InitialPocketPage.jsx#L247); mode baru selalu `has_allocation: false`, [InitialPocketPage.jsx:267](../src/pages/onboarding/InitialPocketPage.jsx#L267)).
  - Jika user mematikan alokasi, langsung refresh status onboarding & masuk `/dashboard`; jika menyalakan alokasi, lanjut ke `/onboarding/allocation/:pocketId`.
- **Langkah 2 — Bagi Alokasi (`/onboarding/allocation/:pocketId`):**
  - Input nominal memakai `inputMode="decimal"` ([InitialAllocationPage.jsx:536](../src/pages/onboarding/InitialAllocationPage.jsx#L536)).
  - `handleSubmit` ([InitialAllocationPage.jsx:226](../src/pages/onboarding/InitialAllocationPage.jsx#L226)) memvalidasi total alokasi = saldo kantong lalu memanggil RPC `save_pocket_allocations` ([InitialAllocationPage.jsx:334](../src/pages/onboarding/InitialAllocationPage.jsx#L334), SQL [schema.sql:542](../supabase/schema.sql#L542)) dan mengarahkan ke `/dashboard` ([InitialAllocationPage.jsx:352](../src/pages/onboarding/InitialAllocationPage.jsx#L352)).

---

### 2.4 Shell Aplikasi (`AppLayout.jsx`), Dashboard, Tema, & Interactive Guided Walkthrough v2

- **Shell & Navigasi:** [src/layouts/AppLayout.jsx:69](../src/layouts/AppLayout.jsx#L69) menampilkan **Top Floating Pill Dock** (desktop + ikon kanan Sampah, Pengaturan, Tema, Profil, Keluar) dan **Mobile Floating Bottom Dock** 5 kolom (`lg:hidden`, [AppLayout.jsx:229](../src/layouts/AppLayout.jsx#L229)) dengan `env(safe-area-inset-top/bottom)`. Logo menggunakan [src/components/ui/BrandLogo.jsx:2](../src/components/ui/BrandLogo.jsx#L2) yang me-re-export [src/components/common/BrandLogo.jsx:17](../src/components/common/BrandLogo.jsx#L17).
- **Tema Light/Dark:** [src/context/ThemeContext.jsx:57](../src/context/ThemeContext.jsx#L57) menerapkan atribut `data-theme` dan class `.dark` ke `<html>`, menyimpan ke `localStorage` (`fintrack-theme`), dan bila user login ikut meng-update `profiles.theme` ([ThemeContext.jsx:92](../src/context/ThemeContext.jsx#L92)).
- **Dashboard (`/dashboard`):**
  - `loadDashboard` ([DashboardPage.jsx:256](../src/pages/dashboard/DashboardPage.jsx#L256)) memanggil `fetchDashboardData(user.id, period, customRange)` ([dashboardService.js:218](../src/services/dashboardService.js#L218)).
  - Service menjalankan 3 query paralel: `pockets` (`is_active = true`, `deleted_at IS NULL`), `allocations` (`deleted_at IS NULL`), dan `transactions` (`deleted_at IS NULL`, rentang tanggal dari `getDateRangeForPeriod`, [dashboardService.js:61](../src/services/dashboardService.js#L61)).
  - `buildChartData()` ([dashboardService.js:158](../src/services/dashboardService.js#L158)) hanya menghitung `income` & `expense` (**transfer internal dikecualikan**).
  - Tombol cepat (`openQuickTransaction`, [DashboardPage.jsx:296](../src/pages/dashboard/DashboardPage.jsx#L296)) membuka `TransactionFormModal`.
- **Interactive Guided Walkthrough v2 (`TOUR_VERSION = 2`):**
  - Daftar 13 langkah & 9 topik replay didefinisikan di [src/constants/tourSteps.js:2](../src/constants/tourSteps.js#L2)–[L154](../src/constants/tourSteps.js#L154).
  - State dikelola [src/context/TourContext.jsx:44](../src/context/TourContext.jsx#L44): membedakan mode `mandatory` (user baru/v1 `< 2`, tanpa Skip/X/Escape) vs `replay` (dari Settings → Pilih Topik, bebas Skip/lompat).
  - Persistensi: key `localStorage` selalu diberi suffix `user.id` (`fintrack_tour_done_v_<uid>`, `step`, `mode`, `practice_tx`, [TourContext.jsx:13](../src/context/TourContext.jsx#L13)–[L24](../src/context/TourContext.jsx#L24)) + sinkronisasi ke `supabase.auth.updateUser({ data: { dashboard_tour_completed, dashboard_tour_version } })` ([TourContext.jsx:154](../src/context/TourContext.jsx#L154)).
  - Auto-start dipicu dari [DashboardPage.jsx:291](../src/pages/dashboard/DashboardPage.jsx#L291) saat dashboard selesai memuat.
  - Refresh di tengah `practice_save` otomatis mundur ke `practice_open`; `practice_delete` tanpa `practiceTxId` juga mundur aman ([TourContext.jsx:99](../src/context/TourContext.jsx#L99)). Tombol **Sebelumnya** dicegah mundur ke transaksi latihan yang sudah dihapus ([TourContext.jsx:255](../src/context/TourContext.jsx#L255)).
  - Visual [InteractiveTourOverlay.jsx:51](../src/components/tour/InteractiveTourOverlay.jsx#L51) memakai **SVG `<mask>` full-viewport** (`inset-0 h-full w-full`) + `resolveBorderRadius` (mendukung `%` dan `px`, fallback `14px`, [InteractiveTourOverlay.jsx:19](../src/components/tour/InteractiveTourOverlay.jsx#L19)). Cutout hanya *click-through* pada langkah `practice_open` & `practice_delete` ([InteractiveTourOverlay.jsx:391](../src/components/tour/InteractiveTourOverlay.jsx#L391)).

| Atribut `data-tour` | Langkah | File & Baris Elemen Asli |
|---|---|---|
| `nav-pockets` | Anchor navigasi Kantong (desktop & mobile) | [src/layouts/AppLayout.jsx:116](../src/layouts/AppLayout.jsx#L116), [src/layouts/AppLayout.jsx:241](../src/layouts/AppLayout.jsx#L241) |
| `nav-trash` | 8 (`nav_trash`) | [src/layouts/AppLayout.jsx:138](../src/layouts/AppLayout.jsx#L138) |
| `nav-settings` | Anchor navigasi Pengaturan | [src/layouts/AppLayout.jsx:155](../src/layouts/AppLayout.jsx#L155) |
| `dash-hero-balance` | 2 (`balance`) | [src/pages/dashboard/DashboardPage.jsx:378](../src/pages/dashboard/DashboardPage.jsx#L378) |
| `dash-quick-income` | 5 (`practice_open`) | [src/pages/dashboard/DashboardPage.jsx:423](../src/pages/dashboard/DashboardPage.jsx#L423) |
| `dash-period-filter` | 3 (`period`) | [src/pages/dashboard/DashboardPage.jsx:485](../src/pages/dashboard/DashboardPage.jsx#L485) |
| `dash-cashflow-chart` | 4 (`chart`) | [src/pages/dashboard/DashboardPage.jsx:600](../src/pages/dashboard/DashboardPage.jsx#L600) |
| `tx-delete-btn` | 7 (`practice_delete`) | [src/pages/transactions/TransactionDetailPage.jsx:357](../src/pages/transactions/TransactionDetailPage.jsx#L357) |
| `pockets-add-btn` | 9 (`pockets`) | [src/pages/pockets/PocketsPage.jsx:505](../src/pages/pockets/PocketsPage.jsx#L505) |
| `notes-add-btn` | 10 (`notes`) | [src/pages/notes/NotesPage.jsx:199](../src/pages/notes/NotesPage.jsx#L199) |
| `goals-add-btn` | 11 (`goals`) | [src/pages/goals/GoalsPage.jsx:173](../src/pages/goals/GoalsPage.jsx#L173) |
| `settings-category-add` | 12 (`settings_category`) | [src/pages/settings/SettingsPage.jsx:665](../src/pages/settings/SettingsPage.jsx#L665) |
| `settings-replay-btn` | 13 (`settings_replay`) | [src/pages/settings/SettingsPage.jsx:856](../src/pages/settings/SettingsPage.jsx#L856) |

---

### 2.5 Kantong (*Pockets*), Edit Saldo Awal, Alokasi, & *Soft Delete*

- **Memuat Daftar & Rincian:** [PocketsPage.jsx:91](../src/pages/pockets/PocketsPage.jsx#L91) memanggil `fetchPocketsWithAllocations()` ([pocketService.js:5](../src/services/pocketService.js#L5)); [PocketDetailPage.jsx:94](../src/pages/pockets/PocketDetailPage.jsx#L94) memanggil `fetchPocketDetail()` ([pocketService.js:113](../src/services/pocketService.js#L113)). Seluruh query menyaring `.is('deleted_at', null)` untuk menyembunyikan item di Tempat Sampah.
- **Buat / Edit Info & Edit Saldo Awal:**
  - [PocketModal.jsx:124](../src/pages/pockets/PocketModal.jsx#L124) (`handleSubmit`): memakai `inputMode="decimal"` ([PocketModal.jsx:445](../src/pages/pockets/PocketModal.jsx#L445)), `parseCurrencyInput()` ([formatters.js:158](../src/utils/formatters.js#L158)), dan `roundCurrency()` ([formatters.js:76](../src/utils/formatters.js#L76)) agar presisi 2 digit desimal terjaga.
  - Mode buat baru → `createPocket()` ([pocketService.js:278](../src/services/pocketService.js#L278), selalu `has_allocation: false`).
  - Mode edit → `updatePocket()` ([pocketService.js:316](../src/services/pocketService.js#L316)); jika `openingDelta !== 0` ([PocketModal.jsx:139](../src/pages/pockets/PocketModal.jsx#L139)), memanggil `updatePocketOpeningBalance()` ([PocketModal.jsx:193](../src/pages/pockets/PocketModal.jsx#L193) → [pocketService.js:460](../src/services/pocketService.js#L460)) → RPC `update_pocket_opening_balance` ([20261226_update_pocket_opening_balance.sql:41](../supabase/migrations/20261226_update_pocket_opening_balance.sql#L41)) yang menyesuaikan `opening_balance`, `current_balance`, serta pos alokasi penyesuaian (`FinSelect`) tanpa membuat transaksi palsu.
- **Kelola Alokasi (`/pockets/:id/allocations`):** [ManageAllocationsPage.jsx:344](../src/pages/pockets/ManageAllocationsPage.jsx#L344) (`handleSubmit`) dan `handleConfirmClearAll` ([ManageAllocationsPage.jsx:309](../src/pages/pockets/ManageAllocationsPage.jsx#L309)) memanggil `savePocketAllocations()` ([pocketService.js:471](../src/services/pocketService.js#L471)) → RPC `save_pocket_allocations` ([schema.sql:542](../supabase/schema.sql#L542)). Menghapus semua alokasi mengembalikan `has_allocation = false` dengan saldo kantong tetap utuh.
- **Nonaktifkan & *Soft Delete* Kantong (+ `PocketGoalWarningModal`):**
  1. Klik **Nonaktifkan** ([PocketsPage.jsx:149](../src/pages/pockets/PocketsPage.jsx#L149)) atau **Hapus** ([PocketsPage.jsx:172](../src/pages/pockets/PocketsPage.jsx#L172), [PocketDetailPage.jsx:169](../src/pages/pockets/PocketDetailPage.jsx#L169)).
  2. Cek target aktif terkait via `getLinkedActiveGoalsForPocket()` ([pocketService.js:347](../src/services/pocketService.js#L347)). Jika ada target aktif, tampilkan [PocketGoalWarningModal.jsx:16](../src/components/pockets/PocketGoalWarningModal.jsx#L16) berisi nama Target + nominal wadah.
  3. **Soft Delete:** `softDeletePocket()` ([trashService.js:249](../src/services/trashService.js#L249)) memberi **1 timestamp `deleted_at` yang sama** pada `pockets` dan `allocations` terkait agar `restorePocket()` ([trashService.js:316](../src/services/trashService.js#L316)) hanya memulihkan alokasi yang ikut terhapus. Trigger DB `trg_sync_goals_on_allocation_change` ([20261226_update_pocket_opening_balance.sql:35](../supabase/migrations/20261226_update_pocket_opening_balance.sql#L35)) otomatis menyinkronkan `goals.current_amount` & `status` saat `allocations.deleted_at` atau `balance` berubah.
  4. **Hapus Permanen:** `hardDeletePocket()` ([trashService.js:364](../src/services/trashService.js#L364)) mengecek FK di `transactions`, `goals`, dan `goal_contributions` agar menampilkan pesan ramah (bukan error Postgres mentah).

---

### 2.6 Transaksi (Pemasukan, Pengeluaran, Transfer/Alokasi)

1. **Tambah Transaksi (Modal Cepat):**
   - Pemicu dari Beranda / Transaksi membuka [TransactionFormModal.jsx:391](../src/components/transactions/TransactionFormModal.jsx#L391).
   - Saat dibuka, `fetchTransactionFormContext()` ([transactionService.js:9](../src/services/transactionService.js#L9)) memuat paralel `pockets` (`is_active`, `deleted_at IS NULL`), `allocations`, `categories`, dan `goals` aktif (untuk peta kunci `lockedAllocationMap`).
   - **Standar Input Nominal & Tanggal iOS:** input nominal memakai `inputMode="decimal"` ([TransactionFormModal.jsx:893](../src/components/transactions/TransactionFormModal.jsx#L893)) + `formatThousandInput(raw, prev)` ([pocketOptions.js:132](../src/constants/pocketOptions.js#L132)) + `parseCurrencyInput()`; input tanggal memakai `<input type="date">` ([TransactionFormModal.jsx:924](../src/components/transactions/TransactionFormModal.jsx#L924)) yang dinormalisasi CSS WebKit di [src/index.css:421](../src/index.css#L421)–[L459](../src/index.css#L459) (`height: 2.75rem`, `-webkit-appearance: none`, `::-webkit-date-and-time-value`). Dropdown memakai [FinSelect.jsx:10](../src/components/ui/FinSelect.jsx#L10).
   - **Pengaman Walkthrough:** saat `stepId === 'practice_save'`, modal memakai `isDismissable={!isTourSaveStep}` ([TransactionFormModal.jsx:792](../src/components/transactions/TransactionFormModal.jsx#L792)) dan tombol **Isi Contoh** mengirim `autoFillSignal` ([TransactionFormModal.jsx:763](../src/components/transactions/TransactionFormModal.jsx#L763)) untuk mengisi pemasukan latihan `Rp 10.000`.
   - **Validasi `handleSubmit` ([TransactionFormModal.jsx:552](../src/components/transactions/TransactionFormModal.jsx#L552)):** nominal > 0, saldo cukup untuk `expense`/`transfer`, kantong asal ≠ tujuan, dan `validateSplitsForRpc()` ([TransactionFormModal.jsx:285](../src/components/transactions/TransactionFormModal.jsx#L285)). **Pemasukan & transfer masuk** mengizinkan alokasi yang terikat Target aktif (`allowLockedGoal = true`).
   - **Mutasi Database:** `createTransaction()` ([transactionService.js:241](../src/services/transactionService.js#L241)) → RPC `create_transaction` ([schema.sql:1265](../supabase/schema.sql#L1265)), mengubah `transactions`, `transaction_allocation_splits` (dengan snapshot `allocation_name`), `pockets.current_balance`, `allocations.balance`, lalu trigger DB memperbarui `goals.current_amount`. Toast sukses muncul lewat `notifyTransaction()` ([FeedbackContext.jsx:202](../src/context/FeedbackContext.jsx#L202)) lalu callback induk me-refresh saldo/grafik.
2. **Riwayat & Filter (`/transactions`):** [TransactionsPage.jsx:107](../src/pages/transactions/TransactionsPage.jsx#L107) memanggil `fetchTransactions()` ([transactionService.js:143](../src/services/transactionService.js#L143)) yang melakukan 5 query paralel dan menggabungkannya di JS via `hydrateTransactions()` ([transactionService.js:90](../src/services/transactionService.js#L90)). Ekspor CSV/XLSX melewati [ExportTransactionsModal.jsx:69](../src/components/transactions/ExportTransactionsModal.jsx#L69) → `exportTransactionsToFile()` ([transactionService.js:317](../src/services/transactionService.js#L317)).
3. **Edit (`/transactions/:id/edit`):** [EditTransactionPage.jsx:209](../src/pages/transactions/EditTransactionPage.jsx#L209) → `updateTransaction()` ([transactionService.js:263](../src/services/transactionService.js#L263)) → RPC `update_transaction` ([schema.sql:1936](../supabase/schema.sql#L1936)) yang membalik saldo lama lalu menerapkan saldo baru secara atomik.
4. **Hapus & Urungkan (`/transactions/:id`):** [TransactionDetailPage.jsx:382](../src/pages/transactions/TransactionDetailPage.jsx#L382) membuka [DeleteConfirmModal.jsx:19](../src/components/ui/DeleteConfirmModal.jsx#L19).
   - **Soft Delete (default):** `handleSoftDelete()` ([TransactionDetailPage.jsx:103](../src/pages/transactions/TransactionDetailPage.jsx#L103)) → `softDeleteTransaction()` ([trashService.js:149](../src/services/trashService.js#L149)) → RPC `soft_delete_transaction` ([20261225_soft_delete_trash.sql:33](../supabase/migrations/20261225_soft_delete_trash.sql#L33)) membalik saldo Kantong & Alokasi lalu mengisi `deleted_at = now()`. Toast menyertakan tombol **Urungkan** yang memanggil `restoreTransaction()` ([trashService.js:157](../src/services/trashService.js#L157), SQL [20261225_soft_delete_trash.sql:201](../supabase/migrations/20261225_soft_delete_trash.sql#L201)).
   - **Hapus Permanen:** `handlePermanentDelete()` ([TransactionDetailPage.jsx:139](../src/pages/transactions/TransactionDetailPage.jsx#L139)) → RPC `delete_transaction` ([transactionService.js:286](../src/services/transactionService.js#L286), SQL [schema.sql:1697](../supabase/schema.sql#L1697)). (Item yang sudah di `/trash` memakai `hardDeleteTrashedTransaction`, [trashService.js:165](../src/services/trashService.js#L165), agar saldo tidak terbalik 2 kali.)

```mermaid
flowchart TD
  Click["Klik Tambah / Edit / Hapus"] --> Modal["TransactionFormModal / EditTransactionPage / DeleteConfirmModal"]
  Modal --> Val["Validasi nominal desimal, saldo cukup, split, tanggal"]
  Val -->|"Gagal"| Err["Tampil error merah di kolom & form"]
  Val -->|"Lolos"| RPC["RPC Atomik Supabase"]
  RPC -->|"create / update / soft_delete"| DB["Update transactions + splits + pockets + allocations"]
  DB --> TRG["Trigger trg_sync_goals_on_allocation_change -> goals"]
  TRG --> UI["Toast FeedbackContext + Undo (bila soft delete) + Refresh saldo/grafik"]
```

---

### 2.7 Target Tabungan (*Goals*) & Kontribusi

- **Daftar & Rincian:** [GoalsPage.jsx:73](../src/pages/goals/GoalsPage.jsx#L73) → `fetchGoals()` ([goalService.js:87](../src/services/goalService.js#L87)). [GoalDetailPage.jsx:80](../src/pages/goals/GoalDetailPage.jsx#L80) → `fetchGoalById()` ([goalService.js:178](../src/services/goalService.js#L178)).
  - **Single Source of Truth:** Untuk Goal ber-alokasi, rincian pemasukan dana dibaca langsung dari `transaction_allocation_splits` (`direction = 'destination'`) + `transactions` aktif (`deleted_at IS NULL`) ([goalService.js:264](../src/services/goalService.js#L264)–[L282](../src/services/goalService.js#L282)). Goal tanpa alokasi tetap membaca `goal_contributions` ([goalService.js:304](../src/services/goalService.js#L304)).
- **Buat / Edit Target:** [CreateGoalModal.jsx:194](../src/pages/goals/CreateGoalModal.jsx#L194) memanggil `createGoal()` ([goalService.js:341](../src/services/goalService.js#L341) → RPC `create_goal`, [schema.sql:724](../supabase/schema.sql#L724)) atau `updateGoal()` ([goalService.js:400](../src/services/goalService.js#L400)). Mendukung kantong tanpa alokasi (`allocation_id = null`).
- **Tambah Kontribusi:** [AddGoalContributionModal.jsx:142](../src/pages/goals/AddGoalContributionModal.jsx#L142) → `addGoalContribution()` ([goalService.js:369](../src/services/goalService.js#L369) → RPC `add_goal_contribution`, [schema.sql:854](../supabase/schema.sql#L854)). Callback `handleContributed()` ([GoalDetailPage.jsx:128](../src/pages/goals/GoalDetailPage.jsx#L128)) memuat ulang data dan membuka `GoalCelebrationModal` ([GoalCelebrationModal.jsx:36](../src/components/goals/GoalCelebrationModal.jsx#L36)) bila `result?.status === 'completed'`.
- **Percabangan Progres & Penyelesaian:**
  - `progressPercent`: wajib `100` bila `status === 'completed'`, selain itu `Math.min(100, (currentAmount / targetAmount) * 100)` ([goalService.js:146](../src/services/goalService.js#L146), [goalService.js:256](../src/services/goalService.js#L256)).
  - `getGoalDeadlineInfo()` ([goalService.js:5](../src/services/goalService.js#L5)) mengembalikan status `completed`, `overdue` (< 0 hari → memicu popup pengingat otomatis 1× di [GoalDetailPage.jsx:113](../src/pages/goals/GoalDetailPage.jsx#L113)), `due_today` (= 0), atau `approaching` (≤ 7 hari).
  - **Selesaikan Target:** `handleRequestComplete()` ([GoalDetailPage.jsx:138](../src/pages/goals/GoalDetailPage.jsx#L138)) memvalidasi `Math.min(current_amount, linkedBalance) >= target_amount`; jika lolos → `completeGoal()` ([goalService.js:467](../src/services/goalService.js#L467) → RPC `complete_goal`, [schema.sql:1173](../supabase/schema.sql#L1173)) → `GoalCelebrationModal` (`confetti` CSS-only).
- **Hapus / Pulihkan Target:** Melalui [TrashPage.jsx:86](../src/pages/trash/TrashPage.jsx#L86) / [trashService.js:449](../src/services/trashService.js#L449) (`restoreGoal` memastikan kantong & alokasi induk tidak di Sampah dan menyinkronkan ulang `current_amount`).

---

### 2.8 Laporan & Ekspor PDF / Excel / CSV

- **Catatan Keuangan Terpisah (`/notes`):** 100% terpisah dari saldo kantong/alokasi.
  - [NotesPage.jsx:70](../src/pages/notes/NotesPage.jsx#L70) → `fetchFinancialNotes()` ([noteService.js:42](../src/services/noteService.js#L42)) menjumlahkan `financial_note_items` per catatan melalui `summarizeNoteItems()` ([noteService.js:11](../src/services/noteService.js#L11)).
  - [NoteEditorPage.jsx:304](../src/pages/notes/NoteEditorPage.jsx#L304) → `saveFinancialNote()` ([noteService.js:179](../src/services/noteService.js#L179)) menyinkronkan header `financial_notes` + replace `financial_note_items`.
- **Ekspor PDF & Excel Catatan:**
  - Pemicu di [NoteDetailPage.jsx:145](../src/pages/notes/NoteDetailPage.jsx#L145) mengirim `{ format, includeDescription, includeItems }` ke `exportFinancialNoteToFile()` ([noteService.js:304](../src/services/noteService.js#L304)).
  - **Cabang Excel (`.xlsx`):** membuat 2 sheet (`Ringkasan` + `Daftar Item` opsional) via `XLSX.writeFile` ([noteService.js:378](../src/services/noteService.js#L378)).
  - **Cabang PDF (`jsPDF` A4, [noteService.js:385](../src/services/noteService.js#L385)–[L712](../src/services/noteService.js#L712)):** **tidak memuat gambar `fintrack-logo.png`**; header digambar vektor Signature Navy Vault (`#142B4A`) + aksen pita biru (`#2563EB`) + teks `"FinTrack · Catatan Keuangan Terpisah"`, 3 kolom KPI, tabel rincian dinamis dengan auto page-break & header ulang, footer `"© 2026 FinTrack Indonesia"` + nomor halaman, lalu `doc.save(...)` ([noteService.js:711](../src/services/noteService.js#L711)).
- **Ekspor Transaksi (CSV/Excel):** [ExportTransactionsModal.jsx:69](../src/components/transactions/ExportTransactionsModal.jsx#L69) → `exportTransactionsToFile()` ([transactionService.js:317](../src/services/transactionService.js#L317)), menyertakan kolom `Kantong Asal/Tujuan` & `Alokasi Asal/Tujuan` serta BOM `\uFEFF` untuk CSV agar rapi di Microsoft Excel.

---

### 2.9 Settings, Kompresi Foto Profil, & Hapus Akun Permanen

- **Profil, Tema, Format Tanggal, Kategori, Sandi:** [SettingsPage.jsx:94](../src/pages/settings/SettingsPage.jsx#L94) memanggil [settingsService.js:117](../src/services/settingsService.js#L117) (`updateUserProfile`), [L144](../src/services/settingsService.js#L144) (`updateUserPreferences`), [L156](../src/services/settingsService.js#L156) (`updateUserPassword`), [L165](../src/services/settingsService.js#L165)–[L255](../src/services/settingsService.js#L255) (CRUD kategori; soft delete lewat `softDeleteCategory`, [trashService.js:201](../src/services/trashService.js#L201)), serta [PwaInstallCard.jsx:14](../src/components/pwa/PwaInstallCard.jsx#L14) dan tombol **Ulangi Panduan** (`openReplayTopicPicker()`, [SettingsPage.jsx:858](../src/pages/settings/SettingsPage.jsx#L858)).
- **Pipeline Kompresi & Upload Foto Profil:**
  1. `handleAvatarChange()` ([SettingsPage.jsx:190](../src/pages/settings/SettingsPage.jsx#L190)) memanggil `uploadUserAvatar(user.id, file)` ([settingsService.js:16](../src/services/settingsService.js#L16)).
  2. `compressImageFile()` ([src/utils/imageCompressor.js:46](../src/utils/imageCompressor.js#L46)): validasi tipe (`JPG/PNG/WEBP`) & ukuran sumber ≤ 15 MB → decode (`createImageBitmap` `imageOrientation: 'from-image'` dengan fallback `<img>`) → resize maks `512px` via `<canvas>` → encode `image/webp` kualitas `0.8` (fallback otomatis `image/jpeg`) → pastikan hasil ≤ `2 MB`. (File non-gambar seperti PDF dibatasi 5 MB oleh `validateNonImageFile`, [imageCompressor.js:110](../src/utils/imageCompressor.js#L110).)
  3. Hapus file avatar lama dengan ekstensi berbeda di folder `${userId}/` agar tidak menjadi *orphan files* ([settingsService.js:27](../src/services/settingsService.js#L27)–[L36](../src/services/settingsService.js#L36)), lalu upload `{ upsert: true }` ke bucket `avatars` (limit DB `2097152` bytes & MIME di [20261226_delete_account_and_storage_limits.sql:7](../supabase/migrations/20261226_delete_account_and_storage_limits.sql#L7)).
  4. Ambil `getPublicUrl` + `?t=${Date.now()}` dan simpan ke `profiles.avatar_url` ([settingsService.js:48](../src/services/settingsService.js#L48)–[L55](../src/services/settingsService.js#L55)).
- **Hapus Akun Permanen (3 Lapis Verifikasi):**
  1. [DeleteAccountModal.jsx:7](../src/components/settings/DeleteAccountModal.jsx#L7): Lapis 1 (ringkasan data hilang permanen + tips ekspor PDF), Lapis 2 (password saat ini, atau ketik ulang email jika OAuth-only), Lapis 3 (ketik tepat `HAPUS` + checkbox sadar).
  2. `deleteMyAccount()` ([settingsService.js:64](../src/services/settingsService.js#L64)): verifikasi ulang `signInWithPassword` (atau cocok email) → best-effort hapus file di bucket `avatars/${user.id}` → panggil RPC `delete_my_account()` ([settingsService.js:98](../src/services/settingsService.js#L98)) → hapus semua key `localStorage` berisi `user.id` → `signOut({ scope: 'local' })` → `window.location.replace('/login')` ([SettingsPage.jsx:1045](../src/pages/settings/SettingsPage.jsx#L1045)).
  3. Urutan hapus SQL di `public.delete_my_account()` ([20261226_delete_account_and_storage_limits.sql:13](../supabase/migrations/20261226_delete_account_and_storage_limits.sql#L13)): `goal_contributions` → `transaction_allocation_splits` → `financial_note_items` → `goals` → `transactions` → `financial_notes` → `allocations` → `pockets` → `categories` → `profiles` → `auth.users`.
- **Hapus via Aplikasi vs Dashboard `Authentication → Users`:** Jika admin menghapus user langsung di Supabase Dashboard (`Authentication → Users`), FK internal ke `pockets`/`categories` bertipe `NO ACTION` tadinya dapat memblokir cascade dari `auth.users`. Trigger `trg_cleanup_user_public_data` (`BEFORE DELETE ON auth.users`, [20261227_cleanup_user_before_delete.sql:33](../supabase/migrations/20261227_cleanup_user_before_delete.sql#L33)) menjalankan `cleanup_user_public_data()` ([L10](../supabase/migrations/20261227_cleanup_user_before_delete.sql#L10)) dengan urutan anak → induk yang sama sehingga kedua jalur bersih 100%.
- **Catatan Tempat Sampah (`/trash`):** [TrashPage.jsx:57](../src/pages/trash/TrashPage.jsx#L57) memanggil `purgeExpiredTrash()` ([trashService.js:15](../src/services/trashService.js#L15), retensi > 30 hari) sebagai fallback client-side sebelum `fetchTrashItems()` ([trashService.js:29](../src/services/trashService.js#L29)) memuat 6 tabel (`deleted_at IS NOT NULL`).

---

### 2.10 Logo, PWA, Favicon, & Konfigurasi Hosting

- **Komponen Logo Tunggal:** [src/components/common/BrandLogo.jsx:17](../src/components/common/BrandLogo.jsx#L17) (di-re-export [src/components/ui/BrandLogo.jsx:2](../src/components/ui/BrandLogo.jsx#L2)) merender `/fintrack-logo.png` di dalam wadah gelap `bg-[#0B1220] ring-1 ring-white/15` + wordmark `Fin` (`#142B4A` / `dark:text-white`) & `Track` (`#16A36A`).
- **Aset `public/`:** `fintrack-logo.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png` (semua dirujuk dengan path relatif root `/...`).
- **HTML & Manifest PWA:**
  - [index.html:12](../index.html#L12)–[L20](../index.html#L20): `theme-color` `#142B4A`, `viewport-fit=cover`, meta Apple web app, `/favicon-32x32.png`, `/apple-touch-icon.png`.
  - [vite.config.js:13](../vite.config.js#L13)–[L134](../vite.config.js#L134): `base: '/'`, `registerType: 'prompt'`, `injectRegister: false`, `start_url: '/dashboard'`, `scope: '/'`, `display: 'standalone'`, precache aset inti (`maximumFileSizeToCacheInBytes: 4 MiB`, mengecualikan `models/`, `images/`, `*.glb`), runtime caching **`NetworkOnly`** untuk seluruh endpoint Supabase (`*.supabase.co`, `/auth/`, `/rest/`, `/storage/`, `/realtime/`), dan **`CacheFirst` 30 hari** untuk `*.glb` & `/images/`.
- **Status Update/Offline & Instalasi PWA:** [PwaStatusBanner.jsx:11](../src/components/pwa/PwaStatusBanner.jsx#L11) memakai `useRegisterSW()` untuk menampilkan banner offline & prompt **Muat Ulang** saat SW versi baru siap. [usePwaInstall.js:31](../src/components/pwa/usePwaInstall.js#L31) menangkap `beforeinstallprompt` (Android/Chrome/Edge) dan deteksi iOS Safari untuk [PwaInstallCard.jsx:14](../src/components/pwa/PwaInstallCard.jsx#L14) di Settings.
- **Hosting Vercel:** [vercel.json:2](../vercel.json#L2)–[L27](../vercel.json#L27) mengarahkan semua route SPA ke `/index.html` serta memberi header `Cache-Control: no-cache, no-store, must-revalidate` untuk `/sw.js` dan `/manifest.webmanifest`. *(Catatan temuan read-only: regex rewrite di [vercel.json:4](../vercel.json#L4) masih menyebut `icons/` & `favicon\.svg$` versi lama, sedangkan ikon aktif saat ini berada di root `/favicon-32x32.png`, `/pwa-*.png`, dan `/fintrack-logo.png` — tetap bekerja normal karena file statis Vercel dilayani sebelum rewrite atau sudah masuk precache SW.)*

---

## 3. Ringkasan *Control Flow* & *Edge Cases* Penting

| Skenario / Edge Case | Guard / Penanganan | Lokasi Kode |
|---|---|---|
| Saldo kantong / alokasi tidak boleh minus | Validasi frontend sebelum submit + `CHECK >= 0` DB + validasi ulang di RPC (`update_pocket_opening_balance`, `soft_delete_transaction`, `restore_transaction`, `create_transaction`) | [TransactionFormModal.jsx:588](../src/components/transactions/TransactionFormModal.jsx#L588), [PocketModal.jsx:153](../src/pages/pockets/PocketModal.jsx#L153), [schema.sql:57](../supabase/schema.sql#L57), [20261226_update_pocket_opening_balance.sql:80](../supabase/migrations/20261226_update_pocket_opening_balance.sql#L80) |
| Floating-point & desimal 2 digit (ID `,` & EN `.`) | Aritmatika berbasis sen (`toCents`, `roundCurrency`, `sumCurrencies`), `formatThousandInput(raw, prev)` menangani backspace ribuan & maks 2 digit koma, semua kolom DB `numeric(14,2)` | [formatters.js:71](../src/utils/formatters.js#L71), [pocketOptions.js:132](../src/constants/pocketOptions.js#L132), [schema.sql:55](../supabase/schema.sql#L55) |
| Input tanggal menyusut/kepotong di iOS Safari | Reset `-webkit-appearance: none`, `height: 2.75rem`, `min-height: 44px`, `::-webkit-date-and-time-value`, serta `padding-top/bottom` safe-area modal HeroUI v3 | [src/index.css:421](../src/index.css#L421)–[L468](../src/index.css#L468) |
| Kantong terakhir aktif tidak boleh dihapus/dinonaktifkan | Cek `count <= 1` sebelum `togglePocketActive` & `softDeletePocket` | [pocketService.js:419](../src/services/pocketService.js#L419), [trashService.js:275](../src/services/trashService.js#L275) |
| Kantong terhubung Target aktif saat hapus/nonaktifkan | Modal peringatan spesifik `PocketGoalWarningModal`; saat soft delete, trigger `trg_sync_goals_on_allocation_change` menyesuaikan progres Target & pulih saat restore (timestamp sama) | [PocketsPage.jsx:160](../src/pages/pockets/PocketsPage.jsx#L160), [PocketGoalWarningModal.jsx:16](../src/components/pockets/PocketGoalWarningModal.jsx#L16), [20261226_update_pocket_opening_balance.sql:35](../supabase/migrations/20261226_update_pocket_opening_balance.sql#L35) |
| Transfer internal tidak merusak grafik arus kas | `if (tx.type !== 'income' && tx.type !== 'expense') continue;` | [dashboardService.js:164](../src/services/dashboardService.js#L164), [dashboardService.js:321](../src/services/dashboardService.js#L321) |
| Target belum mencapai nominal tapi dipaksa selesai | Dicek frontend (`effective < target_amount` → modal kurang dana) **dan** backend (`complete_goal` + `CHECK goals_completed_amount_check`) | [GoalDetailPage.jsx:146](../src/pages/goals/GoalDetailPage.jsx#L146), [schema.sql:228](../supabase/schema.sql#L228), [schema.sql:1173](../supabase/schema.sql#L1173) |
| Gagal kompresi/upload foto profil | Validasi format & batas 15 MB input / 2 MB hasil, fallback WebP → JPEG, cleanup orphan avatar dalam `try/catch` agar tak gagalkan upload baru | [imageCompressor.js:46](../src/utils/imageCompressor.js#L46), [settingsService.js:27](../src/services/settingsService.js#L27), [SettingsPage.jsx:206](../src/pages/settings/SettingsPage.jsx#L206) |
| Viewport tablet berubah saat scroll Landing Page | Pemisahan `.ft-hero-bg` (`100lvh`) vs `.ft-hero-sticky` (`100dvh`), `ViewportSync` (`ResizeObserver` + `visualViewport.resize`), grace zone `heroOp` `0..0.18` | [LandingPage.jsx:75](../src/features/landing/LandingPage.jsx#L75), [LandingCanvas.jsx:115](../src/features/landing/components/LandingCanvas.jsx#L115), [src/index.css:514](../src/index.css#L514) |
| Sesi habis / kosong / gagal jaringan | Error Auth diterjemahkan ke Bahasa Indonesia; jika `!session` di `/reset-password` tampil peringatan tautan kedaluwarsa; `ProtectedRoute` mengalihkan ke `/login` | [authErrors.js:26](../src/utils/authErrors.js#L26), [ResetPasswordPage.jsx:153](../src/pages/auth/ResetPasswordPage.jsx#L153), [RouteGuards.jsx:44](../src/components/guards/RouteGuards.jsx#L44) |
| Data kosong / offline / error cleanup tour | Empty state UI + `PwaStatusBanner` offline; `cleanupPracticeTx` & `persistCompleted` menangkap error agar user tidak terkunci | [PwaStatusBanner.jsx:42](../src/components/pwa/PwaStatusBanner.jsx#L42), [TourContext.jsx:153](../src/context/TourContext.jsx#L153), [TourContext.jsx:184](../src/context/TourContext.jsx#L184) |
| Double-click / tutup modal saat tur praktik | `submitting`/`isLoading` menonaktifkan tombol; `isDismissable={!isTourSaveStep}` & rollback ke `practice_open` jika modal ditutup | [TransactionFormModal.jsx:792](../src/components/transactions/TransactionFormModal.jsx#L792), [TourContext.jsx:276](../src/context/TourContext.jsx#L276), [DeleteConfirmModal.jsx:66](../src/components/ui/DeleteConfirmModal.jsx#L66) |

---

## 4. Cheat Sheet: "Kalau Mau Ubah / Cek Bug X, Buka File Mana?"

| Skenario / Fitur | File Utama (Link Klik) | Fungsi / State Kunci | Tabel / RPC / Storage Supabase |
|---|---|---|---|
| Animasi 3D, kamera zoom, lampu & mug kopi | [LandingCanvas.jsx](../src/features/landing/components/LandingCanvas.jsx#L57), [HeroDeskModel.jsx](../src/features/landing/components/HeroDeskModel.jsx#L209) | `CameraRig`, `ViewportSync`, `drawLaptopDashboard`, `triggerDrinkCoffee` | — (aset lokal `public/models/fintrack-desk.glb`) |
| Scroll hero, responsivitas tablet & tinggi layar | [LandingPage.jsx](../src/features/landing/LandingPage.jsx#L64), [src/index.css](../src/index.css#L514) | `updateScroll`, `.ft-hero-bg`, `.ft-hero-sticky`, media query `780px`/`660px` | — |
| Login, Register, S&K, Lupa/Reset Sandi | [LoginPage.jsx](../src/pages/auth/LoginPage.jsx#L58), [RegisterPage.jsx](../src/pages/auth/RegisterPage.jsx#L172), [ForgotPasswordPage.jsx](../src/pages/auth/ForgotPasswordPage.jsx#L40), [ResetPasswordPage.jsx](../src/pages/auth/ResetPasswordPage.jsx#L49) | `handleSubmit`, `acceptTerms`/`acceptPrivacy`, `REMEMBER_EMAIL_KEY` | `auth.users`, `profiles`, RPC `is_username_available`, trigger `on_auth_user_created` |
| Sesi login, guard redirect & logout | [AuthContext.jsx](../src/context/AuthContext.jsx#L58), [RouteGuards.jsx](../src/components/guards/RouteGuards.jsx#L11) | `AuthProvider`, `queryHasActivePocket`, `GuestRoute`/`ProtectedRoute`/`OnboardingGuard` | `profiles`, `pockets` (`deleted_at IS NULL`) |
| Onboarding 2 langkah & navbar notch iOS | [OnboardingLayout.jsx](../src/layouts/OnboardingLayout.jsx#L16), [InitialPocketPage.jsx](../src/pages/onboarding/InitialPocketPage.jsx#L141), [InitialAllocationPage.jsx](../src/pages/onboarding/InitialAllocationPage.jsx#L226) | `handleSubmit`, `safe-area-inset-top` | `pockets`, `allocations`, RPC `save_pocket_allocations` |
| Beranda, filter periode & grafik arus kas | [DashboardPage.jsx](../src/pages/dashboard/DashboardPage.jsx#L256), [dashboardService.js](../src/services/dashboardService.js#L218) | `loadDashboard`, `getDateRangeForPeriod`, `buildChartData` | `pockets`, `allocations`, `transactions` |
| Panduan interaktif v2 & sorotan SVG | [tourSteps.js](../src/constants/tourSteps.js#L2), [TourContext.jsx](../src/context/TourContext.jsx#L44), [InteractiveTourOverlay.jsx](../src/components/tour/InteractiveTourOverlay.jsx#L51) | `TOUR_VERSION`, `jumpToStep`, `cleanupPracticeTx`, `resolveBorderRadius` | `auth.users.user_metadata` (`dashboard_tour_*`) |
| Kantong, edit saldo awal, alokasi & warning target | [PocketsPage.jsx](../src/pages/pockets/PocketsPage.jsx#L54), [PocketModal.jsx](../src/pages/pockets/PocketModal.jsx#L124), [ManageAllocationsPage.jsx](../src/pages/pockets/ManageAllocationsPage.jsx#L344), [pocketService.js](../src/services/pocketService.js#L5) | `updatePocketOpeningBalance`, `savePocketAllocations`, `getLinkedActiveGoalsForPocket` | `pockets`, `allocations`, `goals`, RPC `update_pocket_opening_balance`, RPC `save_pocket_allocations`, trigger `trg_sync_goals_on_allocation_change` |
| Transaksi (tambah/edit/hapus/split/ekspor) | [TransactionFormModal.jsx](../src/components/transactions/TransactionFormModal.jsx#L391), [EditTransactionPage.jsx](../src/pages/transactions/EditTransactionPage.jsx#L209), [TransactionDetailPage.jsx](../src/pages/transactions/TransactionDetailPage.jsx#L103), [transactionService.js](../src/services/transactionService.js#L9) | `validateSplitsForRpc`, `hydrateTransactions`, `exportTransactionsToFile` | `transactions`, `transaction_allocation_splits`, RPC `create_transaction`, `update_transaction`, `delete_transaction`, `soft_delete_transaction`, `restore_transaction` |
| Target tabungan, kontribusi & modal selebrasi | [GoalsPage.jsx](../src/pages/goals/GoalsPage.jsx#L46), [GoalDetailPage.jsx](../src/pages/goals/GoalDetailPage.jsx#L80), [CreateGoalModal.jsx](../src/pages/goals/CreateGoalModal.jsx#L194), [goalService.js](../src/services/goalService.js#L87), [GoalCelebrationModal.jsx](../src/components/goals/GoalCelebrationModal.jsx#L36) | `fetchGoalById`, `handleRequestComplete`, `getGoalDeadlineInfo` | `goals`, `goal_contributions`, `transaction_allocation_splits`, RPC `create_goal`, `add_goal_contribution`, `complete_goal` |
| Pencatatan terpisah & ekspor PDF/Excel | [NoteEditorPage.jsx](../src/pages/notes/NoteEditorPage.jsx#L304), [NoteDetailPage.jsx](../src/pages/notes/NoteDetailPage.jsx#L145), [noteService.js](../src/services/noteService.js#L304) | `saveFinancialNote`, `exportFinancialNoteToFile` (`jsPDF` / `XLSX`) | `financial_notes`, `financial_note_items`, `categories` |
| Tempat Sampah 30 hari & Undo | [TrashPage.jsx](../src/pages/trash/TrashPage.jsx#L57), [trashService.js](../src/services/trashService.js#L29), [DeleteConfirmModal.jsx](../src/components/ui/DeleteConfirmModal.jsx#L19) | `purgeExpiredTrash`, `restoreTrashItem`, `softDeletePocket`, `hardDeletePocket` | 6 tabel (`deleted_at`), RPC `purge_expired_trash`, `empty_user_trash`, `soft_delete_transaction`, `restore_transaction`, `hard_delete_trashed_transaction` |
| Format angka desimal 2 digit & input tanggal | [formatters.js](../src/utils/formatters.js#L71), [pocketOptions.js](../src/constants/pocketOptions.js#L132), [src/index.css](../src/index.css#L421) | `toCents`, `roundCurrency`, `formatCurrency`, `parseCurrencyInput`, `formatThousandInput` | Kolom `numeric(14,2)` |
| Kompresi foto profil & hapus akun permanen | [imageCompressor.js](../src/utils/imageCompressor.js#L46), [settingsService.js](../src/services/settingsService.js#L16), [DeleteAccountModal.jsx](../src/components/settings/DeleteAccountModal.jsx#L7), [SettingsPage.jsx](../src/pages/settings/SettingsPage.jsx#L190) | `compressImageFile`, `uploadUserAvatar`, `deleteMyAccount` | Bucket `avatars` (limit 2 MB), `profiles`, RPC `delete_my_account`, trigger `trg_cleanup_user_public_data` |
| Logo, tema, PWA, caching & hosting | [BrandLogo.jsx](../src/components/common/BrandLogo.jsx#L17), [ThemeContext.jsx](../src/context/ThemeContext.jsx#L57), [vite.config.js](../vite.config.js#L13), [vercel.json](../vercel.json#L2), [index.html](../index.html#L1) | `VitePWA`, `useRegisterSW`, `usePwaInstall` | `profiles.theme` (untuk tema) |

---

## 5. Glosarium Singkat (Ramah Pemula)

1. **Context (`AuthContext`, `ThemeContext`, `FeedbackContext`, `TourContext`):** Wadah state global di React agar data (mis. sesi user atau tema) bisa dibaca komponen mana pun tanpa mengirim props berlapis-lapis. Contoh: [AuthContext.jsx:14](../src/context/AuthContext.jsx#L14).
2. **Custom Hook (`useAuth`, `useTheme`, `useFeedback`, `useTour`, `usePwaInstall`):** Fungsi awalan `use` yang membungkus state/efek agar mudah dipakai ulang. Contoh: [usePwaInstall.js:31](../src/components/pwa/usePwaInstall.js#L31).
3. **RPC (Remote Procedure Call):** Fungsi SQL di dalam PostgreSQL Supabase yang dipanggil dari frontend (`supabase.rpc(...)`) untuk menjalankan beberapa perubahan saldo sekaligus secara *atomik* (semua sukses atau batal). Contoh: `create_transaction` ([transactionService.js:243](../src/services/transactionService.js#L243)).
4. **RLS (Row Level Security):** Aturan keamanan di database yang memastikan setiap user hanya bisa membaca/mengubah baris miliknya sendiri (`auth.uid() = user_id`). Contoh: [schema.sql:341](../supabase/schema.sql#L341).
5. **Soft Delete (`deleted_at`):** Menghapus data secara aman dengan mengisi penanda waktu `deleted_at` (bukan menghapus baris fisik), sehingga item masuk Tempat Sampah 30 hari dan masih bisa dipulihkan. Contoh: [trashService.js:249](../src/services/trashService.js#L249).
6. **Cascade Delete & Foreign Key (`NO ACTION`):** `CASCADE` menghapus baris anak otomatis saat induk dihapus; `NO ACTION` sengaja menahan hapus jika masih dirujuk tabel lain (mis. transaksi ke kantong) — itulah sebabnya penghapusan akun memakai urutan anak → induk di `cleanup_user_public_data` ([20261227_cleanup_user_before_delete.sql:10](../supabase/migrations/20261227_cleanup_user_before_delete.sql#L10)).
7. **Trigger Database:** Fungsi PostgreSQL yang otomatis berjalan ketika baris tabel berubah atau dihapus. Contoh: `trg_sync_goals_on_allocation_change` ([20261226_update_pocket_opening_balance.sql:35](../supabase/migrations/20261226_update_pocket_opening_balance.sql#L35)).
8. **ResizeObserver & `visualViewport`:** API browser yang mendeteksi perubahan ukuran elemen/layar secara presisi (mis. saat address bar tablet menyusut) supaya `<canvas>` Three.js dan overlay panduan tidak terpotong. Contoh: [LandingCanvas.jsx:132](../src/features/landing/components/LandingCanvas.jsx#L132).
9. **Service Worker / PWA (`vite-plugin-pwa`):** Skrip latar di browser yang menyimpan aset inti aplikasi agar FinTrack bisa dipasang ke layar utama HP dan memuat lebih cepat, sambil menjaga API Supabase tetap `NetworkOnly`. Contoh: [vite.config.js:18](../vite.config.js#L18).
10. **Debounce:** Teknik menunda pemanggilan API sampai user berhenti mengetik beberapa ratus milidetik (400ms pada cek username di [RegisterPage.jsx:131](../src/pages/auth/RegisterPage.jsx#L131)) agar server tidak dibanjiri request.
