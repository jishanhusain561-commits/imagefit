
const imageInput = document.getElementById("imageInput");
const targetSize = document.getElementById("targetSize");
const compressBtn = document.getElementById("compressBtn");
const imageDetails = document.getElementById("imageDetails");
const imagePreview = document.getElementById("imagePreview");
const previewWrapper = document.getElementById("previewWrapper");
const removeImageBtn = document.getElementById("removeImageBtn");
const compressStatus = document.getElementById("compressStatus");
const downloadBtn = document.getElementById("downloadBtn");

let selectedImage = null;
let compressedUrl = null;
let previewUrl = null;
// Select image
imageInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) return;

    if (compressedUrl) {
        URL.revokeObjectURL(compressedUrl);
        compressedUrl = null;
    }

    downloadBtn.style.display = "none";
    compressStatus.textContent = "";

    selectedImage = file;

if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
}

previewUrl = URL.createObjectURL(file);
imagePreview.src = previewUrl;

previewWrapper.style.display = "block";
imagePreview.alt = file.name;
    const size = (file.size / 1024).toFixed(2);

    imageDetails.textContent =
        `Selected: ${file.name} | Original size: ${size} KB`;
});

// Convert canvas to image file
function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error("Image conversion failed."));
        }, type, quality);
    });
}

// Compress image
compressBtn.addEventListener("click", async function () {

    if (!selectedImage) {
        compressStatus.textContent = "Please choose an image first.";
        return;
    }

    const targetKB = Number(targetSize.value);

    if (!Number.isFinite(targetKB) || targetKB <= 0) {
        compressStatus.textContent = "Enter a valid target size.";
        return;
    }

    compressBtn.disabled = true;
    downloadBtn.style.display = "none";
    compressStatus.textContent = "Compressing your image...";

    try {
        const imageURL = URL.createObjectURL(selectedImage);
        const img = new Image();

        img.src = imageURL;

        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
        });

        const targetBytes = targetKB * 1024;

        // JPEG output helps control file size.
        // Transparent areas in PNG images become white.
        const outputType = "image/jpeg";

        let scale = 1;
        let result = null;

        for (let attempt = 0; attempt < 25; attempt++) {

            const canvas = document.createElement("canvas");

            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));

            const ctx = canvas.getContext("2d");

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.drawImage(
                img,
                0,
                0,
                canvas.width,
                canvas.height
            );

            for (let quality = 0.92; quality >= 0.1; quality -= 0.08) {

                const blob = await canvasToBlob(
                    canvas,
                    outputType,
                    quality
                );

                if (blob.size <= targetBytes) {
                    result = blob;
                    break;
                }
            }

            if (result) break;

            scale *= 0.85;
        }

        URL.revokeObjectURL(imageURL);

        if (!result) {
            throw new Error(
                "Target size could not be reached. Try a larger KB value."
            );
        }

        if (compressedUrl) {
            URL.revokeObjectURL(compressedUrl);
        }

        compressedUrl = URL.createObjectURL(result);

        const finalKB = (result.size / 1024).toFixed(2);
        const originalKB = (selectedImage.size / 1024).toFixed(2);

        downloadBtn.href = compressedUrl;
        downloadBtn.download = "imagefit-compressed.jpg";
        downloadBtn.style.display = "inline-block";

        compressStatus.textContent =
            `Success! Original: ${originalKB} KB | New: ${finalKB} KB`;

    } catch (error) {

        compressStatus.textContent = error.message;

    } finally {

        compressBtn.disabled = false;

    }
});

const resizeInput = document.getElementById("resizeInput");
const resizePreviewWrapper = document.getElementById("resizePreviewWrapper");
const removeResizeImage = document.getElementById("removeResizeImage");
const resizePreview = document.getElementById("resizePreview");
const resizeWidth = document.getElementById("resizeWidth");
const resizeHeight = document.getElementById("resizeHeight");
const lockRatio = document.getElementById("lockRatio");
const resizeBtn = document.getElementById("resizeBtn");
const resizeDetails = document.getElementById("resizeDetails");
const resizeStatus = document.getElementById("resizeStatus");
const resizeDownload = document.getElementById("resizeDownload");

let resizeImage = null;
let originalRatio = 1;
let resizedUrl = null;
let resizeSourceUrl = null;
// Select image
resizeInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) return;

    resizeImage = new Image();

    resizeImage.onload = function () {
        originalRatio = resizeImage.width / resizeImage.height;

        resizeWidth.value = resizeImage.width;
        resizeHeight.value = resizeImage.height;

        resizeDetails.textContent =
            `Original dimensions: ${resizeImage.width} × ${resizeImage.height} px`;

        resizeStatus.textContent = "";
        resizeDownload.style.display = "none";

        if (resizedUrl) {
            URL.revokeObjectURL(resizedUrl);
            resizedUrl = null;
        }
    };

    resizeImage.onerror = function () {
        resizeStatus.textContent = "Could not load this image.";
    };

    if (resizeSourceUrl) {
    URL.revokeObjectURL(resizeSourceUrl);
}

resizeSourceUrl = URL.createObjectURL(file);
resizeImage.src = resizeSourceUrl;
resizePreview.src = resizeSourceUrl;
resizePreview.style.display = "block";  
resizePreviewWrapper.style.display = "block";
});

// Maintain aspect ratio
resizeWidth.addEventListener("input", function () {
    if (lockRatio.checked && resizeImage) {
        resizeHeight.value = Math.max(
            1,
            Math.round(Number(this.value) / originalRatio)
        );
    }
});

resizeHeight.addEventListener("input", function () {
    if (lockRatio.checked && resizeImage) {
        resizeWidth.value = Math.max(
            1,
            Math.round(Number(this.value) * originalRatio)
        );
    }
});

// Resize image
resizeBtn.addEventListener("click", function () {

    if (!resizeImage) {
        resizeStatus.textContent = "Please choose an image first.";
        return;
    }

    const width = Number(resizeWidth.value);
    const height = Number(resizeHeight.value);

    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width > 10000 || height > 10000) {
        resizeStatus.textContent =
            "Enter valid dimensions between 1 and 10000 pixels.";
        return;
    }

    resizeBtn.disabled = true;
    resizeStatus.textContent = "Resizing image...";

    try {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");

        ctx.drawImage(resizeImage, 0, 0, width, height);

        const file = resizeInput.files[0];
        const outputType = file.type === "image/png"
            ? "image/png"
            : file.type === "image/webp"
                ? "image/webp"
                : "image/jpeg";

        canvas.toBlob(function (blob) {

            if (!blob) {
                resizeStatus.textContent = "Image resizing failed.";
                resizeBtn.disabled = false;
                return;
            }

            if (resizedUrl) URL.revokeObjectURL(resizedUrl);

            resizedUrl = URL.createObjectURL(blob);

            resizeDownload.href = resizedUrl;
            resizeDownload.download = `imagefit-resized.${outputType.split("/")[1]}`;
            resizeDownload.style.display = "inline-block";

            resizeStatus.textContent =
                `Success! New dimensions: ${width} × ${height} px`;

            resizeBtn.disabled = false;

        }, outputType, 0.92);

    } catch (error) {
        resizeStatus.textContent = "Something went wrong. Try again.";
        resizeBtn.disabled = false;
    }
});

const convertInput = document.getElementById("convertInput");
const outputFormat = document.getElementById("outputFormat");
const convertBtn = document.getElementById("convertBtn");
const convertDetails = document.getElementById("convertDetails");
const convertPreview = document.getElementById("convertPreview");
const convertPreviewWrapper = document.getElementById("convertPreviewWrapper");
const removeConvertImage = document.getElementById("removeConvertImage");
const convertStatus = document.getElementById("convertStatus");
const convertDownload = document.getElementById("convertDownload");

let convertImage = null;
let convertedUrl = null;
let convertSourceUrl = null;
let convertPreviewUrl = null;
// Select image
convertInput.addEventListener("change", function () {

    const file = this.files[0];

    if (!file) return;
if (convertPreviewUrl) {
    URL.revokeObjectURL(convertPreviewUrl);
}

convertPreviewUrl = URL.createObjectURL(file);
convertPreview.src = convertPreviewUrl;
convertPreviewWrapper.style.display = "block";
    convertImage = new Image();

    convertImage.onload = function () {

        convertDetails.textContent =
            `Selected: ${file.name} | ${convertImage.width} × ${convertImage.height} px`;

        convertStatus.textContent = "";
        convertDownload.style.display = "none";

        if (convertedUrl) {
            URL.revokeObjectURL(convertedUrl);
            convertedUrl = null;
        }
    };

    convertImage.onerror = function () {
        convertStatus.textContent = "Could not load this image.";
    };

    if (convertSourceUrl) {
    URL.revokeObjectURL(convertSourceUrl);
}

convertSourceUrl = URL.createObjectURL(file);
convertImage.src = convertSourceUrl;
});

// Convert image
convertBtn.addEventListener("click", function () {

    if (!convertImage) {
        convertStatus.textContent = "Please choose an image first.";
        return;
    }

    const format = outputFormat.value;

    convertBtn.disabled = true;
    convertStatus.textContent = "Converting image...";

    try {

        const canvas = document.createElement("canvas");

        canvas.width = convertImage.width;
        canvas.height = convertImage.height;

        const ctx = canvas.getContext("2d");

        // White background for formats without transparency
        if (format === "image/jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(convertImage, 0, 0);

        canvas.toBlob(function (blob) {

            if (!blob) {
                convertStatus.textContent =
                    "Conversion failed. Please try another format.";
                convertBtn.disabled = false;
                return;
            }

            if (convertedUrl) {
                URL.revokeObjectURL(convertedUrl);
            }

            convertedUrl = URL.createObjectURL(blob);

            const extension = format.split("/")[1];

            convertDownload.href = convertedUrl;
            convertDownload.download = `imagefit-converted.${extension}`;
            convertDownload.style.display = "inline-block";

            convertStatus.textContent =
                `Success! Image converted to ${extension.toUpperCase()}.`;

            convertBtn.disabled = false;

        }, format, 0.92);

    } catch (error) {

        convertStatus.textContent = "Something went wrong.";
        convertBtn.disabled = false;

    }
});
removeImageBtn.addEventListener("click", function () {
    selectedImage = null;
    imageInput.value = "";

    imagePreview.src = "";

if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
}

previewWrapper.style.display = "none";

    imageDetails.textContent = "";
    compressStatus.textContent = "";

    downloadBtn.style.display = "none";

    if (compressedUrl) {
        URL.revokeObjectURL(compressedUrl);
        compressedUrl = null;
    }
});
removeConvertImage.addEventListener("click", function () {
    convertInput.value = "";
    convertImage = null;

    convertPreview.src = "";
    convertPreviewWrapper.style.display = "none";

    convertDetails.textContent = "";
    convertStatus.textContent = "";

    convertDownload.style.display = "none";

    if (convertedUrl) {
        URL.revokeObjectURL(convertedUrl);
        convertedUrl = null;
    }

    if (convertPreviewUrl) {
        URL.revokeObjectURL(convertPreviewUrl);
        convertPreviewUrl = null;
    }
});
removeResizeImage.addEventListener("click", function () {
    resizeInput.value = "";
    resizeImage = null;

    resizePreview.src = "";
    resizePreviewWrapper.style.display = "none";

    resizeWidth.value = "";
    resizeHeight.value = "";
    resizeDetails.textContent = "";
    resizeStatus.textContent = "";

    resizeDownload.style.display = "none";

    if (resizedUrl) {
        URL.revokeObjectURL(resizedUrl);
        resizedUrl = null;
    }

    if (resizeSourceUrl) {
        URL.revokeObjectURL(resizeSourceUrl);
        resizeSourceUrl = null;
    }

    originalRatio = 1;
});