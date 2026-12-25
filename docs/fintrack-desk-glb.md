# Spesifikasi Teknis `fintrack-desk.glb`

> Diperbarui: `2026-12-25` · Blender `5.3.1`

## File & Ekspor
- **File `.glb`:** `public/models/fintrack-desk.glb` (`C:\Users\pasar\Fintrack Project\public\models\fintrack-desk.glb`)
- **File sumber `.blend`:** `C:\Users\pasar\Fintrack-Blender\fintrack-desk.blend`
- **Ukuran `.glb`:** **`260.64 KB`** (`266.896` bytes)
- **Kompresi:** Tanpa Draco / Meshopt *(sudah sangat ringan & optimal untuk PWA offline tanpa WASM decoder)*
- **Objek diekspor:** `37` objek (`Hero_Desk` + `Hero_Character`, termasuk `Char_Armature` dan Empty `DeskLamp_LightOrigin`, `DeskLamp_LightTarget`). `Camera` dan `Light` tidak diekspor.
- **Konfigurasi glTF:** `GLB`, `+Y-Up`, `export_texcoords`, `export_normals`, `export_materials='EXPORT'`, `export_skins=True`, `export_animations=True`, `export_animation_mode='NLA_TRACKS'`, `export_force_sampling=True`, `export_nla_strips=True`.

## Geometri & Verifikasi Napak
- **Total scene diekspor:** `4.146` vertex · **`7.910` triangles**
- **Titik napak frame 1:** `Desk_Leg_01..04`, `Desk_Chair_Base`, `Char_Shoe_L`, `Char_Shoe_R` = **`0.000`** · `Hero_Mug` = **`0.7400`** (di atas `Desk_Top` `0.7400`).

## Armature & Animasi (`30 fps`, `0` constraint)
- **Armature:** `Char_Armature` (`21` tulang)
- **Daftar tulang:** `Root`, `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Shoulder.L`, `UpperArm.L`, `Forearm.L`, `Hand.L`, `Shoulder.R`, `UpperArm.R`, `Forearm.R`, `Hand.R`, `Thigh.L`, `Shin.L`, `Foot.L`, `Thigh.R`, `Shin.R`, `Foot.R`, **`Prop_Mug`** *(parent dari `Hero_Mug`, `Coffee_Liquid` parent `Hero_Mug`)*

| Clip Animasi (NLA Track) | Frame | Durasi (`30 fps`) | Tipe |
|---|---:|---:|---|
| **`Typing`** | `1–90` | `2.97 dtk` (`~3.0 s`) | Loop (`frame 1 == 90`), `Prop_Mug` diam di meja |
| **`DrinkCoffee`** | `1–135` | `4.47 dtk` (`~4.5 s`) | One-shot (awal/akhir = pose dasar `Typing`) |

## Koordinat Konversi Blender `(x, y, z)` → Three.js Y-Up `(x, z, -y)`

### Lampu Meja (`DeskLamp_LightOrigin` & `DeskLamp_LightTarget` — node Empty di `.glb`)
- **`DeskLamp_LightOrigin`:** `(−0.3664, 1.1129, −0.0643)` *(Blender: `(-0.3664, 0.0643, 1.1129)`)*
- **`DeskLamp_LightTarget`:** `(−0.1128, 0.7400, 0.0301)` *(Blender: `(-0.1128, -0.0301, 0.7400)`)*
- **Vektor arah sinar (unit):** `(0.5504, −0.8094, 0.2050)`
- **Jarak `origin → target`:** `0.4608 m`

### Layar Laptop (`Laptop_Screen`)
- **Pusat:** `(−0.1634, 0.8564, −0.1128)` *(Blender: `(-0.1634, 0.1128, 0.8564)`)*
- **Ukuran (W × H):** `0.298 × 0.181 m`
- **Normal luar:** `(0.1651, 0.3090, 0.9366)` *(Blender: `(0.1651, -0.9366, 0.3090)`)*
- **UV Map (`UVMap`):** `U: 0.0–1.0`, `V: 0.0–1.0` (penuh menghadap depan, siap untuk `CanvasTexture` / tekstur grafik FinTrack `512×512`)

### Rekomendasi Kamera *Over-the-Shoulder* (Three.js Y-Up)
- **Posisi kamera:** `(0.9500, 1.5400, 1.4800)` *(3/4 belakang-kanan agak tinggi, bersih dari kepala & kap lampu)*
- **Target kamera:** `(−0.0500, 0.8700, 0.0000)`

## Daftar Nama Mesh & Material Utama

| Grup | Mesh | Material |
|---|---|---|
| Meja | `Desk_Top` | `Mat_Desk_Top` |
| Meja | `Desk_Frame`, `Desk_Leg_01`–`04` | `Mat_Desk_Legs` |
| Laptop | `Laptop_Base` | `Mat_Laptop_Body`, `Mat_Laptop_Keys` |
| Laptop | `Laptop_Lid` | `Mat_Laptop_Body` |
| Laptop | `Laptop_Screen` | `Mat_Laptop_Screen` |
| Lampu | `DeskLamp_Base`, `DeskLamp_Arm` | `Mat_Lamp_Body` |
| Lampu | `DeskLamp_Shade` | `Mat_Lamp_Body`, `Mat_Lamp_Inner` |
| Lampu | `DeskLamp_Bulb` | `Mat_Lamp_Bulb` |
| Kopi | `Hero_Mug` *(parent: `Prop_Mug`)* | `Mat_Mug` |
| Kopi | `Coffee_Liquid` *(parent: `Hero_Mug`)* | `Mat_Coffee_Liquid` |
| Tanaman | `Plant_Pot`, `Plant_Soil`, `Plant_Leaves` | `Mat_Plant_Pot`, `Mat_Plant_Soil`, `Mat_Plant_Leaves` |
| Kursi | `Desk_Chair_Base` | `Mat_Chair_Frame` |
| Kursi | `Desk_Chair_Seat`, `Desk_Chair_Back` | `Mat_Chair_Fabric` |
| Karakter | `Char_Torso` | `Mat_Char_Shirt` |
| Karakter | `Char_Arm_L`, `Char_Arm_R` | `Mat_Char_Shirt`, `Mat_Char_Skin` |
| Karakter | `Char_Pelvis`, `Char_Leg_L`, `Char_Leg_R` | `Mat_Char_Pants` |
| Karakter | `Char_Shoe_L`, `Char_Shoe_R` | `Mat_Char_Shoe`, `Mat_Char_Sole` |
| Karakter | `Char_Neck`, `Char_Head`, `Char_Hand_L`, `Char_Hand_R` | `Mat_Char_Skin` |
| Karakter | `Char_Hair` | `Mat_Char_Hair` |

## Catatan Integrasi Three.js
- Gunakan `DeskLamp_LightOrigin` dan `DeskLamp_LightTarget` dari scene glTF untuk memasang `SpotLight` hangat lurus di **Dark Mode**, dipadukan emissive pada `Mat_Lamp_Bulb`.
- Efek uap kopi (di atas `Coffee_Liquid`), *shadow catcher* lantai, dan tekstur grafik/UI hidup pada `Laptop_Screen` dibuat prosedural di Three.js.
- Cross-fade antara `Typing` (loop) dan `DrinkCoffee` (one-shot) melalui `AnimationMixer` aman karena frame `1` & `135` `DrinkCoffee` identik dengan pose dasar `Typing`.
