# Begelamang Identifikasi Jenis Wisata Berdasarkan Foto Unggahan Pengguna

**Repository:** [https://github.com/KOKOCI-star/Begelamang](https://github.com/KOKOCI-star/Begelamang)  
**Live Demo:** `[Masukkan URL Live Demo di sini setelah deploy]`

---

## 1. Deskripsi Proyek

**Begelamang** adalah aplikasi web berbasis *Deep Learning* yang mengklasifikasikan foto pemandangan unggahan pengguna ke dalam **6 kategori visual**, lalu memetakannya ke tema wisata untuk memberikan rekomendasi destinasi yang relevan.

### Konsep Kerja Sistem
1. Pengguna mengunggah foto pemandangan (format JPG/PNG/WEBP) melalui antarmuka web React.
2. Backend Flask memproses gambar dan menjalankan inferensi menggunakan model pretrained (**ResNet101**, **VGG16**, atau **Bandingkan Keduanya**).
3. Model memprediksi salah satu dari 6 kategori visual pemandangan dan menghitung probabilitas tiap kelas.
4. Kategori visual dipetakan ke tema wisata berbahasa Indonesia, lalu rekomendasi nama tempat diambil dari katalog destinasi terkurasi (`backend/data/destinations.json`).

> **Catatan Ilmiah:** Dataset pelatihan hanya melabeli kategori visual pemandangan, bukan lokasi geografis asli foto. Oleh karena itu, klasifikasi visual oleh model AI dipisahkan secara tegas dari katalog rekomendasi destinasi.

---

## 2. Sumber & Pembersihan Dataset

Proyek ini menggunakan dataset publik **Intel Image Classification** dari Kaggle:
* **Tautan Sumber:** [Kaggle — Intel Image Classification](https://www.kaggle.com/datasets/puneet6060/intel-image-classification)
* **Jumlah Data Awal:** 14.034 gambar latih (`seg_train`), 3.000 gambar uji berlabel (`seg_test`), dan 7.301 gambar tanpa label (`seg_pred`, khusus untuk uji demo inferensi).
* **Audit & Pembersihan Data (*Better Preprocessing*):**
  * Menghapus **3 gambar** data latih yang identik dengan data uji (*data leakage* pada piksel asli).
  * Menghapus **20 baris** gambar dengan piksel identik namun memiliki label kelas berbeda (konflik label).
  * Menghapus **5 duplikat** intra-train.
  * **Total Data Latih Bersih:** **14.006 gambar**, dibagi 80:20 menjadi **11.208 gambar training** dan **2.798 gambar validasi** (`shuffle=False` pada validasi dan test).

### Pemetaan 6 Kelas Visual ke Tema Wisata

| Indeks | Kelas Dataset | Tema Wisata |
| :---: | :--- | :--- |
| 0 | `buildings` | Arsitektur |
| 1 | `forest` | Hutan |
| 2 | `glacier` | Gletser |
| 3 | `mountain` | Pegunungan |
| 4 | `sea` | Bahari |
| 5 | `street` | Jelajah kota |

---

## 3. Deskripsi Model Deep Learning

Proyek membandingkan **dua arsitektur pretrained ImageNet** dengan ukuran input seragam `224 x 224` piksel (RGB) dan `class_mode='categorical'` (6 kelas):

1. **VGG16 (Pretrained ImageNet):** Menggunakan blok konvolusi berurutan berukuran $3 \times 3$ sebagai *feature extractor* dengan *classification head* untuk 6 kelas pemandangan.
2. **ResNet101 (Pretrained ImageNet):** Menggunakan *residual connections* (*skip connections*) untuk melatih jaringan yang jauh lebih dalam secara stabil tanpa masalah *vanishing gradient*, lengkap dengan preprocessing resmi `resnet.preprocess_input`.

**Strategi Pelatihan & Peningkatan Performa:**
* Pembersihan kebocoran data dan konflik label sebelum *splitting*.
* Penggunaan `EarlyStopping` untuk mencegah *overfitting*.
* Eksplorasi *transfer learning* dan *fine-tuning* serta penyimpanan artefak model (`.keras`) yang diverifikasi ulang memakai `np.testing.assert_allclose`.

---

## 4. Hasil Evaluasi & Analisis Performa

> *Lengkapi angka di tabel bawah sesuai output aktual `log_eksperimen.csv` dan evaluasi test set dari `notebooks/Begelamang_MOD.ipynb`.*

| Model / Eksperimen | Test Accuracy | Precision (Macro) | Recall (Macro) | F1-Score (Macro) |
| :--- | :---: | :---: | :---: | :---: |
| **VGG16** | `[Isi %]` | `[Isi %]` | `[Isi %]` | `[Isi %]` |
| **ResNet101** | `[Isi %]` | `[Isi %]` | `[Isi %]` | `[Isi %]` |

### Visualisasi Evaluasi
*(Simpan gambar grafik kurva loss/accuracy dan confusion matrix dari Colab ke folder `docs/` lalu tampilkan di sini)*

```markdown
![Kurva Training & Validasi](docs/kurva_training.png)
![Confusion Matrix](docs/confusion_matrix.png)
```

### Ringkasan Analisis
* `[Tuliskan model mana yang memperoleh performa terbaik pada test set dan alasannya.]`
* `[Tuliskan kelas mana yang paling akurat dan kelas mana yang paling sering tertukar pada confusion matrix, misalnya antara glacier dan mountain atau buildings dan street.]`

---

## 5. Struktur Proyek

```text
Begelamang/
├── backend/
│   ├── artifacts/image/        # class_names.json, image_config.json, log_eksperimen.csv, & file *.keras (lokal)
│   ├── data/
│   │   └── destinations.json   # Katalog rekomendasi destinasi wisata
│   └── app.py                  # REST API Flask
├── frontend/                   # Dashboard React + Vite (Spatial UI & Glassmorphism)
│   ├── src/
│   │   ├── App.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── notebooks/
│   └── Begelamang_MOD.ipynb    # Notebook pelatihan & evaluasi Google Colab
├── .gitignore
├── pdm.lock
├── pyproject.toml              # Manajemen dependensi Python (PDM)
└── README.md
```

---

## 6. Langkah Instalasi & Menjalankan Secara Lokal

### Prasyarat
* Python 3.10 atau 3.11 + **PDM**
* Node.js (v18+) & npm

### 1. Clone Repository
```bash
git clone https://github.com/KOKOCI-star/Begelamang.git
cd Begelamang
```

### 2. Siapkan Bobot Model (`.keras`)
Karena ukuran file bobot model melebihi batas unggah GitHub, unduh `vgg16_image_classifier.keras` dan `resnet101_image_classifier.keras` dari:
* `[Masukkan tautan unduhan Hugging Face / GitHub Releases di sini]`

Ekstrak atau letakkan kedua file `.keras` tersebut (bersama `class_names.json`, `image_config.json`, dan `log_eksperimen.csv`) ke dalam folder:
```text
backend/artifacts/image/
```

### 3. Jalankan Backend Flask (Terminal 1)
Dari folder root `Begelamang`:
```bash
pdm install
pdm run python backend/app.py
```
Backend berjalan di `http://127.0.0.1:5000` (cek status di `http://127.0.0.1:5000/api/health`).

### 4. Jalankan Frontend React (Terminal 2)
```bash
cd frontend
npm install
npm run dev
```
Buka dashboard di browser melalui `http://localhost:5173`.

---

## 7. Endpoint API Utama

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Mengecek status server Flask dan ketersediaan file model `.keras`. |
| `GET` | `/api/overview` | Mengambil metadata konfigurasi, daftar kelas, dan tabel `log_eksperimen.csv`. |
| `POST` | `/api/predict` | Menerima unggahan gambar (`image`) dan mode (`resnet101`, `vgg16`, atau `compare`), mengembalikan probabilitas 6 kelas beserta rekomendasi destinasi. |
