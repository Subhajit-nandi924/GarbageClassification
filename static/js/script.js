
// Mobile Navigation
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
        navLinks.classList.toggle("show");

        const isExpanded = navLinks.classList.contains("show");
        menuToggle.textContent = isExpanded ? "✕" : "☰";
        menuToggle.setAttribute("aria-expanded", String(isExpanded));
    });
}

// Close menu after clicking a link
document.querySelectorAll(".nav-links a").forEach(link => {
    link.addEventListener("click", () => {
        navLinks?.classList.remove("show");

        if (menuToggle) {
            menuToggle.textContent = "☰";
            menuToggle.setAttribute("aria-expanded", "false");
        }
    });
});

// Contact Form Validation
const contactForm = document.getElementById("contactForm");
const formMessage = document.getElementById("formMessage");

if (contactForm) {
    contactForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const subject = document.getElementById("subject").value.trim();
        const message = document.getElementById("message").value.trim();

        if (!name || !email || !subject || !message) {
            formMessage.textContent = "Please fill in all fields.";
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            formMessage.textContent = "Please enter a valid email address.";
            return;
        }

        formMessage.textContent =
            "Thank you! Your form has been validated successfully.";

        contactForm.reset();
    });
}

// Current Year
const yearElement = document.getElementById("currentYear");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

/* =================================
   GARBAGE CLASSIFICATION SYSTEM
================================= */

const imageInput = document.getElementById("imageInput");
const uploadArea = document.getElementById("uploadArea");
const cameraVideo = document.getElementById("cameraVideo");
const cameraPlaceholder = document.getElementById("cameraPlaceholder");
const startWebcam = document.getElementById("startWebcam");
const captureFrame = document.getElementById("captureFrame");
const stopWebcam = document.getElementById("stopWebcam");

const chooseImage = document.getElementById("chooseImage");
const classifyBtn = document.getElementById("classifyBtn");
const downloadBtn = document.getElementById("downloadBtn");

const statusMessage = document.getElementById("statusMessage");
const outputImage = document.getElementById("outputImage");
const outputPlaceholder = document.getElementById("outputPlaceholder");

const detectionResults = document.getElementById("detectionResults");
const detectionCount = document.getElementById("detectionCount");

if (
    imageInput &&
    uploadArea &&
    cameraVideo &&
    cameraPlaceholder &&
    startWebcam &&
    captureFrame &&
    stopWebcam &&
    chooseImage &&
    classifyBtn &&
    downloadBtn
) {
    let selectedImage = null;
    let previewObjectURL = null;
    let webcamStream = null;
    let isClassifying = false;

    function clearOutputPreview() {
        if (previewObjectURL) {
            URL.revokeObjectURL(previewObjectURL);
            previewObjectURL = null;
        }
        outputImage.classList.remove("visible");
        outputImage.removeAttribute("src");
        outputPlaceholder.style.display = "block";
        downloadBtn.disabled = true;
    }

    function setOutputPreview(srcUrl, isObjectUrl = false) {
        if (previewObjectURL && previewObjectURL !== srcUrl) {
            URL.revokeObjectURL(previewObjectURL);
            previewObjectURL = null;
        }
        if (isObjectUrl) {
            previewObjectURL = srcUrl;
        }
        outputImage.src = srcUrl;
        outputImage.classList.add("visible");
        outputPlaceholder.style.display = "none";
    }

    function stopWebcamStream() {
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
            webcamStream = null;
        }
        cameraVideo.pause();
        cameraVideo.srcObject = null;
        cameraVideo.classList.remove("active");
        cameraPlaceholder.hidden = false;
        captureFrame.disabled = true;
        stopWebcam.disabled = true;
        startWebcam.disabled = false;
    }

    startWebcam.addEventListener("click", async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            statusMessage.textContent = "Webcam access requires localhost or HTTPS and a supported browser.";
            return;
        }

        startWebcam.disabled = true;
        statusMessage.textContent = "Requesting Windows webcam access...";

        try {
            webcamStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
            cameraVideo.srcObject = webcamStream;
            await cameraVideo.play();
            cameraVideo.classList.add("active");
            cameraPlaceholder.hidden = true;
            captureFrame.disabled = false;
            stopWebcam.disabled = false;
            statusMessage.textContent = "Webcam connected. Capture an image to classify it.";
        } catch (error) {
            stopWebcamStream();
            if (error.name === "NotAllowedError") {
                statusMessage.textContent = "Webcam permission was denied. Allow camera access in your browser settings.";
            } else if (error.name === "NotFoundError") {
                statusMessage.textContent = "No webcam was found on this device.";
            } else if (error.name === "NotReadableError") {
                statusMessage.textContent = "The webcam is busy or unavailable. Close other apps using it and try again.";
            } else {
                statusMessage.textContent = error.message || "Could not start the Windows webcam.";
            }
        }
    });

    captureFrame.addEventListener("click", () => {
        if (!webcamStream || !cameraVideo.videoWidth || !cameraVideo.videoHeight) {
            statusMessage.textContent = "Wait for the webcam preview before capturing an image.";
            return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = cameraVideo.videoWidth;
        canvas.height = cameraVideo.videoHeight;
        canvas.getContext("2d").drawImage(cameraVideo, 0, 0);
        canvas.toBlob(blob => {
            if (!blob) {
                statusMessage.textContent = "Could not capture a webcam image. Please try again.";
                return;
            }
            selectImage(new File([blob], "webcam-capture.jpg", { type: "image/jpeg" }));
            statusMessage.textContent = "Webcam image captured. Click Classify to detect garbage.";
        }, "image/jpeg", 0.92);
    });

    stopWebcam.addEventListener("click", () => {
        stopWebcamStream();
        statusMessage.textContent = "Webcam stopped.";
    });

    window.addEventListener("pagehide", stopWebcamStream);

    chooseImage.addEventListener("click", () => imageInput.click());

    // Click uploadArea (excluding inner <label> which triggers input natively)
    uploadArea.addEventListener("click", event => {
        if (event.target.tagName !== "LABEL") {
            imageInput.click();
        }
    });

    // Image Selection
    imageInput.addEventListener("change", () => {
        const file = imageInput.files[0];
        if (file) {
            selectImage(file);
        }
    });

    // Drag and Drop
    uploadArea.addEventListener("dragover", event => {
        event.preventDefault();
        uploadArea.classList.add("dragover");
    });

    uploadArea.addEventListener("dragleave", () => {
        uploadArea.classList.remove("dragover");
    });

    uploadArea.addEventListener("drop", event => {
        event.preventDefault();
        uploadArea.classList.remove("dragover");

        const file = event.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
            selectImage(file);
        } else {
            statusMessage.textContent = "Please drop a valid image.";
        }
    });

    // Select Image Function
    function selectImage(file) {
        if (!file.type.startsWith("image/")) {
            statusMessage.textContent = "Please select a valid image.";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            statusMessage.textContent = "Image size must be below 10 MB.";
            return;
        }

        if (webcamStream) {
            stopWebcamStream();
        }

        selectedImage = file;
        setOutputPreview(URL.createObjectURL(file), true);

        classifyBtn.disabled = false;
        downloadBtn.disabled = true;
        statusMessage.textContent = "Image selected. Click Classify to detect garbage.";
        resetResults();
    }

    // Classification API
    classifyBtn.addEventListener("click", async () => {
        if (isClassifying) return;
        if (!selectedImage) {
            statusMessage.textContent = "Please select an image first.";
            return;
        }

        const formData = new FormData();
        formData.append("image", selectedImage, selectedImage.name || "capture.jpg");

        isClassifying = true;
        classifyBtn.disabled = true;
        downloadBtn.disabled = true;
        statusMessage.textContent = "Processing image with AI model...";

        try {
            const response = await fetch("/predict", {
                method: "POST",
                body: formData
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || "Classification failed.");
            }

            if (data.annotated_image) {
                setOutputPreview(data.annotated_image);
            }

            displayResults(data);

            const predictions = data.all_predictions || [];
            if (predictions.length > 0) {
                downloadBtn.disabled = false;
                const categories = data.detected_categories || Array.from(new Set(predictions.map(p => p.class)));
                statusMessage.textContent = `Detected ${predictions.length} ${predictions.length === 1 ? "object" : "objects"} across ${categories.length} ${categories.length === 1 ? "category" : "categories"}.`;
            } else {
                downloadBtn.disabled = !outputImage.src;
                statusMessage.textContent = "No garbage objects detected. Try choosing a clearer image.";
            }

        } catch (error) {
            downloadBtn.disabled = true;
            const errEl = document.createElement("p");
            errEl.className = "empty-detection";
            errEl.textContent = error.message || "Classification failed.";
            detectionResults.replaceChildren(errEl);
            detectionCount.textContent = "0 items";
            statusMessage.textContent = error.message || "Classification failed.";
        } finally {
            isClassifying = false;
            classifyBtn.disabled = !selectedImage;
        }
    });

    // Display Detection Results
    function displayResults(data) {
        detectionResults.innerHTML = "";

        const predictions = data.all_predictions || [];

        if (predictions.length === 0) {
            detectionResults.innerHTML = '<p class="empty-detection">No garbage detected.</p>';
            detectionCount.textContent = "0 items";
            return;
        }

        detectionCount.textContent = `${predictions.length} ${predictions.length === 1 ? "item" : "items"}`;

        const totalsByClass = {};
        predictions.forEach(item => {
            totalsByClass[item.class] = (totalsByClass[item.class] || 0) + 1;
        });
        const seenByClass = {};

        predictions.forEach(item => {
            const element = document.createElement("div");
            element.className = "detection-item";

            seenByClass[item.class] = (seenByClass[item.class] || 0) + 1;
            const name = document.createElement("strong");
            name.textContent = totalsByClass[item.class] > 1
                ? `${item.class} #${seenByClass[item.class]}`
                : item.class;

            const confidence = document.createElement("span");
            confidence.textContent = `${item.confidence}%`;

            element.appendChild(name);
            element.appendChild(confidence);

            detectionResults.appendChild(element);
        });
    }

    // Reset Results
    function resetResults() {
        detectionResults.innerHTML = '<p class="empty-detection">No items detected yet.</p>';
        detectionCount.textContent = "0 items";
    }

    // Download Output Image
    downloadBtn.addEventListener("click", () => {
        if (!outputImage.src) return;

        const link = document.createElement("a");
        link.href = outputImage.src;
        link.download = "garbage-classification-output.jpg";
        document.body.appendChild(link);
        link.click();
        link.remove();
    });
}
