# merge_yolo_datasets_copy.py
"""
Merge two YOLO datasets by copying files into a single merged dataset.
- Originals are NOT modified.
- Old dataset rust class indices are remapped to class 0.
- Non-rust labels are saved to merged_dataset/labels_nonrust/ for inspection.
- Creates images/train, images/val, labels/train, labels/val under the merged output folder.
- If no CLI args are provided, sensible defaults are used (your YOLO_datasets path).
"""

import os
import shutil
import random
from pathlib import Path
import argparse
import json
import sys

# ---------------- DEFAULTS (edit if you want different defaults) ----------------
DEFAULT_ROOT = Path(r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\YOLO_datasets")
DEFAULT_OLD_SUBFOLDER = "OLD_DATASET"    # change if your old dataset folder name differs
DEFAULT_NEW_SUBFOLDER = "NEW_DATASET"    # change if your new dataset folder name differs
DEFAULT_OUT_ROOT = Path(r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\merged_dataset")
DEFAULT_RUST_NAME_HINT = "leaf_rust"
DEFAULT_VAL_FRACTION = 0.15
DEFAULT_MIN_VAL = 3
DEFAULT_SEED = 42
# --------------------------------------------------------------------------------

def detect_rust_indices_from_model(model_path, rust_name_hint=DEFAULT_RUST_NAME_HINT):
    try:
        from ultralytics import YOLO
        m = YOLO(str(model_path))
        names = getattr(m, "names", None)
        rust_indices = set()
        if not names:
            return rust_indices
        if isinstance(names, dict):
            for k, v in names.items():
                if v and (v.lower() == rust_name_hint.lower() or "rust" in v.lower()):
                    try:
                        rust_indices.add(int(k))
                    except Exception:
                        pass
        else:
            for idx, v in enumerate(names):
                if v and (v.lower() == rust_name_hint.lower() or "rust" in v.lower()):
                    rust_indices.add(int(idx))
        return rust_indices
    except Exception as e:
        print("Warning: could not auto-detect rust indices from model:", e)
        return set()

def copy_and_remap(src_root: Path, out_images_dir: Path, out_labels_dir: Path,
                   old_rust_indices: set, src_tag: str):
    src_images_dir = src_root / "images"
    src_labels_dir = src_root / "labels"
    if not src_images_dir.exists():
        print(f"Warning: images folder not found for source {src_root} -> {src_images_dir}")
        return
    images = sorted([p for p in src_images_dir.glob("*.*") if p.is_file()])
    for img_path in images:
        stem = img_path.stem
        ext = img_path.suffix
        dst_img_name = f"{src_tag}_{stem}{ext}"
        dst_img_path = out_images_dir / dst_img_name
        shutil.copy2(img_path, dst_img_path)

        src_label = src_labels_dir / f"{stem}.txt"
        if not src_label.exists():
            continue

        out_label_lines = []
        nonrust_lines = []
        for line in src_label.read_text(encoding="utf-8").splitlines():
            parts = line.strip().split()
            if not parts:
                continue
            try:
                cls = int(float(parts[0]))
            except Exception:
                continue
            # Old dataset: remap rust indices to 0, drop other classes
            if src_tag == "old":
                if cls in old_rust_indices:
                    parts[0] = "0"
                    out_label_lines.append(" ".join(parts))
                else:
                    nonrust_lines.append(" ".join(parts))
            else:
                # New dataset: accept only class 0 (assumed rust); others treated as non-rust
                if cls == 0:
                    out_label_lines.append(" ".join(parts))
                else:
                    nonrust_lines.append(" ".join(parts))

        if out_label_lines:
            (out_labels_dir / f"{dst_img_path.stem}.txt").write_text("\n".join(out_label_lines), encoding="utf-8")
        if nonrust_lines:
            nonrust_dir = out_labels_dir.parent / "labels_nonrust"
            nonrust_dir.mkdir(parents=True, exist_ok=True)
            (nonrust_dir / f"{dst_img_path.stem}.txt").write_text("\n".join(nonrust_lines), encoding="utf-8")

def create_train_val_split(out_images_dir: Path, out_labels_dir: Path,
                           train_images_dir: Path, val_images_dir: Path,
                           val_fraction=DEFAULT_VAL_FRACTION, min_val=DEFAULT_MIN_VAL, seed=DEFAULT_SEED):
    all_images = sorted([p for p in out_images_dir.glob("*.*") if p.is_file()])
    random.seed(seed)
    random.shuffle(all_images)
    val_count = max(min_val, int(len(all_images) * val_fraction))
    val_images = all_images[:val_count]
    train_images = all_images[val_count:]

    train_labels_dir = train_images_dir.parent.parent / "labels" / "train"
    val_labels_dir = train_images_dir.parent.parent / "labels" / "val"
    train_images_dir.mkdir(parents=True, exist_ok=True)
    val_images_dir.mkdir(parents=True, exist_ok=True)
    train_labels_dir.mkdir(parents=True, exist_ok=True)
    val_labels_dir.mkdir(parents=True, exist_ok=True)

    for p in train_images:
        shutil.copy2(p, train_images_dir / p.name)
        lbl = out_labels_dir / f"{p.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, train_labels_dir / lbl.name)
    for p in val_images:
        shutil.copy2(p, val_images_dir / p.name)
        lbl = out_labels_dir / f"{p.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, val_labels_dir / lbl.name)

    return train_images_dir, val_images_dir, train_labels_dir, val_labels_dir

def main(args):
    # Resolve input roots (use CLI args if provided, otherwise defaults)
    if args.old_root:
        old_root = Path(args.old_root)
    else:
        old_root = DEFAULT_ROOT / DEFAULT_OLD_SUBFOLDER
    if args.new_root:
        new_root = Path(args.new_root)
    else:
        new_root = DEFAULT_ROOT / DEFAULT_NEW_SUBFOLDER

    out_root = Path(args.out_root) if args.out_root else DEFAULT_OUT_ROOT
    out_images = out_root / "images"
    out_labels = out_root / "labels"
    out_images.mkdir(parents=True, exist_ok=True)
    out_labels.mkdir(parents=True, exist_ok=True)

    # Determine old rust indices
    old_rust_indices = set()
    if args.old_rust_indices:
        try:
            old_rust_indices = {int(x.strip()) for x in args.old_rust_indices.split(",") if x.strip().isdigit()}
        except Exception:
            old_rust_indices = set()
    if not old_rust_indices and args.old_model_path:
        detected = detect_rust_indices_from_model(args.old_model_path, args.rust_name_hint)
        if detected:
            print("Auto-detected old rust indices:", detected)
            old_rust_indices = detected

    print("Using OLD_RUST_INDICES =", old_rust_indices)
    print("Old dataset root:", old_root)
    print("New dataset root:", new_root)
    print("Merged output root:", out_root)

    # Copy and remap (do not modify originals)
    copy_and_remap(old_root, out_images, out_labels, old_rust_indices, src_tag="old")
    copy_and_remap(new_root, out_images, out_labels, old_rust_indices, src_tag="new")

    # Create train/val split copies
    train_images_dir = out_root / "images" / "train"
    val_images_dir = out_root / "images" / "val"
    create_train_val_split(out_images, out_labels, train_images_dir, val_images_dir,
                           val_fraction=args.val_fraction, min_val=args.min_val, seed=args.seed)

    # Print data.yaml snippet and summary
    data_yaml = {
        "train": str((out_root / "images" / "train").resolve()),
        "val": str((out_root / "images" / "val").resolve()),
        "nc": 1,
        "names": {0: args.rust_name_hint}
    }
    print("\nMerged dataset created at:", out_root.resolve())
    print("Train images:", data_yaml["train"])
    print("Val images:", data_yaml["val"])
    print("\nAdd this data.yaml for training:\n")
    print(json.dumps(data_yaml, indent=2))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Merge two YOLO datasets into a single single-class dataset (copy only).")
    # Make both old_root and new_root optional; use defaults when omitted
    parser.add_argument("--old_root", default="", help="Path to old dataset root (images/ labels/). If omitted, uses DEFAULT_ROOT/OLD_DATASET.")
    parser.add_argument("--new_root", default="", help="Path to new dataset root (images/ labels/). If omitted, uses DEFAULT_ROOT/NEW_DATASET.")
    parser.add_argument("--out_root", default=str(DEFAULT_OUT_ROOT), help="Output merged dataset root (copied files go here).")
    parser.add_argument("--old_model_path", default="", help="Optional path to old model .pt to auto-detect rust index.")
    parser.add_argument("--old_rust_indices", default="", help="Comma-separated rust indices in old dataset (e.g. 2). If provided, auto-detect is skipped.")
    parser.add_argument("--rust_name_hint", default=DEFAULT_RUST_NAME_HINT, help="Name hint for rust class.")
    parser.add_argument("--val_fraction", type=float, default=DEFAULT_VAL_FRACTION, help="Fraction of images to use for validation.")
    parser.add_argument("--min_val", type=int, default=DEFAULT_MIN_VAL, help="Minimum number of validation images.")
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED, help="Random seed for splitting.")
    args = parser.parse_args()

    try:
        main(args)
    except Exception as e:
        print("Error during merge:", e)
        sys.exit(1)
