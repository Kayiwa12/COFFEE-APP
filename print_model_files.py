# print_model_names.py
from ultralytics import YOLO

paths = [
    r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\YOLO_datasets\NEW_DATASET\runs\detect\train2\weights\best.pt",
    r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\best.pt"
]

for p in paths:
    try:
        m = YOLO(p)
        print("Model:", p)
        print("  names:", getattr(m, "names", None))
    except Exception as e:
        print("Failed to load", p, ":", e)
