
import base64
import os
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
os.environ.setdefault("YOLO_CONFIG_DIR", str(BASE_DIR / ".ultralytics"))

import cv2
from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename

# YOLO
from ultralytics import YOLO


# Flask Configuration
app = Flask(__name__)

UPLOAD_FOLDER = BASE_DIR / "uploads"

app.config["UPLOAD_FOLDER"] = str(UPLOAD_FOLDER)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0

UPLOAD_FOLDER.mkdir(exist_ok=True)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

# Load Multi-Object YOLO Model (5 classes: Plastic, Paper, Metal, Glass, Organic)
MODEL_PATH = BASE_DIR / "models" / "yolo11s-waste-5cls-best.pt"

CLASS_COLORS = {
    "Plastic": (235, 99, 37),   # Vivid blue
    "Paper": (22, 163, 74),     # Eco green
    "Metal": (20, 118, 217),    # Warm orange
    "Glass": (168, 85, 247),    # Purple/magenta
    "Organic": (45, 130, 30),   # Deep organic green
}
DEFAULT_BOX_COLOR = (106, 163, 22)

model = None

if MODEL_PATH.exists():
    try:
        model = YOLO(str(MODEL_PATH))
        print(f"YOLO model loaded successfully from {MODEL_PATH.name}!")
    except Exception as e:
        print("Model loading error:", e)
else:
    print("Model file not found. Upload prediction is disabled.")


def _filter_nested_boxes(detections, ios_threshold=0.80):
    """Drop lower-confidence boxes nearly contained inside a higher-confidence box."""
    kept = []
    for det in sorted(detections, key=lambda d: d["confidence"], reverse=True):
        x1, y1, x2, y2 = det["bbox"]
        area = max(1, (x2 - x1) * (y2 - y1))
        duplicate = False
        for prev in kept:
            px1, py1, px2, py2 = prev["bbox"]
            ix1 = max(x1, px1)
            iy1 = max(y1, py1)
            ix2 = min(x2, px2)
            iy2 = min(y2, py2)
            if ix2 > ix1 and iy2 > iy1:
                inter = (ix2 - ix1) * (iy2 - iy1)
                prev_area = max(1, (px2 - px1) * (py2 - py1))
                if inter / min(area, prev_area) >= ios_threshold:
                    duplicate = True
                    break
        if not duplicate:
            kept.append(det)
    return kept


# Check File Extension
def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


# Home Page
@app.route("/")
def home():
    return render_template("index.html")


# About Page
@app.route("/about")
def about():
    return render_template("about.html")


# Services Page
@app.route("/service")
@app.route("/services")
def service():
    return render_template("services.html")


# Contact Page
@app.route("/contact")
def contact():
    return render_template("contact.html")


# Garbage Classification
@app.route("/predict", methods=["POST"])
def predict():

    if model is None:
        return jsonify({
            "success": False,
            "error": "YOLO model is not loaded. Check models/yolov8n-waste-12cls-best.pt."
        }), 503

    if "image" not in request.files:
        return jsonify({
            "success": False,
            "error": "No image uploaded."
        }), 400

    file = request.files["image"]

    if file.filename == "":
        return jsonify({
            "success": False,
            "error": "Please select an image."
        }), 400

    if not allowed_file(file.filename):
        return jsonify({
            "success": False,
            "error": "Only JPG, JPEG, PNG and WEBP images are allowed."
        }), 400

    safe_name = secure_filename(file.filename) or "capture.jpg"
    filename = f"{uuid.uuid4().hex[:8]}_{safe_name}"

    filepath = UPLOAD_FOLDER / filename

    file.save(str(filepath))

    try:

        # Read Image
        image = cv2.imread(str(filepath))

        if image is None:
            return jsonify({
                "success": False,
                "error": "Invalid image file."
            }), 400

        # Multi-Object YOLO Detection (agnostic_nms suppresses cross-class duplicates on one object)
        results = model.predict(
            source=image,
            conf=0.25,
            iou=0.50,
            agnostic_nms=True,
            max_det=50,
            verbose=False,
        )

        result = results[0]
        img_h, img_w = image.shape[:2]

        raw_detections = []
        for box in result.boxes:
            class_id = int(box.cls[0])
            confidence = float(box.conf[0])
            class_name = model.names[class_id]

            x1, y1, x2, y2 = [int(round(v)) for v in box.xyxy[0].tolist()]
            x1 = max(0, min(img_w - 1, x1))
            y1 = max(0, min(img_h - 1, y1))
            x2 = max(0, min(img_w - 1, x2))
            y2 = max(0, min(img_h - 1, y2))

            if x2 > x1 and y2 > y1:
                raw_detections.append({
                    "class": class_name,
                    "confidence": confidence,
                    "bbox": [x1, y1, x2, y2],
                })

        filtered_detections = _filter_nested_boxes(raw_detections, ios_threshold=0.80)

        predictions = []
        category_counts = {}
        annotated = image.copy()
        font_scale = max(0.5, min(0.9, min(img_w, img_h) / 900.0))
        thickness = max(2, int(round(min(img_w, img_h) / 450.0)))

        for det in filtered_detections:
            class_name = det["class"]
            confidence = det["confidence"]
            x1, y1, x2, y2 = det["bbox"]
            color = CLASS_COLORS.get(class_name, DEFAULT_BOX_COLOR)
            label_text = f"{class_name} {confidence * 100:.1f}%"

            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, thickness)
            (tw, th), baseline = cv2.getTextSize(
                label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness
            )
            pad_y = th + baseline + 8
            ly2 = y1 if y1 - pad_y >= 0 else min(img_h, y1 + pad_y)
            ly1 = max(0, ly2 - pad_y)
            cv2.rectangle(
                annotated,
                (x1, ly1),
                (min(img_w, x1 + tw + 10), ly2),
                color,
                cv2.FILLED,
            )
            cv2.putText(
                annotated,
                label_text,
                (x1 + 5, ly2 - 4 - baseline // 2),
                cv2.FONT_HERSHEY_SIMPLEX,
                font_scale,
                (255, 255, 255),
                thickness,
                cv2.LINE_AA,
            )

            category_counts[class_name] = category_counts.get(class_name, 0) + 1
            predictions.append({
                "class": class_name,
                "confidence": round(confidence * 100, 2),
                "bbox": [x1, y1, x2, y2],
            })

        ok, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 90])
        annotated_image = (
            f"data:image/jpeg;base64,{base64.b64encode(buffer.tobytes()).decode('ascii')}"
            if ok
            else None
        )

        return jsonify({
            "success": True,
            "total_detections": len(predictions),
            "detected_categories": list(category_counts.keys()),
            "category_counts": category_counts,
            "all_predictions": predictions,
            "annotated_image": annotated_image,
        })

    except Exception as e:

        print("Prediction Error:", e)

        return jsonify({
            "success": False,
            "error": "Prediction failed. Please try another image."
        }), 500

    finally:
        if filepath.exists():
            filepath.unlink()


# Error Handling
@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "success": False,
        "error": "Image size must be below 10 MB."
    }), 413


# Run Flask Application
if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True,
        use_reloader=False,
    )
