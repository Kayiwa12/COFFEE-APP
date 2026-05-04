import requests
url = "http://localhost:4000/upload"
file_path = r"C:\Users\LENOVO\Desktop\Coffee\YOLO model\leaf.jpg"
with open(file_path, "rb") as f:
    r = requests.post(url, files={"file": f})
    print(r.status_code)
    print(r.text)
