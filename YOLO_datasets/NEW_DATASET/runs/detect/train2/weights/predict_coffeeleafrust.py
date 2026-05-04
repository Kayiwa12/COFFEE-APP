from ultralytics import YOLO
import cv2

# Load model
model = YOLO("best.pt")

# Run inference with confidence threshold
results = model.predict("download.jpeg", conf=0.5, verbose=False)

# Load original image
img = cv2.imread("download.jpeg")

# Filter and draw only leaf_rust detections
for r in results:
    for box in r.boxes:
        cls = model.names[int(box.cls)]
        conf = box.conf.item()
        xyxy = box.xyxy[0].cpu().numpy().astype(int)  # bounding box coords

        if cls == "leaf_rust" and conf > 0.5:
            x1, y1, x2, y2 = xyxy
            # Dark blue color (BGR)
            color = (255, 0, 0)
            cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
            cv2.putText(img, f"{cls} {conf:.2f}", (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

# Save or show the result
cv2.imwrite("downloadedpred.jpeg", img)
# cv2.imshow("Leaf Rust Detections", img)
# cv2.waitKey(0)
# cv2.destroyAllWindows()
