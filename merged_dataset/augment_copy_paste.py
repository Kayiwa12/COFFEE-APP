# augment_copy_paste.py
import cv2, os, random
import numpy as np
from pathlib import Path

SRC_IMG_DIR = Path(r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\merged_dataset\images\train")
SRC_LABEL_DIR = Path(r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\merged_dataset\labels\train")
OUT_IMG_DIR = SRC_IMG_DIR.parent / "aug"
OUT_LABEL_DIR = SRC_LABEL_DIR.parent / "aug"
OUT_IMG_DIR.mkdir(parents=True, exist_ok=True)
OUT_LABEL_DIR.mkdir(parents=True, exist_ok=True)

def read_boxes(label_path):
    if not label_path.exists(): return []
    lines = label_path.read_text().splitlines()
    boxes = []
    for L in lines:
        parts = L.split()
        if len(parts) < 5: continue
        cls = parts[0]
        cx, cy, w, h = map(float, parts[1:5])
        boxes.append((cls, cx, cy, w, h))
    return boxes

def yolo_to_xyxy(box, img_w, img_h):
    cls, cx, cy, w, h = box
    cx, cy, w, h = float(cx), float(cy), float(w), float(h)
    x1 = int((cx - w/2) * img_w); y1 = int((cy - h/2) * img_h)
    x2 = int((cx + w/2) * img_w); y2 = int((cy + h/2) * img_h)
    return x1, y1, x2, y2

def xyxy_to_yolo(x1,y1,x2,y2,img_w,img_h):
    cx = ((x1+x2)/2)/img_w; cy = ((y1+y2)/2)/img_h
    w = (x2-x1)/img_w; h = (y2-y1)/img_h
    return cx, cy, w, h

imgs = list(SRC_IMG_DIR.glob("*.*"))
for img_path in imgs:
    img = cv2.imread(str(img_path))
    if img is None: continue
    h, w = img.shape[:2]
    lbl_path = SRC_LABEL_DIR / f"{img_path.stem}.txt"
    boxes = read_boxes(lbl_path)

    # simple augmentations: flips and small rotations
    for i in range(6):  # create 6 variants per image
        out = img.copy()
        # random flip
        if random.random() < 0.5:
            out = cv2.flip(out, 1)
        # random rotation
        angle = random.uniform(-15, 15)
        M = cv2.getRotationMatrix2D((w/2,h/2), angle, 1.0)
        out = cv2.warpAffine(out, M, (w,h), borderMode=cv2.BORDER_REFLECT)
        # color jitter
        hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:,:,1] *= random.uniform(0.8,1.2)
        hsv[:,:,2] *= random.uniform(0.8,1.2)
        hsv = np.clip(hsv,0,255).astype(np.uint8)
        out = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

        out_name = OUT_IMG_DIR / f"{img_path.stem}_aug{i}.jpg"
        cv2.imwrite(str(out_name), out)

        # copy labels (approximate: reuse original boxes; for flips/rotations this is approximate)
        if boxes:
            lines = []
            for b in boxes:
                cls = b[0]
                cx, cy, bw, bh = float(b[1]), float(b[2]), float(b[3]), float(b[4])
                # For horizontal flip adjust cx
                if random.random() < 0.5:
                    cx = 1.0 - cx
                # keep same box otherwise (rotation not exact)
                lines.append(f"{cls} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
            (OUT_LABEL_DIR / f"{out_name.stem}.txt").write_text("\n".join(lines))

# Basic copy-paste: extract rust patches and paste onto other leaves
patches = []
for img_path in imgs:
    lbl_path = SRC_LABEL_DIR / f"{img_path.stem}.txt"
    boxes = read_boxes(lbl_path)
    if not boxes: continue
    img = cv2.imread(str(img_path))
    h,w = img.shape[:2]
    for b in boxes:
        x1,y1,x2,y2 = yolo_to_xyxy(b, w, h)
        patch = img[max(0,y1):min(h,y2), max(0,x1):min(w,x2)]
        if patch.size>0:
            patches.append(patch)

if patches:
    for i, target_path in enumerate(random.sample(imgs, min(len(imgs), 50))):
        tgt = cv2.imread(str(target_path))
        th, tw = tgt.shape[:2]
        patch = random.choice(patches)
        ph, pw = patch.shape[:2]
        scale = random.uniform(0.3, 1.0)
        new_w = max(10, int(pw*scale)); new_h = max(10, int(ph*scale))
        patch_resized = cv2.resize(patch, (new_w, new_h))
        x = random.randint(0, max(0, tw-new_w))
        y = random.randint(0, max(0, th-new_h))
        alpha = 0.9
        tgt[y:y+new_h, x:x+new_w] = cv2.addWeighted(tgt[y:y+new_h, x:x+new_w], 1-alpha, patch_resized, alpha, 0)
        out_name = OUT_IMG_DIR / f"{target_path.stem}_cp{i}.jpg"
        cv2.imwrite(str(out_name), tgt)
        # write approximate label
        cx, cy, bw, bh = xyxy_to_yolo(x, y, x+new_w, y+new_h, tw, th)
        (OUT_LABEL_DIR / f"{out_name.stem}.txt").write_text(f"0 {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
