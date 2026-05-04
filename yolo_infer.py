# yolo_infer.py
import sys
import json
import os
import tempfile
import requests
from PIL import Image
from ultralytics import YOLO  # ultralytics package

def download_image(url, dest):
    r = requests.get(url, stream=True, timeout=15)
    r.raise_for_status()
    with open(dest, "wb") as f:
        for chunk in r.iter_content(1024):
            f.write(chunk)

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error":"imageUrl required"}))
        return

    image_url = sys.argv[1]
    model_path = os.path.join(os.path.dirname(__file__), "best.pt")

    # safety checks
    if not os.path.exists(model_path):
        print(json.dumps({"error":"model not found"}))
        return

    # download image to temp file
    tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
    tmp.close()
    try:
        download_image(image_url, tmp.name)
    except Exception as e:
        print(json.dumps({"error":"failed to download image", "details": str(e)}))
        return

    try:
        model = YOLO(model_path)  # loads best.pt
        # run inference; adjust imgsz and conf for your model
        results = model.predict(source=tmp.name, imgsz=640, conf=0.25, iou=0.45, max_det=10)
        # results is a list; take first
        r = results[0]
        # r.boxes contains detections; r.boxes.cls and r.boxes.conf
        boxes = getattr(r, "boxes", None)
        if boxes is None or len(boxes) == 0:
            # no detections
            out = {"label": "No detection", "confidence": 0.0}
            print(json.dumps(out))
            return

        # pick the detection with highest confidence
        best_idx = int(boxes.conf.argmax().item()) if hasattr(boxes.conf, "argmax") else 0
        # ultralytics returns tensors; convert safely
        try:
            confs = [float(x) for x in boxes.conf.tolist()]
            classes = [int(x) for x in boxes.cls.tolist()]
        except Exception:
            # fallback: iterate
            confs = [float(getattr(x, "item", lambda: x)()) for x in boxes.conf]
            classes = [int(getattr(x, "item", lambda: x)()) for x in boxes.cls]

        best_idx = max(range(len(confs)), key=lambda i: confs[i])
        best_conf = confs[best_idx]
        best_cls = classes[best_idx]

        # get class name mapping from model.names if available
        names = getattr(model, "names", None) or {}
        label = names.get(best_cls, str(best_cls))

        out = {"label": label, "confidence": round(best_conf, 2)}
        print(json.dumps(out))
    except Exception as e:
        print(json.dumps({"error":"inference failed", "details": str(e)}))
    finally:
        try:
            os.unlink(tmp.name)
        except Exception:
            pass

if __name__ == "__main__":
    main()
