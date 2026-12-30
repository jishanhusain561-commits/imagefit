(() => {
  "use strict";
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
  const $ = (id) => document.getElementById(id);
  const setStatus = (element, message, state = "info") => {
    if (!element) return;
    element.textContent = message;
    element.dataset.state = state;
  };
  const showFileInfo = (element, file, dimensions = "") => {
    if (!element) return;
    const kb = (file.size / 1024).toFixed(1);
    element.textContent = `${file.name} · ${kb} KB${dimensions ? ` · ${dimensions}` : ""}`;
  };
  const validateFile = (file, status) => {
    if (!file) return false;
    if (!ALLOWED_TYPES.has(file.type)) {
      setStatus(status, "Choose a JPG, PNG or WebP image.", "error");
      return false;
    }
    if (file.size > MAX_FILE_BYTES) {
      setStatus(status, "This image is larger than 20 MB. Choose a smaller file.", "error");
      return false;
    }
    return true;
  };
  const loadImage = (file) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This image could not be opened. Try another file.")); };
    image.src = url;
  });
  const canvasBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The browser could not create the image. Try another file.")), type, quality);
  });
  const makeCanvas = (image, width, height, fillWhite = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: !fillWhite });
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    if (fillWhite) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height); }
    ctx.drawImage(image, 0, 0, width, height);
    return canvas;
  };
  const downloadResult = (link, blob, filename) => {
    if (link.dataset.objectUrl) URL.revokeObjectURL(link.dataset.objectUrl);
    const url = URL.createObjectURL(blob);
    link.dataset.objectUrl = url;
    link.href = url;
    link.download = filename;
    link.style.display = "inline-flex";
  };
  const hideDownload = (link) => {
    if (!link) return;
    link.style.display = "none";
    link.removeAttribute("href");
    if (link.dataset.objectUrl) { URL.revokeObjectURL(link.dataset.objectUrl); delete link.dataset.objectUrl; }
  };
  const previewFile = (file, imageEl, wrap) => {
    if (!imageEl || !wrap) return;
    if (imageEl.dataset.objectUrl) URL.revokeObjectURL(imageEl.dataset.objectUrl);
    const url = URL.createObjectURL(file);
    imageEl.dataset.objectUrl = url;
    imageEl.src = url;
    wrap.style.display = "block";
  };
  const clearPreview = (imageEl, wrap) => {
    if (!imageEl) return;
    if (imageEl.dataset.objectUrl) { URL.revokeObjectURL(imageEl.dataset.objectUrl); delete imageEl.dataset.objectUrl; }
    imageEl.removeAttribute("src");
    if (wrap) wrap.style.display = "none";
  };
  const validDimensions = (width, height) => Number.isInteger(width) && Number.isInteger(height) && width >= 1 && height >= 1 && width <= 10000 && height <= 10000 && width * height <= 40000000;

  function initCompressor() {
    const input = $("compressorInput"); if (!input) return;
    const info = $("compressorFileInfo"), preview = $("compressorPreview"), wrap = $("compressorPreviewWrap");
    const remove = $("compressorRemove"), target = $("compressorTargetKB"), button = $("compressorBtn");
    const status = $("compressorStatus"), download = $("compressorDownload");
    let file = null;
    input.addEventListener("change", () => {
      file = input.files?.[0] || null; hideDownload(download); setStatus(status, "");
      if (!file) { clearPreview(preview, wrap); if (info) info.textContent = ""; return; }
      if (!validateFile(file, status)) { input.value = ""; file = null; if (info) info.textContent = ""; clearPreview(preview, wrap); return; }
      showFileInfo(info, file); previewFile(file, preview, wrap);
    });
    remove.addEventListener("click", () => { file = null; input.value = ""; if (info) info.textContent = ""; clearPreview(preview, wrap); hideDownload(download); setStatus(status, "Image removed."); });
    button.addEventListener("click", async () => {
      if (!file) { setStatus(status, "Choose an image first.", "error"); return; }
      const targetKB = Number(target.value);
      if (!Number.isFinite(targetKB) || targetKB < 5 || targetKB > 20000) { setStatus(status, "Enter a target between 5 KB and 20,000 KB.", "error"); return; }
      button.disabled = true; hideDownload(download); setStatus(status, "Compressing in your browser…");
      try {
        const image = await loadImage(file);
        const targetBytes = targetKB * 1024;
        let scale = 1, best = null;
        for (let pass = 0; pass < 18; pass++) {
          const width = Math.max(1, Math.round(image.naturalWidth * scale));
          const height = Math.max(1, Math.round(image.naturalHeight * scale));
          const canvas = makeCanvas(image, width, height, true);
          for (const quality of [0.90, 0.82, 0.74, 0.66, 0.58, 0.50, 0.42, 0.34, 0.26, 0.18]) {
            const blob = await canvasBlob(canvas, "image/jpeg", quality);
            if (!best || blob.size < best.size) best = blob;
            if (blob.size <= targetBytes) { best = blob; break; }
          }
          if (best && best.size <= targetBytes) break;
          scale *= 0.86;
        }
        if (!best) throw new Error("Compression did not produce an output. Try another image.");
        downloadResult(download, best, "imagefit-compressed.jpg");
        const resultKB = (best.size / 1024).toFixed(1);
        if (best.size <= targetBytes) setStatus(status, `Done. New file size: ${resultKB} KB. The JPEG download is ready.`, "success");
        else setStatus(status, `Closest result: ${resultKB} KB. The target could not be reached without more reduction; review the image before use.`, "info");
      } catch (error) { setStatus(status, error.message || "Compression failed. Please try again.", "error"); }
      finally { button.disabled = false; }
    });
  }

  function initResizer() {
    const input = $("resizerInput"); if (!input) return;
    const info = $("resizerFileInfo"), preview = $("resizerPreview"), wrap = $("resizerPreviewWrap");
    const remove = $("resizerRemove"), widthInput = $("resizerWidth"), heightInput = $("resizerHeight");
    const lock = $("resizerLockRatio"), button = $("resizerBtn"), status = $("resizerStatus"), download = $("resizerDownload");
    let file = null, ratio = 1, loadToken = 0;
    input.addEventListener("change", async () => {
      const token = ++loadToken;
      file = input.files?.[0] || null; hideDownload(download); setStatus(status, "");
      if (!file) { if (info) info.textContent = ""; clearPreview(preview, wrap); return; }
      if (!validateFile(file, status)) { input.value = ""; file = null; if (info) info.textContent = ""; clearPreview(preview, wrap); return; }
      previewFile(file, preview, wrap); showFileInfo(info, file);
      try {
        const image = await loadImage(file);
        if (token !== loadToken) return;
        ratio = image.naturalWidth / image.naturalHeight;
        widthInput.value = image.naturalWidth; heightInput.value = image.naturalHeight;
        if (info) info.textContent += ` · ${image.naturalWidth} × ${image.naturalHeight} px`;
      } catch (error) {
        if (token !== loadToken) return;
        file = null; setStatus(status, error.message, "error");
      }
    });
    widthInput.addEventListener("input", () => { if (lock.checked && file && Number(widthInput.value) > 0) heightInput.value = Math.max(1, Math.round(Number(widthInput.value) / ratio)); });
    heightInput.addEventListener("input", () => { if (lock.checked && file && Number(heightInput.value) > 0) widthInput.value = Math.max(1, Math.round(Number(heightInput.value) * ratio)); });
    remove.addEventListener("click", () => { loadToken++; file = null; input.value = ""; widthInput.value = ""; heightInput.value = ""; if (info) info.textContent = ""; clearPreview(preview, wrap); hideDownload(download); setStatus(status, "Image removed."); });
    button.addEventListener("click", async () => {
      if (!file) { setStatus(status, "Choose an image first.", "error"); return; }
      const width = Number(widthInput.value), height = Number(heightInput.value);
      if (!validDimensions(width, height)) { setStatus(status, "Enter dimensions from 1 to 10,000 pixels, with a maximum of 40 megapixels.", "error"); return; }
      button.disabled = true; hideDownload(download); setStatus(status, "Resizing in your browser…");
      try {
        const image = await loadImage(file);
        const canvas = makeCanvas(image, width, height, false);
        const type = file.type === "image/png" ? "image/png" : file.type === "image/webp" ? "image/webp" : "image/jpeg";
        const blob = await canvasBlob(canvas, type, 0.92);
        const ext = type.split("/")[1]; downloadResult(download, blob, `imagefit-resized.${ext}`);
        setStatus(status, `Done. New dimensions: ${width} × ${height} px.`, "success");
      } catch (error) { setStatus(status, error.message || "Resizing failed. Please try again.", "error"); }
      finally { button.disabled = false; }
    });
  }

  function initConverter() {
    const input = $("converterInput"); if (!input) return;
    const info = $("converterFileInfo"), preview = $("converterPreview"), wrap = $("converterPreviewWrap");
    const remove = $("converterRemove"), format = $("converterFormat"), button = $("converterBtn");
    const status = $("converterStatus"), download = $("converterDownload");
    let file = null;
    input.addEventListener("change", () => {
      file = input.files?.[0] || null; hideDownload(download); setStatus(status, "");
      if (!file) { clearPreview(preview, wrap); if (info) info.textContent = ""; return; }
      if (!validateFile(file, status)) { input.value = ""; file = null; if (info) info.textContent = ""; clearPreview(preview, wrap); return; }
      showFileInfo(info, file); previewFile(file, preview, wrap);
    });
    remove.addEventListener("click", () => { file = null; input.value = ""; if (info) info.textContent = ""; clearPreview(preview, wrap); hideDownload(download); setStatus(status, "Image removed."); });
    button.addEventListener("click", async () => {
      if (!file) { setStatus(status, "Choose an image first.", "error"); return; }
      button.disabled = true; hideDownload(download); setStatus(status, "Converting in your browser…");
      try {
        const image = await loadImage(file), type = format.value;
        const canvas = makeCanvas(image, image.naturalWidth, image.naturalHeight, type === "image/jpeg");
        const blob = await canvasBlob(canvas, type, 0.92);
        const actualType = blob.type || type;
        const ext = actualType.split("/")[1] || type.split("/")[1];
        downloadResult(download, blob, `imagefit-converted.${ext}`);
        setStatus(status, `Done. Your ${ext.toUpperCase()} file is ready to download.`, "success");
      } catch (error) { setStatus(status, error.message || "Conversion failed. Please try again.", "error"); }
      finally { button.disabled = false; }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const year = new Date().getFullYear(); document.querySelectorAll("[data-year]").forEach(el => el.textContent = year);
    initCompressor(); initResizer(); initConverter();
  });
})();
