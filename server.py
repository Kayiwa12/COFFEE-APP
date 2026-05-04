# server.py
import os
import base64
import tempfile
import traceback
from flask import Flask, request, jsonify
import numpy as np
import cv2

# Load .env (python-dotenv if available, fallback parser)
try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    if os.path.exists(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    key, val = line.split("=", 1)
                    key = key.strip()
                    val = val.strip().strip('"').strip("'")
                    if key not in os.environ:
                        os.environ[key] = val
        except Exception:
            pass

# Configuration
MODEL_PORT = int(os.getenv("MODEL_PORT", os.getenv("FLASK_PORT", 5000)))
YOLO_NEW_MODEL_PATH = os.getenv("YOLO_NEW_MODEL_PATH", "").strip()
YOLO_OLD_MODEL_PATH = os.getenv("YOLO_OLD_MODEL_PATH", os.getenv("YOLO_MODEL_PATH", "best.pt")).strip()
RUST_CLASS_NAME = os.getenv("RUST_CLASS_NAME", "leaf_rust").strip()
CONF_THRESHOLD = float(os.getenv("RUST_CONF_THRESHOLD", 0.5))

# Farmer-friendly recommendation and source
RECOMMENDATION_TEXT = (
    "What to do now\n"
    "- Remove infected leaves: pick off badly infected leaves and burn or bury them away from the farm.\n"
    "- Open the canopy: prune small branches so wind and sun dry leaves faster.\n"
    "- Keep trees strong: give balanced fertilizer and small amounts of micronutrients if available.\n"
    "- Use safe treatments first: try biopesticides or friendly microbes before chemical fungicides.\n"
    "- Protect yourself: if you must spray, wear gloves, a mask, and avoid spraying on windy days.\n\n"
    "Quick checklist\n"
    "- Remove infected leaves today.\n"
    "- Prune for airflow this week.\n"
    "- Check nutrition and ask local extension about biopesticides and resistant varieties."
)
RECOMMENDATION_SOURCE = "https://bioprotectionportal.com/resources/coffee-rust-symptoms-causes-and-solutions/"

app = Flask(__name__)

# Load YOLO models
model_new = None
model_old = None
try:
    from ultralytics import YOLO

    # Load new model if provided
    if YOLO_NEW_MODEL_PATH:
        try:
            if os.path.exists(YOLO_NEW_MODEL_PATH):
                model_new = YOLO(YOLO_NEW_MODEL_PATH)
                print(f"Loaded NEW model from: {YOLO_NEW_MODEL_PATH}")
            else:
                print(f"YOLO_NEW_MODEL_PATH does not exist: {YOLO_NEW_MODEL_PATH}")
        except Exception as e:
            model_new = None
            print("Warning: failed to load NEW model:", e)
            traceback.print_exc()

    # Load old model (fallback)
    try:
        if os.path.exists(YOLO_OLD_MODEL_PATH):
            model_old = YOLO(YOLO_OLD_MODEL_PATH)
            print(f"Loaded OLD model from: {YOLO_OLD_MODEL_PATH}")
        else:
            if os.path.exists("best.pt"):
                model_old = YOLO("best.pt")
                print("Loaded OLD model from default best.pt")
            else:
                print(f"YOLO_OLD_MODEL_PATH and default best.pt do not exist: {YOLO_OLD_MODEL_PATH}")
    except Exception as e:
        model_old = None
        print("Warning: failed to load OLD model:", e)
        traceback.print_exc()

    if model_new is None and model_old is None:
        raise RuntimeError("No YOLO models loaded (both new and old failed).")
except Exception as e:
    model_new = None
    model_old = None
    print("ERROR: Could not initialize YOLO models:", e)
    traceback.print_exc()

# Build rust mapping sets
# NEW_ACCEPTED_NAMES: names from new model that correspond to rust (usually single-class)
# OLD_ACCEPTED_INDICES: indices from old model that correspond to rust (restrict old model)
NEW_ACCEPTED_NAMES = set()
OLD_ACCEPTED_INDICES = set()

def collect_rust_from_new(m):
    if m is None:
        return
    names = getattr(m, "names", None)
    if not names:
        return
    if isinstance(names, dict):
        for k, v in names.items():
            if v is None:
                continue
            name_str = str(v).strip()
            if name_str.lower() == RUST_CLASS_NAME.lower() or "rust" in name_str.lower():
                NEW_ACCEPTED_NAMES.add(name_str)
    else:
        for v in names:
            if v is None:
                continue
            name_str = str(v).strip()
            if name_str.lower() == RUST_CLASS_NAME.lower() or "rust" in name_str.lower():
                NEW_ACCEPTED_NAMES.add(name_str)

def collect_rust_index_from_old(m):
    """
    For the old model, find the exact index(es) that map to rust.
    Only those indices will be accepted from the old model.
    """
    if m is None:
        return
    names = getattr(m, "names", None)
    if not names:
        return
    if isinstance(names, dict):
        for k, v in names.items():
            if v is None:
                continue
            name_str = str(v).strip()
            if name_str.lower() == RUST_CLASS_NAME.lower() or "rust" in name_str.lower():
                try:
                    OLD_ACCEPTED_INDICES.add(int(k))
                except Exception:
                    pass
    else:
        for idx, v in enumerate(names):
            if v is None:
                continue
            name_str = str(v).strip()
            if name_str.lower() == RUST_CLASS_NAME.lower() or "rust" in name_str.lower():
                try:
                    OLD_ACCEPTED_INDICES.add(int(idx))
                except Exception:
                    pass

# Populate sets
collect_rust_from_new(model_new)
collect_rust_index_from_old(model_old)
# Also include env RUST_CLASS_NAME in NEW_ACCEPTED_NAMES for safety
if RUST_CLASS_NAME:
    NEW_ACCEPTED_NAMES.add(RUST_CLASS_NAME)

print("DEBUG: NEW_ACCEPTED_NAMES =", NEW_ACCEPTED_NAMES)
print("DEBUG: OLD_ACCEPTED_INDICES =", OLD_ACCEPTED_INDICES)

def cv2_to_base64_jpeg(img_bgr, quality=90):
    success, encoded = cv2.imencode(".jpg", img_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not success:
        raise RuntimeError("Failed to encode image to JPEG")
    return base64.b64encode(encoded.tobytes()).decode("utf-8")

def extract_detections_from_results(yolo_model, results):
    detections = []
    top_conf = 0.0
    for r in results:
        for box in r.boxes:
            # class index
            try:
                cls_idx = int(box.cls[0]) if hasattr(box.cls, "__len__") else int(box.cls)
            except Exception:
                try:
                    cls_idx = int(box.cls)
                except Exception:
                    cls_idx = None
            # confidence
            try:
                conf_val = float(box.conf[0]) if hasattr(box.conf, "__len__") else float(box.conf)
            except Exception:
                try:
                    conf_val = float(box.conf)
                except Exception:
                    conf_val = 0.0
            # bbox coords
            try:
                xyxy = box.xyxy[0].cpu().numpy().astype(int)
            except Exception:
                try:
                    xyxy = np.array(box.xyxy).astype(int).flatten()[:4]
                except Exception:
                    xyxy = None
            if xyxy is None or len(xyxy) < 4:
                continue
            x1, y1, x2, y2 = int(xyxy[0]), int(xyxy[1]), int(xyxy[2]), int(xyxy[3])
            # class name resolution
            try:
                cls_name = yolo_model.names[cls_idx] if (hasattr(yolo_model, "names") and cls_idx is not None) else str(cls_idx)
            except Exception:
                cls_name = str(cls_idx)
            detections.append({
                "class": cls_idx,
                "class_name": cls_name,
                "confidence": conf_val,
                "bbox": [x1, y1, x2, y2]
            })
            if conf_val > top_conf:
                top_conf = conf_val
    return detections, top_conf

def run_model_predict(yolo_model, image_path, predict_conf=0.001):
    if yolo_model is None:
        return {"ok": False, "error": "model not loaded", "detections": [], "top_confidence": 0.0}
    try:
        results = yolo_model.predict(image_path, conf=predict_conf, verbose=False)
        dets, top_conf = extract_detections_from_results(yolo_model, results)
        print(f"run_model_predict: found {len(dets)} boxes, top_conf={top_conf:.4f}")
        if len(dets) > 0:
            print("run_model_predict sample:", dets[:5])
        return {"ok": True, "detections": dets, "top_confidence": top_conf}
    except Exception as e:
        print("run_model_predict error:", e)
        traceback.print_exc()
        return {"ok": False, "error": str(e), "detections": [], "top_confidence": 0.0}

def is_rust_detection_from_new(d):
    """Accept if new model's class_name is in NEW_ACCEPTED_NAMES."""
    if not d:
        return False
    cls_name = str(d.get("class_name", "")).strip()
    return cls_name in NEW_ACCEPTED_NAMES

def is_rust_detection_from_old(d):
    """Accept only if old model's class index is in OLD_ACCEPTED_INDICES."""
    if not d:
        return False
    try:
        cls_idx = int(d.get("class"))
        return cls_idx in OLD_ACCEPTED_INDICES
    except Exception:
        return False

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "models": {
            "new_loaded": model_new is not None,
            "old_loaded": model_old is not None
        },
        "new_accepted_names": list(NEW_ACCEPTED_NAMES),
        "old_accepted_indices": list(OLD_ACCEPTED_INDICES)
    })

@app.route("/debug_raw", methods=["POST"])
def debug_raw():
    if "image" not in request.files:
        return jsonify({"error": "No image file uploaded under field 'image'"}), 400
    f = request.files["image"]
    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
        p = tmp.name
        f.save(p)
    try:
        res_new = run_model_predict(model_new, p, predict_conf=0.001) if model_new else {"ok": False}
        res_old = run_model_predict(model_old, p, predict_conf=0.001) if model_old else {"ok": False}
        return jsonify({"new": res_new, "old": res_old})
    finally:
        try:
            os.remove(p)
        except Exception:
            pass

@app.route("/predict", methods=["POST"])
def predict():
    if model_new is None and model_old is None:
        return jsonify({"error": "No models loaded on server"}), 500

    if "image" not in request.files:
        print("Incoming request headers:", dict(request.headers))
        print("Files keys:", list(request.files.keys()))
        print("Form keys:", list(request.form.keys()))
        return jsonify({"error": "No image file uploaded under field 'image'"}), 400

    file = request.files["image"]
    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
        tmp_path = tmp.name
        file.save(tmp_path)

    try:
        img = cv2.imread(tmp_path)
        if img is None:
            raise RuntimeError("OpenCV failed to read uploaded image")
        annotated_img = img.copy()

        # Run both models with low predict_conf to capture boxes
        new_result = run_model_predict(model_new, tmp_path, predict_conf=0.001) if model_new else {"ok": False, "detections": [], "top_confidence": 0.0}
        old_result = run_model_predict(model_old, tmp_path, predict_conf=0.001) if model_old else {"ok": False, "detections": [], "top_confidence": 0.0}

        detections_out = []

        # Process new model detections (by name)
        if new_result.get("ok"):
            for d in new_result.get("detections", []):
                if not is_rust_detection_from_new(d):
                    continue
                conf_val = d.get("confidence", 0.0)
                if conf_val < CONF_THRESHOLD:
                    continue
                x1, y1, x2, y2 = d["bbox"]
                img_h, img_w = annotated_img.shape[:2]
                diag = (img_w**2 + img_h**2) ** 0.5
                thickness = max(2, int(diag / 300))
                font_scale = max(0.7, diag / 1800)
                text_thickness = max(2, int(thickness / 1))
                color = (255, 0, 0)
                cv2.rectangle(annotated_img, (x1, y1), (x2, y2), color, thickness)
                label = f"{d.get('class_name')} {conf_val:.2f}"
                (w, h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, text_thickness)
                y0 = max(0, y1 - int(20 * font_scale) - 4)
                cv2.rectangle(annotated_img, (x1, y0), (x1 + w + 8, y1), color, -1)
                cv2.putText(annotated_img, label, (x1 + 4, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), text_thickness)

                detections_out.append({
                    "class": d.get("class"),
                    "class_name": d.get("class_name"),
                    "diseaseName": d.get("class_name"),
                    "confidence": conf_val,
                    "bbox": d.get("bbox"),
                    "recommendation": RECOMMENDATION_TEXT,
                    "source": RECOMMENDATION_SOURCE,
                    "model_used": "new"
                })

        # Process old model detections (by index only)
        if old_result.get("ok"):
            for d in old_result.get("detections", []):
                if not is_rust_detection_from_old(d):
                    continue
                conf_val = d.get("confidence", 0.0)
                if conf_val < CONF_THRESHOLD:
                    continue
                # Resolve class_name from old model mapping if available, else use env name
                cls_name = d.get("class_name")
                if not cls_name or str(cls_name).strip() == "":
                    cls_name = RUST_CLASS_NAME
                x1, y1, x2, y2 = d["bbox"]
                img_h, img_w = annotated_img.shape[:2]
                diag = (img_w**2 + img_h**2) ** 0.5
                thickness = max(2, int(diag / 300))
                font_scale = max(0.7, diag / 1800)
                text_thickness = max(2, int(thickness / 1))
                color = (255, 0, 0)
                cv2.rectangle(annotated_img, (x1, y1), (x2, y2), color, thickness)
                label = f"{cls_name} {conf_val:.2f}"
                (w, h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, text_thickness)
                y0 = max(0, y1 - int(20 * font_scale) - 4)
                cv2.rectangle(annotated_img, (x1, y0), (x1 + w + 8, y1), color, -1)
                cv2.putText(annotated_img, label, (x1 + 4, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), text_thickness)

                detections_out.append({
                    "class": d.get("class"),
                    "class_name": cls_name,
                    "diseaseName": cls_name,
                    "confidence": conf_val,
                    "bbox": d.get("bbox"),
                    "recommendation": RECOMMENDATION_TEXT,
                    "source": RECOMMENDATION_SOURCE,
                    "model_used": "old"
                })

        models_meta = {
            "new": {"ok": new_result.get("ok", False), "top_confidence": new_result.get("top_confidence", 0.0)},
            "old": {"ok": old_result.get("ok", False), "top_confidence": old_result.get("top_confidence", 0.0)}
        }

        annotated_b64 = cv2_to_base64_jpeg(annotated_img)

        if detections_out:
            best_conf = max(d["confidence"] for d in detections_out)
            best_model = max(detections_out, key=lambda x: x["confidence"]).get("model_used")
            return jsonify({
                "annotated_image": annotated_b64,
                "detections": detections_out,
                "model_used": best_model,
                "best_confidence": best_conf,
                "models": models_meta,
                "message": "Leaf rust detections returned (strict: only leaf rust from both models)."
            })
        else:
            best_conf_overall = max(models_meta["new"]["top_confidence"], models_meta["old"]["top_confidence"])
            return jsonify({
                "annotated_image": annotated_b64,
                "detections": [],
                "model_used": None,
                "best_confidence": best_conf_overall,
                "models": models_meta,
                "message": "No leaf rust detected with confidence >= threshold."
            })
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": f"Server error: {str(e)}"}), 500
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass

if __name__ == "__main__":
    print("Starting server with configuration:")
    print("  MODEL_PORT =", MODEL_PORT)
    print("  YOLO_NEW_MODEL_PATH =", YOLO_NEW_MODEL_PATH)
    print("  YOLO_OLD_MODEL_PATH =", YOLO_OLD_MODEL_PATH)
    print("  RUST_CLASS_NAME =", RUST_CLASS_NAME)
    print("  RUST_CONF_THRESHOLD =", CONF_THRESHOLD)
    app.run(host="0.0.0.0", port=MODEL_PORT)
