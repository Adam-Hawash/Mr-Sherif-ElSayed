const PDF_WORKER_SRC = "/pdf.worker.min.mjs";
export async function openPdf(file) {
  var pdfjs = await import("pdfjs-dist");
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
  } catch (e) {
  }
  var data = await file.arrayBuffer();
  var doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
  return { numPages: doc.numPages || 0, doc };
}
export async function renderPageToJpeg(doc, pageNumber, maxDim = 1400, quality = 0.72) {
  return renderPageToImage(doc, pageNumber, maxDim, "image/jpeg", quality, 3);
}
export async function renderPageToPng(doc, pageNumber, maxDim = 3200, maxScale = 4) {
  return renderPageToImage(doc, pageNumber, maxDim, "image/png", 1, maxScale);
}
async function renderPageToImage(doc, pageNumber, maxDim, format, quality, maxScale) {
  var page = await doc.getPage(pageNumber);
  var baseViewport = page.getViewport({ scale: 1 });
  var longest = Math.max(baseViewport.width, baseViewport.height) || maxDim;
  var scale = Math.min(maxScale, maxDim / longest);
  if (!isFinite(scale) || scale <= 0) scale = 1;
  var viewport = page.getViewport({ scale });
  var canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  var ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("\u0645\u062A\u0635\u0641\u062D\u0643 \u0645\u0634 \u0645\u062F\u0639\u0645 \u0631\u0633\u0645 \u0627\u0644\u0635\u0641\u062D\u0627\u062A (canvas)");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  var dataUrl = canvas.toDataURL(format, quality);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}
