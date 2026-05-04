import torch
from ultralytics import YOLO

MODEL_PATH = "best.pt"
OUT_PATH   = "mobile_model.pt"

def main():
    model = YOLO(MODEL_PATH)
    model.eval()

    # Get the raw nn.Module
    nn_model = model.model

    # Use scripting instead of tracing
    scripted = torch.jit.script(nn_model)
    scripted.save(OUT_PATH)
    print(f"TorchScript saved to {OUT_PATH}")

if __name__ == "__main__":
    main()
