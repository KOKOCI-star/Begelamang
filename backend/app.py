import json
import threading
from pathlib import Path

import numpy as np
from flask import Flask, request, send_from_directory
from PIL import Image, ImageOps, UnidentifiedImageError

BASE = Path(__file__).resolve().parent
DIST = BASE.parent / "frontend" / "dist"
ART = BASE / "artifacts" / "image"
app = Flask(__name__, static_folder=str(DIST / "assets"), static_url_path="/assets")
app.config["MAX_CONTENT_LENGTH"] = 9 * 1024 * 1024
lock = threading.Lock()
classifier = None


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


@app.get("/")
def home():
    return send_from_directory(DIST, "index.html")


@app.get("/island.svg")
def island():
    return send_from_directory(DIST, "island.svg")


@app.get("/api/destinations")
def destinations():
    return read_json(BASE / "data" / "destinations.json")


def load_classifier():
    global classifier
    if classifier is None:
        config = read_json(ART / "image_config.json")
        labels = read_json(ART / "class_names.json")
        name = config["selected_model"]
        if name not in ("resnet101_image_classifier.keras", "vgg16_image_classifier.keras"):
            raise ValueError("Model tidak dikenal")
        from tensorflow import keras
        model = keras.models.load_model(ART / name, compile=False)
        classifier = model, labels, config
    return classifier


@app.errorhandler(413)
def too_large(_):
    return {"error": "Ukuran foto maksimal 8 MB."}, 413


@app.post("/api/predict")
def predict():
    upload = request.files.get("image")
    if not upload:
        return {"error": "Pilih satu foto."}, 400
    if upload.stream.seek(0, 2) > 8 * 1024 * 1024:
        return too_large(None)
    upload.stream.seek(0)
    try:
        with Image.open(upload.stream, formats=["JPEG", "PNG", "WEBP"]) as raw:
            if raw.width * raw.height > 24000000:
                return {"error": "Resolusi foto maksimal 24 megapiksel."}, 400
            image = ImageOps.exif_transpose(raw).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        return {"error": "Gunakan foto JPG, PNG, atau WebP yang valid."}, 400
    try:
        with lock:
            model, labels, config = load_classifier()
            h, w = config["img_size"]
            resized = image.resize((w, h), Image.Resampling.NEAREST)
            batch = np.array(resized, dtype="float32")[None, ...]
            if config["selected_model"].startswith("resnet"):
                from tensorflow.keras.applications.resnet import preprocess_input
                batch = preprocess_input(batch)
            scores = model(batch, training=False).numpy()[0]
            if len(scores) != len(labels) or not np.isfinite(scores).all():
                raise ValueError("Output model tidak valid")
        return {"label": labels[int(np.argmax(scores))],
                "scores": dict(zip(labels, map(float, scores))),
                "model": config["selected_model"].split("_")[0]}
    except FileNotFoundError:
        return {"error": "Ekstrak Begelamang_model.zip ke folder backend terlebih dahulu."}, 503
    except Exception:
        app.logger.exception("Prediksi gagal")
        return {"error": "Model gagal dijalankan. Periksa terminal Flask."}, 503


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
