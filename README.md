# WasteScan AI — Smart Garbage Classification

A 4-page light-theme Flask web application for **multi-object garbage detection** across 5 waste categories (**Plastic**, **Paper**, **Metal**, **Glass**, and **Organic**) using **YOLO11s**, **OpenCV (`cv2`)**, and **PyTorch**.

## Features

- **5-Class Multi-Object Detection**: Detects multiple waste objects and repeated instances in a single image or camera frame (`Plastic`, `Paper`, `Metal`, `Glass`, `Organic`) using a fine-tuned `YOLO11s` detector (`models/yolo11s-waste-5cls-best.pt`).
- **Color-Coded OpenCV Bounding Boxes**: Draws per-category bounding boxes and confidence labels directly onto the output image with nested-box filtering.
- **3 Input Modes**:
  - **Image Upload**: Drag-and-drop or browse `PNG`, `JPG`, `JPEG`, or `WEBP` images (up to 10 MB) and download the annotated output.
  - **Webcam Access**: Capture frames from your built-in camera and classify via `/predict`.
  - **External Webcam**: Select connected USB or virtual cameras, capture frames, and classify with the same multi-object pipeline.
- **4-Page Responsive Website**: Home (`/`), About Us (`/about`), Services / Classifier (`/service`, `/services`), and Contact Us (`/contact`) with a shared 4-column footer ([footer.html](templates/partials/footer.html)).

## Project Structure

```text
GarbageClassification/
├── app.py                        # Flask server + YOLO11s multi-object inference + cv2 boxes
├── templates/
│   ├── index.html                # Home landing page
│   ├── about.html                # Project overview & technology stack
│   ├── services.html             # Multi-object waste classification workspace
│   ├── contact.html              # Contact & feedback page
│   └── partials/
│       └── footer.html           # Shared 4-column responsive footer
├── static/
│   ├── css/style.css             # Light theme & responsive layout styles
│   └── js/script.js              # Upload, webcam, external camera & detection UI logic
├── models/
│   └── .gitkeep                  # Place yolo11s-waste-5cls-best.pt here locally
├── requirements.txt
├── .gitignore
└── README.md
```

## Setup & Run

```powershell
# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install PyTorch (CUDA 12.4 for NVIDIA GPU, or skip --index-url for CPU)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124

# 3. Install dependencies
pip install -r requirements.txt

# 4. Add your trained weights at models/yolo11s-waste-5cls-best.pt
# 5. Run the Flask server
python app.py
```

Open **`http://127.0.0.1:5000`** in your browser.
