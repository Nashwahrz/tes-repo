# System Requirement & QA Specification — Modul Motor (`ecom-hayati`)

**Peran Penyusun:** Senior Software Analyst & Senior Quality Assurance  
**Fokus Modul:** `fe/ecom-hayati/src/features/motor` & integrasi Backend Laravel  
**Tanggal:** 15 Desember 2026

---

## 1. Ringkasan Sistem & Tech Stack

Dokumen ini mendefinisikan kebutuhan fungsional, non-fungsional, pemetaan integrasi Backend–Frontend, serta rencana pengujian (QA Test Plan) untuk **Modul Motor** pada sistem `ecom-hayati`.

### 1.1 Tech Stack Terverifikasi

| Layer           | Teknologi            | Versi                                | Keterangan                                                 |
| --------------- | -------------------- | ------------------------------------ | ---------------------------------------------------------- |
| **Backend**     | PHP                  | `8.2.34` (NTS Visual C++ 2019 x64)   | CLI & Web runtime                                          |
| **Backend**     | Laravel Framework    | `11.57.0`                            | REST API, Sanctum Auth, RBAC (`menu.access`, `permission`) |
| **Frontend**    | React                | `19.3.0`                             | UI Library (`fe/ecom-hayati`)                              |
| **Frontend**    | React DOM            | `19.3.0`                             | Rendering DOM                                              |
| **Frontend**    | React Router DOM     | `7.18.5`                             | Routing & URL Query State (`?tab=...&mode=...`)            |
| **Frontend**    | TanStack React Query | `5.105.0`                            | Server state & caching                                     |
| **HTTP Client** | Axios                | Custom instance (`src/api/axios.js`) | Bearer token & Blob download                               |

---

## 2. Arsitektur & Struktur Modul Motor

Modul motor pada frontend berpusat di `fe/ecom-hayati/src/features/motor/components/MotorPanel.jsx` dengan 4 tab utama yang dikontrol melalui query parameter `?tab=`:

1. **Daftar Motor** (`?tab=daftar-motor` → `MotorCatalogTab.jsx`)
2. **Harga Motor** (`?tab=harga-motor` → `MotorPriceTab.jsx`)
3. **Riwayat Perubahan Harga** (`?tab=riwayat-perubahan-harga` → `MotorPriceChangeTab.jsx`)
4. **Motor Unit** (`?tab=motor-unit` → `MotorUnitTab.jsx`) — memiliki 6 sub-mode (`?mode=`):
   - `units` — **Daftar Unit** (`MotorUnitTable.jsx`)
   - `stocks` — **Rekap Stok** (`MotorStockTable.jsx`, `MotorStockSummary.jsx`)
   - `distribute` — **Distribusi Unit** (`MotorDistributePanel.jsx`)
   - `history-distribusi` — **Riwayat Distribusi** (`MotorDistributionTable.jsx`)
   - `history-import` — **Riwayat Import** (`MotorImportHistoryTable.jsx`)
   - `logs` — **Log Aktivitas** (`MotorUnitLogPanel.jsx`)

---

## 3. Pemetaan Integrasi Backend & Frontend

Seluruh endpoint di bawah ini adalah endpoint Backend (`be/routes/api.php`) yang **benar-benar dipanggil oleh Frontend modul motor (`fe/ecom-hayati/src/features/motor`)**, berada di dalam middleware `auth:sanctum`.

### 3.1 Master Katalog Motor (`/api/motors`)

- **Middleware Group:** `menu.access:motors`
- **Controller:** `MotorController`
- **Frontend API:** `src/api/motors.js`

| Method | Endpoint             | Permission      | Fungsi FE                       | Keterangan                                                        |
| ------ | -------------------- | --------------- | ------------------------------- | ----------------------------------------------------------------- |
| `GET`  | `/api/motors`        | `motors.lihat`  | `getMotorsPage`, `getAllMotors` | List master motor (paginasi & search, serta opsi dropdown/filter) |
| `POST` | `/api/motors/import` | `motors.tambah` | `importMotors`                  | Import master katalog motor dari file UTC                         |
| `GET`  | `/api/motors/export` | `motors.lihat`  | `exportMotors`                  | Export data master motor ke `.xlsx`                               |

---

### 3.2 Master Harga Motor & Perubahan Harga (`/api/motor-prices`)

- **Controller:** `MotorPriceController`
- **Frontend API:** `src/api/motorPrices.js`

| Method | Endpoint                                         | Permission                          | Fungsi FE                  | Keterangan                                                              |
| ------ | ------------------------------------------------ | ----------------------------------- | -------------------------- | ----------------------------------------------------------------------- |
| `GET`  | `/api/motor-prices`                              | `motors.lihat,motor-prices.lihat`   | `getMotorPricesPage`       | List harga motor (filter `search`, `status`, `per_page`)                |
| `GET`  | `/api/motor-prices/aktif`                        | `motors.lihat,motor-prices.lihat`   | `getMotorPricesAktifPage`  | List harga motor aktif (untuk modal perubahan harga & pilih harga unit) |
| `POST` | `/api/motor-prices`                              | `motors.tambah,motor-prices.tambah` | `createMotorPrice`         | Tambah harga motor baru                                                 |
| `POST` | `/api/motor-prices/import`                       | `motors.tambah,motor-prices.tambah` | `importMotorPrice`         | Import harga motor dari `.xlsx` / `.xls`                                |
| `GET`  | `/api/motor-prices/export`                       | `motors.lihat,motor-prices.lihat`   | `exportMotorPrices`        | Export harga motor ke `.xlsx`                                           |
| `GET`  | `/api/motor-prices/perubahan-harga`              | `motor-price-changes.lihat`         | `getMotorChangePricesPage` | List pengajuan perubahan harga                                          |
| `POST` | `/api/motor-prices/perubahan-harga`              | `motor-price-changes.tambah`        | `updateMotorPriceNew`      | Ajukan perubahan harga motor                                            |
| `POST` | `/api/motor-prices/perubahan-harga/{id}/approve` | `motor-price-changes.approve`       | `ApproveMotorPriceNew`     | Setujui pengajuan perubahan harga                                       |
| `POST` | `/api/motor-prices/perubahan-harga/{id}/reject`  | `motor-price-changes.approve`       | `RejectMotorPriceNew`      | Tolak pengajuan perubahan harga                                         |

---

### 3.3 Stok Motor (`/api/motor-stocks`)

- **Controller:** `MotorStockController`
- **Frontend API:** `src/api/motorStocks.js`

| Method | Endpoint                 | Permission                        | Fungsi FE            | Keterangan                                        |
| ------ | ------------------------ | --------------------------------- | -------------------- | ------------------------------------------------- |
| `GET`  | `/api/motor-stocks`      | `motors.lihat,motor-stocks.lihat` | `getMotorStocksPage` | Rekap stok per model & dealer + `summary` agregat |
| `GET`  | `/api/motor-stocks/{id}` | `motors.lihat,motor-stocks.lihat` | `getMotorStock`      | Detail stok beserta daftar unit terkait           |

---

### 3.4 Unit Fisik, Distribusi, Retur & Shipping List (`/api/motor-units`)

- **Controller:** `MotorUnitController`
- **Frontend API:** `src/api/motorUnits.js`

| Method | Endpoint                                             | Permission                                            | Fungsi FE                       | Keterangan                                                         |
| ------ | ---------------------------------------------------- | ----------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------ |
| `GET`  | `/api/motor-units`                                   | `motor-units.lihat`                                   | `getMotorUnitsPage`             | Daftar unit fisik (`search`, `status`, `dealer_id`)                |
| `GET`  | `/api/motor-units/{id}`                              | `motor-units.lihat`                                   | `getMotorUnit`                  | Detail unit fisik + riwayat pergerakan                             |
| `POST` | `/api/motor-units`                                   | `motor-units.tambah`                                  | `createMotorUnit`               | Input manual unit fisik baru                                       |
| `POST` | `/api/motor-units/import`                            | `motor-units.tambah`                                  | `importMotorUnits`              | Import shipping list (`.sl`, `.xlsx`, `.xls`)                      |
| `GET`  | `/api/motor-units/export`                            | `motor-units.lihat`                                   | `exportMotorUnits`              | Export daftar unit ke `.xlsx`                                      |
| `GET`  | `/api/motor-units/shipping-lists`                    | `motor-units.shipping-lists`                          | `getHistoryImportMotors`        | Riwayat import shipping list                                       |
| `GET`  | `/api/motor-units/logs`                              | `motor-units.logs`                                    | `getMotorUnitLogs`              | Log aktivitas seluruh unit motor                                   |
| `POST` | `/api/motor-units/distribute`                        | `motor-units.distribute`                              | `distributeMotorUnits`          | Distribusi batch unit dari Main Dealer ke Dealer                   |
| `GET`  | `/api/motor-units/distributions`                     | `motor-units.distribute-lihat`                        | `getHistoryDistribusiMotors`    | Riwayat transaksi distribusi per batch                             |
| `GET`  | `/api/motor-units/distributions/{batchCode}`         | `motor-units.distribute-lihat,motor-units.konfirmasi` | `getHistoryDistributeUnit`      | Detail unit dalam batch distribusi                                 |
| `GET`  | `/api/motor-units/distributions/{batchCode}/pdf`     | `motor-units.distribute-pdf`                          | `downloadDistributionPdf`       | Download PDF laporan/surat jalan distribusi                        |
| `POST` | `/api/motor-units/distributions/{batchCode}/confirm` | `motor-units.konfirmasi-datang`                       | `confirmDistributionMotorUnits` | Konfirmasi penerimaan (`ACC`) / retur (`RETURN`) unit distribusi   |
| `GET`  | `/api/motor-units/returns/{batchCode}`               | `motor-units.retur-lihat`                             | `getReturnBatchDetail`          | Detail unit retur pada batch                                       |
| `POST` | `/api/motor-units/returns/{batchCode}/confirm`       | `motor-units.konfirmasi-rusak`                        | `confirmMotorUnitReturns`       | Konfirmasi terima retur (`ACC`) / tolak retur (`REJECT`) per batch |

---

## 3A. Spesifikasi RBAC (Role-Based Access Control) & Mapping Rute

Berdasarkan `RoleSeeder.php`, `RoleMenuSeeder.php`, `RolePermissionSeeder.php`, dan `dashboardAccess.js`, sistem memiliki **6 Role**: `Super Admin`, `Owner`, `Kacab`, `ADH`, `ME`, dan `Kasir`.

### 3A.1 Matriks Akses Role terhadap Menu & Tab Motor

| Role            | Menu `daftar-motor` (`/motor`) | Tab Daftar Motor             | Tab Harga Motor                               | Tab Perubahan Harga                            | Tab Motor Unit (Sub-mode yang Tampil)                                                |
| --------------- | ------------------------------ | ---------------------------- | --------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Super Admin** | Ya                             | Ya (Lihat, Import, Export)   | Ya (Lihat, Tambah, Perubahan, Import, Export) | Ya (Lihat saja; **tidak bisa Approve/Reject**) | Ya (`units`, `stocks`, `distribute`, `history-distribusi`, `history-import`, `logs`) |
| **Owner**       | Ya                             | Ya (Lihat, Export)           | Ya (Lihat, Export)                            | Ya (Lihat, **Approve / Reject**)               | Tidak tampil                                                                         |
| **Kacab**       | Ya                             | Tidak                        | Tidak                                         | Tidak                                          | Ya (`units`, `stocks`, `history-distribusi` + Konfirmasi Datang / Retur)             |
| **ME**          | Ya                             | Tidak                        | Tidak                                         | Tidak                                          | Ya (`units`, `stocks`)                                                               |
| **ADH**         | Ya _(di seeder)_               | Tidak _(0 permission motor)_ | Tidak                                         | Tidak                                          | Tidak _(0 permission motor)_                                                         |
| **Kasir**       | Tidak                          | Tidak                        | Tidak                                         | Tidak                                          | Tidak                                                                                |

> **Temuan QA (Gap RBAC):**
>
> 1. **Separation of Duties:** `Super Admin` hanya dapat mengajukan perubahan harga (`motor-price-changes.tambah`), sedangkan persetujuan (`motor-price-changes.approve`) hanya dimiliki oleh **Owner**.
> 2. **Menu `ADH`:** Di `RoleMenuSeeder.php`, `ADH` memiliki menu `daftar-motor`, tetapi di `RolePermissionSeeder.php` `ADH` tidak memiliki permission modul motor sama sekali. Jika membuka `/motor`, seluruh tab akan kosong.
> 3. **Bug Duplikat Key di FE (`dashboardAccess.js`):** Properti `exportUnit` didefinisikan dua kali di `canMotor` (baris 74 `can('motor-units.lihat')` tertimpa baris 80 `can('motor-prices.lihat') || can('motors.lihat')`). Akibatnya, hak export unit di FE keliru mengikuti izin harga/katalog motor.

### 3A.2 Matriks Pembatasan Akses API per Role (Khusus Endpoint yang Dipakai Frontend Motor)

Semua endpoint di bawah ini wajib melewati `auth:sanctum` dan middleware `permission:*`.

| Kelompok API        | Endpoint                                                         | Permission Wajib                                | Role yang Diizinkan (`200 OK`)                               | Role Ditolak (`403 Forbidden`)               |
| ------------------- | ---------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------- |
| **Master Motor**    | `GET /api/motors`, `GET /api/motors/export`                      | `motors.lihat`                                  | `Super Admin`, `Owner`                                       | `Kacab`, `ADH`, `ME`, `Kasir`                |
| **Master Motor**    | `POST /api/motors/import`                                        | `motors.tambah`                                 | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Harga Motor**     | `GET /api/motor-prices`, `/aktif`, `/export`                     | `motors.lihat` / `motor-prices.lihat`           | `Super Admin`, `Owner`                                       | `Kacab`, `ADH`, `ME`, `Kasir`                |
| **Harga Motor**     | `POST /api/motor-prices`, `POST /api/motor-prices/import`        | `motors.tambah` / `motor-prices.tambah`         | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Perubahan Harga** | `GET /api/motor-prices/perubahan-harga`                          | `motor-price-changes.lihat`                     | `Super Admin`, `Owner`                                       | `Kacab`, `ADH`, `ME`, `Kasir`                |
| **Perubahan Harga** | `POST /api/motor-prices/perubahan-harga`                         | `motor-price-changes.tambah`                    | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Perubahan Harga** | `POST /api/motor-prices/perubahan-harga/{id}/approve`, `/reject` | `motor-price-changes.approve`                   | `Owner`                                                      | `Super Admin`, `Kacab`, `ADH`, `ME`, `Kasir` |
| **Stok Motor**      | `GET /api/motor-stocks`, `GET /api/motor-stocks/{id}`            | `motors.lihat` / `motor-stocks.lihat`           | `Super Admin`, `Owner` _(via `motors.lihat`)_, `Kacab`, `ME` | `ADH`, `Kasir`                               |
| **Motor Unit**      | `GET /api/motor-units`, `/{id}`, `/export`                       | `motor-units.lihat`                             | `Super Admin`, `Kacab`, `ME`                                 | `Owner`, `ADH`, `Kasir`                      |
| **Motor Unit**      | `POST /api/motor-units`, `POST /api/motor-units/import`          | `motor-units.tambah`                            | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Motor Unit**      | `GET /api/motor-units/shipping-lists`                            | `motor-units.shipping-lists`                    | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Motor Unit**      | `GET /api/motor-units/logs`                                      | `motor-units.logs`                              | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Distribusi**      | `POST /api/motor-units/distribute`                               | `motor-units.distribute`                        | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Distribusi**      | `GET /api/motor-units/distributions`                             | `motor-units.distribute-lihat`                  | `Super Admin`, `Kacab`                                       | `Owner`, `ADH`, `ME`, `Kasir`                |
| **Distribusi**      | `GET /api/motor-units/distributions/{batchCode}`                 | `motor-units.distribute-lihat` / `.konfirmasi`  | `Super Admin`, `Kacab`, `ME` _(via `.konfirmasi`)_           | `Owner`, `ADH`, `Kasir`                      |
| **Distribusi**      | `GET /api/motor-units/distributions/{batchCode}/pdf`             | `motor-units.distribute-pdf`                    | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |
| **Distribusi**      | `POST /api/motor-units/distributions/{batchCode}/confirm`        | `motor-units.konfirmasi-datang`                 | `Kacab`                                                      | `Super Admin`, `Owner`, `ADH`, `ME`, `Kasir` |
| **Retur Unit**      | `GET /api/motor-units/returns/{batchCode}`, `POST .../confirm`   | `motor-units.retur-lihat` / `.konfirmasi-rusak` | `Super Admin`                                                | `Owner`, `Kacab`, `ADH`, `ME`, `Kasir`       |

### 3A.3 Mapping Halaman / Tab Frontend ↔ Route FE ↔ API Backend

| Halaman / Tab / Sub-mode                 | Route Frontend (React Router)                   | API Backend yang Dipanggil                                                                                                                                                                                                                                                                               |
| ---------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shell Dashboard (Inisialisasi Akses)** | `/motor`                                        | `GET /api/role-menus/user-menus`, `GET /api/role-permissions/user-permissions`, `GET /api/dealers`                                                                                                                                                                                                       |
| **Tab: Daftar Motor**                    | `/motor?tab=daftar-motor`                       | `GET /api/motors`, `POST /api/motors/import`, `GET /api/motors/export`                                                                                                                                                                                                                                   |
| **Tab: Harga Motor**                     | `/motor?tab=harga-motor`                        | `GET /api/motor-prices`, `GET /api/motors`, `GET /api/motor-prices/aktif`, `POST /api/motor-prices`, `POST /api/motor-prices/perubahan-harga`, `POST /api/motor-prices/import`, `GET /api/motor-prices/export`                                                                                           |
| **Tab: Riwayat Perubahan Harga**         | `/motor?tab=riwayat-perubahan-harga`            | `GET /api/motor-prices/perubahan-harga`, `POST /api/motor-prices/perubahan-harga/{id}/approve`, `POST /api/motor-prices/perubahan-harga/{id}/reject`                                                                                                                                                     |
| **Tab: Motor Unit → Daftar Unit**        | `/motor?tab=motor-unit&mode=units`              | `GET /api/motor-units`, `GET /api/motor-units/{id}`, `GET /api/motors`, `GET /api/motor-prices/aktif`, `GET /api/dealers`, `POST /api/motor-units`, `POST /api/motor-units/import`, `GET /api/motor-units/export`                                                                                        |
| **Tab: Motor Unit → Rekap Stok**         | `/motor?tab=motor-unit&mode=stocks`             | `GET /api/motor-stocks`, `GET /api/motor-stocks/{id}`, `GET /api/dealers`                                                                                                                                                                                                                                |
| **Tab: Motor Unit → Distribusi Unit**    | `/motor?tab=motor-unit&mode=distribute`         | `GET /api/motor-stocks`, `GET /api/dealers`, `POST /api/motor-units/distribute`                                                                                                                                                                                                                          |
| **Tab: Motor Unit → Riwayat Distribusi** | `/motor?tab=motor-unit&mode=history-distribusi` | `GET /api/motor-units/distributions`, `GET /api/motor-units/distributions/{batchCode}`, `GET /api/motor-units/distributions/{batchCode}/pdf`, `POST /api/motor-units/distributions/{batchCode}/confirm`, `GET /api/motor-units/returns/{batchCode}`, `POST /api/motor-units/returns/{batchCode}/confirm` |
| **Tab: Motor Unit → Riwayat Import**     | `/motor?tab=motor-unit&mode=history-import`     | `GET /api/motor-units/shipping-lists`                                                                                                                                                                                                                                                                    |
| **Tab: Motor Unit → Log Aktivitas**      | `/motor?tab=motor-unit&mode=logs`               | `GET /api/motor-units/logs`                                                                                                                                                                                                                                                                              |

### 3A.4 Matriks Akses CRUD & Aksi Frontend per Role (`✅` = Bisa, `-` = Tidak Bisa)

#### A. Fitur Katalog, Harga, Stok & Unit (Sesuai UI Frontend)

| Tab / Fitur Frontend | Aksi di Frontend                             | Super Admin | Owner                     | Kacab | ME  | ADH | Kasir |
| -------------------- | -------------------------------------------- | ----------- | ------------------------- | ----- | --- | --- | ----- |
| **Daftar Motor**     | **Create** (Import UTC)                      | ✅          | -                         | -     | -   | -   | -     |
|                      | **Read** (List, Detail, Export)              | ✅          | ✅                        | -     | -   | -   | -     |
| **Harga Motor**      | **Create** (Tambah Manual & Import Excel)    | ✅          | -                         | -     | -   | -   | -     |
|                      | **Read** (List, Detail, Export Excel)        | ✅          | ✅                        | -     | -   | -   | -     |
| **Perubahan Harga**  | **Create** (Ajukan Perubahan Harga)          | ✅          | -                         | -     | -   | -   | -     |
|                      | **Read** (List & Detail Perbandingan)        | ✅          | ✅                        | -     | -   | -   | -     |
|                      | **Approve / Reject** Pengajuan               | -           | ✅                        | -     | -   | -   | -     |
| **Rekap Stok**       | **Read** (Summary, List, Detail Stok)        | ✅          | ✅ _(via `motors.lihat`)_ | ✅    | ✅  | -   | -     |
| **Daftar Unit**      | **Create** (Tambah Manual & Import SL/Excel) | ✅          | -                         | -     | -   | -   | -     |
|                      | **Read** (List, Detail, Export Excel)        | ✅          | -                         | ✅    | ✅  | -   | -     |

#### B. Aksi Operasional Distribusi, Retur, Import & Log (Sesuai UI Frontend)

| Sub-mode Frontend      | Aksi di Frontend                       | Super Admin | Owner | Kacab | ME  | ADH | Kasir |
| ---------------------- | -------------------------------------- | ----------- | ----- | ----- | --- | --- | ----- |
| **Distribusi Unit**    | **Create** (Kirim Batch Distribusi)    | ✅          | -     | -     | -   | -   | -     |
| **Riwayat Distribusi** | **Read** (List & Detail Batch)         | ✅          | -     | ✅    | -   | -   | -     |
|                        | **Download PDF** Surat Jalan Batch     | ✅          | -     | -     | -   | -   | -     |
|                        | **Konfirmasi Datang (`ACC`) / Retur**  | -           | -     | ✅    | -   | -   | -     |
|                        | **Konfirmasi / Tolak Unit Retur**      | ✅          | -     | -     | -   | -   | -     |
| **Riwayat Import**     | **Read** (List & Detail Shipping List) | ✅          | -     | -     | -   | -   | -     |
| **Log Aktivitas**      | **Read** (Log Aktivitas Unit Motor)    | ✅          | -     | -     | -   | -   | -     |

---

## 4. Functional Requirements (FR)

### FR-01: Master Katalog Motor (`MotorCatalogTab`)

- **FR-01.1:** Sistem menampilkan daftar master motor berpaginasi (`per_page = 10`) berisi `market_name`, `item_code`, `type_description`, `color_code`, `color_description`, `class`, dan periode (`start_date` s/d `end_date` / `Aktif`).
- **FR-01.2:** Pencarian real-time (debounced) berdasarkan kata kunci pada tabel motor.
- **FR-01.3:** Pengguna dengan izin `importMotor` dapat mengimpor data katalog melalui berkas UTC (`.utc`) dan mengunduh template UTC (`downloadMotorUtcTemplate`).
- **FR-01.4:** Pengguna dengan izin `exportMotor` dapat mengekspor data katalog (mengikuti filter pencarian) ke `.xlsx`.
- **FR-01.5:** Pengguna dapat melihat detail lengkap motor melalui `DetailModal`.

### FR-02: Master Harga Motor (`MotorPriceTab`)

- **FR-02.1:** Sistem menampilkan daftar harga motor dengan filter pencarian (`item_code`, tipe, nama pasar) dan filter status (`Semua Status`, `Aktif`=`1`, `Non Aktif`=`0`).
- **FR-02.2:** Perhitungan OTR tampil otomatis:
  - `OTR Hitam = harga_kosong + bbn_tnkb_hitam`
  - `OTR Merah = harga_kosong + bbn_tnkb_merah`
- **FR-02.3:** Tambah Harga (`MotorPriceFormModal`):
  - `item_code` wajib, maks. 6 karakter, otomatis uppercase.
  - `tahun_produksi` wajib, integer `2000–2100`.
  - `harga_kosong`, `bbn_tnkb_hitam`, `bbn_tnkb_merah` wajib, numerik `>= 0`.
- **FR-02.4:** Pengguna dapat mengimpor harga via Excel (`.xlsx`/`.xls`, maks. 2MB) dengan template `template_harga_motor.xlsx`, serta mengekspor data harga ke Excel.

### FR-03: Pengajuan & Approval Perubahan Harga (`MotorPriceChangeTab`)

- **FR-03.1:** Pengguna dengan izin `createPerubahanHarga` dapat memilih `item_code`, melihat seluruh tahun produksi harga aktif, mengubah nominal yang diinginkan, dan mengajukan perubahan harga (`POST /motor-prices/perubahan-harga`).
- **FR-03.2:** Validasi FE menolak submit apabila belum ada nominal yang berubah dari nilai asal atau ada field nominal yang kosong.
- **FR-03.3:** Tab menampilkan badge jumlah pengajuan `PENDING` (`pendingPriceChangeCount`) dan banner pengingat di dalam tab dengan tombol cepat _"Lihat yang Menunggu"_.
- **FR-03.4:** Tabel menampilkan perbandingan **Harga Lama vs Harga Baru** (penekanan visual jika berubah) untuk `Harga Kosong`, `BBN Hitam`, `BBN Merah`, pengaju, waktu, dan status (`PENDING`, `APPROVED`, `REJECTED`).
- **FR-03.5:** Approver (`approvePerubahanHarga`) dapat menyetujui atau menolak pengajuan berstatus `PENDING` dengan catatan opsional (maks. 500 karakter).

### FR-04: Daftar Unit Fisik (`MotorUnitTab` — mode `units`)

- **FR-04.1:** Menampilkan unit fisik motor dengan status:
  - `AVAILABLE` (Tersedia), `RESERVED` (Dipesan), `IN_TRANSIT` (Dalam Pengiriman), `SOLD` (Terjual), `DAMAGED` (Rusak).
- **FR-04.2:** Mendukung pencarian, filter status unit, filter dealer/lokasi (jika user memiliki akses > 1 dealer), filter `market_name`, filter `color_description`, dan sorting `tgl_surat_jalan` (`desc` → `asc` → reset).
- **FR-04.3:** Input Manual Unit (`MotorUnitFormModal`):
  - `item_code` wajib (maks. 6 karakter), `motor_price_id` wajib, `dealer_id` opsional/sesuai akses, `nomor_rangka` wajib & unik (maks. 50 karakter), `nomor_mesin` wajib & unik (maks. 50 karakter), `catatan` maks. 500 karakter.
- **FR-04.4:** Import unit via shipping list (`.sl`, `.xlsx`, `.xls`) dan Export daftar unit ke `.xlsx`.

### FR-05: Rekap Stok (`MotorUnitTab` — mode `stocks`)

- **FR-05.1:** Menampilkan 5 kartu ringkasan stok (`MotorStockSummary`): `Stok Tersedia`, `Dalam Proses`, `Total Stok Gudang`, `Stok Rusak`, dan `Terjual` (beserta label periode penjualan jika tersedia).
- **FR-05.2:** Menampilkan tabel rekap stok per `item_code` dan `dealer`.
- **FR-05.3:** Dari modal detail stok (`MotorStockDetailModal`), pengguna dapat melompat langsung ke daftar unit (`handleJumpToUnitsFromStock`) dengan filter `item_code` dan `dealer_id` otomatis terisi.

### FR-06: Distribusi Unit & Konfirmasi/Retur (`distribute` & `history-distribusi`)

- **FR-06.1:** Main Dealer dapat mendistribusikan unit berstatus `AVAILABLE` ke satu atau lebih Dealer tujuan (`MotorDistributePanel`) dengan validasi kuantitas tidak melebihi stok tersedia di Main Dealer.
- **FR-06.2:** Riwayat Distribusi menampilkan per batch (`batch_code`), dealer tujuan, total unit, status pengiriman, dan waktu distribusi.
- **FR-06.3:** Pengguna berwenang dapat mengunduh PDF Surat Jalan / Laporan Distribusi per batch.
- **FR-06.4:** Dealer tujuan (`confirmDistribution` / `returnDistribution`) dapat melakukan cek & konfirmasi penerimaan per unit (`ACC` atau `RETURN` dengan **alasan return wajib diisi**).
- **FR-06.5:** Main Dealer (`confirmReturns` / `rejectReturns`) dapat memproses unit retur pada batch berstatus menunggu konfirmasi retur (`ACC` terima retur atau `REJECT` tolak retur dengan **alasan penolakan wajib diisi**).

### FR-07: Riwayat Import & Log Aktivitas (`history-import` & `logs`)

- **FR-07.1:** Menampilkan riwayat unggahan shipping list dengan status `PENDING`, `PROCESSED`, `PARTIAL`, `FAILED`, total baris, jumlah berhasil, jumlah gagal, nama pengunggah, dan detail error/informasi.
- **FR-07.2:** Menampilkan log aktivitas unit motor (`MotorUnitLogPanel` embedded) untuk audit trail.

---

## 5. Non-Functional Requirements (NFR) & Observasi Teknis

### 5.1 Keamanan & RBAC

- Seluruh endpoint wajib terautentikasi via `auth:sanctum`.
- Setiap aksi UI di FE dikontrol melalui prop `can` yang selaras dengan middleware `permission:*` di BE. Tombol yang tidak diizinkan tidak dirender di UI, dan akses langsung ke API tanpa izin wajib mengembalikan `403 Forbidden`.

### 5.2 Performa & UX

- Pencarian tabel menggunakan debounce (`useDebouncedEffect`) untuk mencegah spam request ke server.
- Pagination default `per_page = 10` pada seluruh tabel utama.
- Operasi download file (`export`, `pdf`) menggunakan `responseType: 'blob'` dengan pembersihan `URL.revokeObjectURL`.

### 5.3 Observasi / Technical Debt yang Perlu Diperhatikan QA & Dev

1. **Client-side Filtering pada `MotorUnitTab`:** Saat `marketFilter`, `colorFilter`, atau `tglSort` aktif pada mode `units`, FE melakukan fetch seluruh halaman (`per_page: 100` secara paralel) lalu memfilter/sort di client. **Risiko QA:** Jika jumlah unit mencapai ribuan, proses ini akan lambat dan membebani memory browser. Disarankan di masa depan memindahkan filter `market_name`, `color`, dan `sort_tgl_surat_jalan` ke query parameter backend.
2. **Inkonsistensi Penamaan Prop Permission:** Di `MotorPanel.jsx` dikirim `importHistory`, sedangkan di `MotorUnitTab.jsx` default prop menggunakan `historyImportMotor` (meski sudah ada fallback `can.historyImportMotor ?? can.importHistory`). Perlu dipastikan konsisten saat pengujian RBAC.

---

## 6. QA Test Plan & Skenario Pengujian

### 6.1 Test Cases — Daftar Motor & Harga Motor

| ID            | Modul           | Skenario                                                                             | Tipe              | Expected Result                                                                                                   |
| ------------- | --------------- | ------------------------------------------------------------------------------------ | ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| **TC-MTR-01** | Daftar Motor    | Buka tab Daftar Motor dengan role berizin `motors.lihat`                             | Positive          | Tabel katalog tampil (max 10/halaman), kolom No, Nama Pasar, Tipe, Warna, Kelas, Periode tampil benar             |
| **TC-MTR-02** | Daftar Motor    | Import file `.utc` valid & format salah (`.txt`/`.jpg`)                              | Positive/Negative | File `.utc` valid berhasil memproses & memunculkan `NewBadge`; file format salah ditolak dengan pesan error jelas |
| **TC-MTR-03** | Daftar Motor    | Export Excel dengan & tanpa kata kunci search                                        | Positive          | File `.xlsx` terunduh dan isi sesuai filter pencarian                                                             |
| **TC-PRC-01** | Harga Motor     | Tambah harga baru dengan `item_code` valid, tahun `2025`, nominal `>= 0`             | Positive          | OTR Hitam & Merah terhitung otomatis, data tersimpan & muncul di tabel                                            |
| **TC-PRC-02** | Harga Motor     | Tambah harga dengan tahun `< 2000` atau `> 2100`, atau nominal negatif/kosong        | Negative          | Validasi form menahan submit dan menampilkan pesan error per field                                                |
| **TC-PRC-03** | Harga Motor     | Filter status `Aktif` (`1`) dan `Non Aktif` (`0`) + tombol Clear filter              | Positive          | Data terfilter sesuai status; klik tombol clear mengembalikan ke `Semua Status`                                   |
| **TC-PCH-01** | Perubahan Harga | Submit pengajuan perubahan harga tanpa mengubah nominal apa pun                      | Negative          | Sistem menolak submit dengan pesan `"Belum ada perubahan harga pada tahun mana pun."`                             |
| **TC-PCH-02** | Perubahan Harga | Submit perubahan harga valid, lalu Approve oleh user berizin `approvePerubahanHarga` | Positive          | Status berubah `PENDING` → `APPROVED`, harga aktif di Master Harga terupdate, `pendingCount` berkurang            |
| **TC-PCH-03** | Perubahan Harga | Reject pengajuan `PENDING` dengan catatan alasan                                     | Positive          | Status berubah `REJECTED`, harga aktif tidak berubah                                                              |

### 6.2 Test Cases — Motor Unit, Stok, Distribusi & Retur

| ID             | Modul            | Skenario                                                                                          | Tipe              | Expected Result                                                                                     |
| -------------- | ---------------- | ------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| **TC-UNT-01**  | Daftar Unit      | Input manual unit dengan `nomor_rangka` atau `nomor_mesin` yang sudah ada                         | Negative          | BE mengembalikan error `422`, toast/form error menampilkan duplikasi                                |
| **TC-UNT-02**  | Daftar Unit      | Filter kombinasi: `status=AVAILABLE` + `dealer_id` + `marketFilter` + `tglSort=desc`              | Edge              | Daftar unit terfilter akurat dan terurut berdasarkan `tgl_surat_jalan` terbaru (null di akhir)      |
| **TC-UNT-03**  | Daftar Unit      | Import shipping list (`.sl`/`.xlsx`) berisi sebagian baris valid & sebagian duplikat              | Edge              | Status di Riwayat Import tercatat `PARTIAL`, `success_count` & `failed_count` akurat                |
| **TC-STK-01**  | Rekap Stok       | Verifikasi angka `Total Stok Gudang` = `Stok Tersedia` + `Dalam Proses`                           | Positive          | Nilai kartu summary dan baris tabel konsisten dengan jumlah unit fisik per status                   |
| **TC-STK-02**  | Rekap Stok       | Klik "Lihat Unit" dari `MotorStockDetailModal`                                                    | Positive          | Berpindah ke mode `units` dengan filter `item_code` dan `dealer_id` otomatis terisi                 |
| **TC-DST-01**  | Distribusi       | Main Dealer mendistribusikan unit melebihi `stok_tersedia`                                        | Negative          | Validasi mencegah distribusi melebihi stok tersedia                                                 |
| **TC-DST-02**  | Distribusi       | Distribusi valid ke Dealer Cabang                                                                 | Positive          | Batch terbentuk dengan `batch_code`, status unit menjadi `IN_TRANSIT`, muncul di Riwayat Distribusi |
| **TC-DST-03**  | Konfirmasi Batch | Dealer tujuan memilih `RETURN` pada 1 unit tanpa mengisi alasan return                            | Negative          | Submit ditahan dengan pesan `"Harap isi alasan return untuk setiap unit yang dipilih Return."`      |
| **TC-DST-04**  | Konfirmasi Batch | Dealer tujuan `ACC` sebagian unit dan `RETURN` sebagian unit dengan alasan                        | Positive          | Unit `ACC` menjadi `AVAILABLE` di dealer tujuan; unit `RETURN` masuk alur retur                     |
| **TC-RET-01**  | Konfirmasi Retur | Main Dealer memproses batch retur (`ACC` terima retur / `REJECT` tolak retur dengan alasan wajib) | Positive/Negative | Jika `REJECT` tanpa alasan wajib ditahan; jika valid, status stok rusak/retur terupdate             |
| **TC-RBAC-01** | Keamanan         | Login sebagai user Dealer Cabang (tanpa `distributeUnit` & `approvePerubahanHarga`)               | Security          | Tab/aksi distribusi & approve tidak tampil di UI; hit langsung ke API mengembalikan HTTP `403`      |

---

## 7. Definition of Done (Acceptance Criteria QA)

1. Seluruh skenario **Positive**, **Negative**, dan **RBAC** pada Section 6 lulus tanpa error console/network `500`.
2. Konsistensi data terjaga antara **Unit Fisik**, **Rekap Stok**, **Batch Distribusi**, dan **Log Pergerakan Unit**.
3. Semua fitur Export (`.xlsx`) dan Surat Jalan Distribusi (`.pdf`) dapat diunduh dan dibuka dengan format yang valid.
