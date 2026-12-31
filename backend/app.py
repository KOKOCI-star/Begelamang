# =========================================================
# BEGELAMANG
# Sistem Rekomendasi Wisata Berdasarkan Klasifikasi Gambar
# =========================================================

# =========================================================
# 1. IMPORT LIBRARY
# =========================================================

import os
import json
import threading

import numpy as np

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

from tensorflow.keras.models import load_model
from tensorflow.keras.utils import img_to_array
from tensorflow.keras.applications.resnet import preprocess_input

from PIL import Image, ImageOps, UnidentifiedImageError


# =========================================================
# 2. KONFIGURASI DIREKTORI
# =========================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

MODEL_DIR = os.path.join(
    BASE_DIR,
    "artifacts",
    "image"
)

DATA_DIR = os.path.join(
    BASE_DIR,
    "data"
)

FRONTEND_DIR = os.path.abspath(
    os.path.join(
        BASE_DIR,
        "..",
        "frontend",
        "dist"
    )
)

CLASS_PATH = os.path.join(
    MODEL_DIR,
    "class_names.json"
)

CONFIG_PATH = os.path.join(
    MODEL_DIR,
    "image_config.json"
)

DESTINATION_PATH = os.path.join(
    DATA_DIR,
    "destinations.json"
)


# =========================================================
# 3. INISIALISASI FLASK
# =========================================================

app = Flask(
    __name__,
    static_folder=FRONTEND_DIR,
    static_url_path=""
)

# Mengizinkan komunikasi dengan React saat development
CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173"
            ]
        }
    }
)

# Batas request termasuk informasi multipart
app.config["MAX_CONTENT_LENGTH"] = 9 * 1024 * 1024

# Batas ukuran file gambar
MAX_IMAGE_SIZE = 8 * 1024 * 1024

# Batas resolusi gambar
MAX_IMAGE_PIXELS = 24_000_000


# =========================================================
# 4. MEMBACA FILE JSON
# =========================================================

def read_json(file_path):

    with open(file_path, "r", encoding="utf-8-sig") as file:

        data = json.load(file)

    return data


# =========================================================
# 5. LOAD KONFIGURASI MODEL
# =========================================================

class_names = read_json(CLASS_PATH)

image_config = read_json(CONFIG_PATH)

IMG_SIZE = tuple(image_config["img_size"])

MODEL_NAME = image_config["selected_model"]


CATEGORY_NAMES = image_config["theme"]


print("=" * 50)
print("BEGELAMANG - IMAGE CLASSIFICATION")
print("=" * 50)

print("Model        :", MODEL_NAME)
print("Image Size   :", IMG_SIZE)
print("Class Names  :", class_names)
print("Total Class  :", len(class_names))

print("=" * 50)


# =========================================================
# 6. LOAD MODEL
# =========================================================

MODEL_FILES = {
    "resnet101": "resnet101_image_classifier.keras",
    "vgg16": "vgg16_image_classifier.keras"
}
DEFAULT_MODEL = MODEL_NAME.split("_")[0]
if MODEL_FILES.get(DEFAULT_MODEL) != MODEL_NAME:
    raise ValueError("Konfigurasi model tidak dikenali.")

# Hanya file dari daftar ini yang boleh dimuat. Gunakan ulang setelah dimuat.
models = {}
prediction_lock = threading.Lock()


def get_model(key):
    if key not in models:
        path = os.path.join(MODEL_DIR, MODEL_FILES[key])
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        print("Memuat", key)
        models[key] = load_model(path, compile=False)
    return models[key]


print("Model siap dipilih. Bobot dimuat saat prediksi pertama.")
print("=" * 50)


# =========================================================
# 7. PREPROCESSING GAMBAR
# =========================================================

def preprocess_image(image, key=DEFAULT_MODEL):

    # Memperbaiki orientasi gambar dari kamera
    image = ImageOps.exif_transpose(image)

    # Mengubah gambar menjadi RGB
    image = image.convert("RGB")

    # Resize gambar sesuai ukuran model
    height, width = IMG_SIZE

    image = image.resize(
        (width, height),
        Image.Resampling.NEAREST
    )

    # Mengubah gambar menjadi array
    image_array = img_to_array(image)

    # Menambahkan dimensi batch
    image_array = np.expand_dims(
        image_array,
        axis=0
    )

    # Preprocessing sesuai model saat training
    if key == "resnet101":

        image_array = preprocess_input(image_array)

    # Model VGG16 milik proyek ini sudah memiliki
    # rescaling di dalam arsitektur model.

    return image_array


# =========================================================
# 8. FUNGSI KLASIFIKASI GAMBAR
# =========================================================

def classify_image(image, key=DEFAULT_MODEL):

    # Melakukan preprocessing
    image_array = preprocess_image(image, key)

    # Melakukan prediksi
    with prediction_lock:

        prediction = get_model(key).predict(
            image_array,
            verbose=0
        )[0]

    # Memastikan output model valid
    if len(prediction) != len(class_names):

        raise ValueError(
            "Jumlah output model tidak sesuai jumlah kelas."
        )

    if not np.all(np.isfinite(prediction)):

        raise ValueError(
            "Hasil prediksi tidak valid."
        )

    # Mengambil index dengan nilai tertinggi
    predicted_index = int(np.argmax(prediction))

    # Mengambil nama kelas
    predicted_class = class_names[predicted_index]

    # Mengambil nilai confidence
    confidence = float(prediction[predicted_index])

    # Menyimpan skor seluruh kelas
    scores = {}

    for i in range(len(class_names)):

        scores[class_names[i]] = float(prediction[i])

    # Mengurutkan hasil prediksi
    sorted_index = np.argsort(prediction)[::-1]

    predictions = []

    for index in sorted_index:

        label = class_names[index]

        result = {
            "label": label,
            "category": CATEGORY_NAMES[label],
            "confidence": float(prediction[index]),
            "percentage": round(
                float(prediction[index]) * 100,
                2
            )
        }

        predictions.append(result)

    # Mengembalikan hasil klasifikasi
    return {
        "label": predicted_class,
        "category": CATEGORY_NAMES[predicted_class],
        "confidence": confidence,
        "percentage": round(confidence * 100, 2),
        "scores": scores,
        "predictions": predictions
    }


# =========================================================
# 9. MEMBACA DATA DESTINASI
# =========================================================

def load_destinations():

    destinations = read_json(DESTINATION_PATH)

    if not isinstance(destinations, list):

        raise ValueError(
            "Format destinations.json harus berupa list."
        )

    return destinations


# =========================================================
# 10. SISTEM REKOMENDASI WISATA
# =========================================================

def recommend(predicted_class):

    destinations = load_destinations()

    recommendations = []

    alternatives = []

    # Mencari destinasi dengan kategori yang sama
    for destination in destinations:

        if destination["category"] == predicted_class:

            recommendations.append(destination)

    # Penanganan khusus kategori glacier
    if predicted_class == "glacier" and not recommendations:

        for destination in destinations:

            if destination["category"] == "mountain":

                alternatives.append(destination)

    return {
        "recommendations": recommendations,
        "alternatives": alternatives
    }


# =========================================================
# 11. ROUTE HALAMAN UTAMA
# =========================================================

@app.route("/", methods=["GET"])
def home():

    index_file = os.path.join(
        FRONTEND_DIR,
        "index.html"
    )

    # Menampilkan website React setelah npm run build
    if os.path.exists(index_file):

        return send_from_directory(
            FRONTEND_DIR,
            "index.html"
        )

    # Response jika frontend belum di-build
    return jsonify({
        "status": "success",
        "message": "Begelamang API berhasil dijalankan",
        "model": MODEL_NAME,
        "total_classes": len(class_names)
    })


# =========================================================
# 12. API STATUS SERVER
# =========================================================

@app.route("/api/health", methods=["GET"])
def health():

    return jsonify({
        "status": "success",
        "message": "Server aktif",
        "model_loaded": bool(models),
        "loaded_models": list(models),
        "model": MODEL_NAME,
        "image_size": IMG_SIZE,
        "total_classes": len(class_names)
    })


# =========================================================
# 13. API INFORMASI MODEL
# =========================================================

@app.route("/api/model", methods=["GET"])
def model_info():

    return jsonify({
        "status": "success",
        "model_name": MODEL_NAME,
        "default_model": DEFAULT_MODEL,
        "available_models": [key for key, filename in MODEL_FILES.items()
                             if os.path.isfile(os.path.join(MODEL_DIR, filename))],
        "experiment": image_config.get("experiment"),
        "image_size": IMG_SIZE,
        "classes": class_names,
        "categories": CATEGORY_NAMES,
        "total_classes": len(class_names)
    })


# =========================================================
# 14. API SEMUA DESTINASI
# =========================================================

@app.route("/api/destinations", methods=["GET"])
def get_destinations():

    try:

        destinations = load_destinations()

        return jsonify(destinations)

    except (OSError, ValueError):

        app.logger.exception(
            "Gagal membaca data destinasi"
        )

        return jsonify({
            "status": "error",
            "error": "Data destinasi tidak dapat dibaca."
        }), 500


# =========================================================
# 15. API DESTINASI BERDASARKAN KATEGORI
# =========================================================

@app.route(
    "/api/destinations/<category>",
    methods=["GET"]
)
def get_destinations_by_category(category):

    try:

        category = category.lower()

        if category not in class_names:

            return jsonify({
                "status": "error",
                "error": "Kategori tidak ditemukan."
            }), 404

        result = recommend(category)

        return jsonify({
            "status": "success",
            "label": category,
            "category": CATEGORY_NAMES[category],
            "total": len(result["recommendations"]),
            "recommendations": result["recommendations"],
            "alternatives": result["alternatives"]
        })

    except (OSError, ValueError, KeyError, TypeError):

        app.logger.exception(
            "Gagal mengambil rekomendasi"
        )

        return jsonify({
            "status": "error",
            "error": "Data rekomendasi tidak dapat dibaca."
        }), 500


# =========================================================
# 16. API PREDIKSI GAMBAR
# =========================================================

@app.route("/api/predict", methods=["POST"])
def predict():
    key = request.form.get("model", DEFAULT_MODEL).strip().lower()
    if key not in MODEL_FILES:
        return jsonify({"error": "Pilih VGG16 atau ResNet101."}), 400
    if not os.path.isfile(os.path.join(MODEL_DIR, MODEL_FILES[key])):
        return jsonify({"error": f"File model {key} belum tersedia."}), 503


    # Memastikan gambar dikirim
    if "image" not in request.files:

        return jsonify({
            "status": "error",
            "error": "Silakan unggah gambar terlebih dahulu."
        }), 400

    file = request.files["image"]

    # Memastikan nama file tersedia
    if file.filename == "":

        return jsonify({
            "status": "error",
            "error": "Tidak ada gambar yang dipilih."
        }), 400

    # Memeriksa ukuran file
    file.stream.seek(0, os.SEEK_END)

    file_size = file.stream.tell()

    file.stream.seek(0)

    if file_size > MAX_IMAGE_SIZE:

        return jsonify({
            "status": "error",
            "error": "Ukuran gambar maksimal 8 MB."
        }), 413

    # =====================================================
    # VALIDASI GAMBAR
    # =====================================================

    try:

        with Image.open(
            file.stream,
            formats=["JPEG", "PNG", "WEBP"]
        ) as uploaded_image:

            # Memeriksa resolusi gambar
            if (
                uploaded_image.width * uploaded_image.height
                > MAX_IMAGE_PIXELS
            ):

                return jsonify({
                    "status": "error",
                    "error": "Resolusi gambar maksimal 24 megapiksel."
                }), 400

            uploaded_image.load()

            image = uploaded_image.copy()

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        Image.DecompressionBombError
    ):

        return jsonify({
            "status": "error",
            "error": "Gunakan gambar JPG, PNG, atau WEBP yang valid."
        }), 400

    # =====================================================
    # PROSES KLASIFIKASI DAN REKOMENDASI
    # =====================================================

    try:

        # Melakukan klasifikasi gambar
        classification = classify_image(image, key)

        predicted_class = classification["label"]

        # Mengambil rekomendasi wisata
        result = recommend(predicted_class)

        recommendations = result["recommendations"]

        alternatives = result["alternatives"]

        # Menentukan pesan hasil
        if recommendations:

            message = (
                "Rekomendasi wisata berhasil ditemukan."
            )

        elif alternatives:

            message = (
                "Kategori yang terdeteksi belum tersedia "
                "di katalog Lombok. Berikut alternatif wisata "
                "pegunungan."
            )

        else:

            message = (
                "Belum ada destinasi yang sesuai "
                "dengan kategori foto."
            )

        # Menampilkan hasil pada terminal
        print("=" * 50)

        print(
            "Prediksi       :",
            predicted_class
        )

        print(
            "Kategori       :",
            classification["category"]
        )

        print(
            "Confidence     :",
            classification["percentage"],
            "%"
        )

        print(
            "Rekomendasi    :",
            len(recommendations)
        )

        print("=" * 50)

        # Mengirim hasil ke React
        return jsonify({
            "status": "success",

            "message": message,

            "model": key,

            "label": classification["label"],

            "category": classification["category"],

            "confidence": classification["confidence"],

            "percentage": classification["percentage"],

            "scores": classification["scores"],

            "predictions": classification["predictions"],

            "total_recommendations": len(recommendations),

            "recommendations": recommendations,

            "alternatives": alternatives
        })

    except Exception:

        app.logger.exception(
            "Terjadi kesalahan saat melakukan prediksi"
        )

        return jsonify({
            "status": "error",
            "error": (
                "Prediksi gagal. Periksa model dan "
                "data destinasi pada terminal Flask."
            )
        }), 500


# =========================================================
# 17. ERROR HANDLING
# =========================================================

@app.errorhandler(413)
def file_too_large(error):

    return jsonify({
        "status": "error",
        "error": "Ukuran gambar maksimal 8 MB."
    }), 413


@app.errorhandler(404)
def not_found(error):

    return jsonify({
        "status": "error",
        "error": "Halaman atau endpoint tidak ditemukan."
    }), 404


@app.errorhandler(500)
def internal_error(error):

    return jsonify({
        "status": "error",
        "error": "Terjadi kesalahan pada server."
    }), 500


# =========================================================
# 18. MENJALANKAN SERVER
# =========================================================

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )