// Handwriting-style signature for prescription PDFs.
// The signature is generated automatically from the doctor's name on the
// prescription. It is a visual representation only, NOT a verified or
// cryptographic digital signature.

const SIGNATURE_FONT = {
  family: "MedCrossing Signature",
  url: "/fonts/mr-dafoe-latin-400.woff2",
};

const SIGNATURE_INK = "#12286b";
const MAX_IMAGE_WIDTH = 620;
const SIGNATURE_DISCLAIMER =
  "Handwriting-style visual signature, not a verified digital signature";

// The embedded font only covers Latin letters.
const SUPPORTED_NAME = /^[\p{Script=Latin}\s.'’-]+$/u;

// Accepts the doctor's name as printed on the prescription, e.g. "Dr. Ayesha Khan".
export const getSignatureName = (rawName = "") =>
  String(rawName || "")
    .replace(/^\s*((dr|doctor)\.?\s+)+/i, "")
    .replace(/\s+/g, " ")
    .trim();

export const isSignatureNameSupported = (name) =>
  Boolean(name) && SUPPORTED_NAME.test(name);

let fontPromise = null;
const loadSignatureFont = () => {
  if (!fontPromise) {
    const font = new FontFace(
      SIGNATURE_FONT.family,
      `url(${SIGNATURE_FONT.url}) format("woff2")`,
    );
    fontPromise = font.load().then((loaded) => {
      document.fonts.add(loaded);
      return loaded;
    });
    fontPromise.catch(() => {
      fontPromise = null;
    });
  }
  return fontPromise;
};

// Renders the name to a transparent PNG cropped to the ink, so the PDF can
// place it precisely and at any size.
export const renderSignatureImage = async (name) => {
  if (!isSignatureNameSupported(name)) {
    throw new Error("Signature name contains unsupported characters");
  }

  await loadSignatureFont();

  const fontSize = 140;
  const pad = 30;
  const fontSpec = `${fontSize}px "${SIGNATURE_FONT.family}"`;
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = fontSpec;
  const textWidth = Math.ceil(measure.measureText(name).width);

  const canvas = document.createElement("canvas");
  canvas.width = textWidth + pad * 2;
  canvas.height = Math.ceil(fontSize * 1.8) + pad * 2;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.font = fontSpec;
  ctx.fillStyle = SIGNATURE_INK;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(name, pad, pad + fontSize * 1.1);

  // Crop to the drawn pixels.
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) {
    throw new Error("Signature font did not render");
  }

  const cropWidth = maxX - minX + 1;
  const cropHeight = maxY - minY + 1;

  // ~300dpi at the largest printed size keeps the PDF small without softening
  // the strokes.
  const scale = Math.min(1, MAX_IMAGE_WIDTH / cropWidth);
  const outWidth = Math.max(1, Math.round(cropWidth * scale));
  const outHeight = Math.max(1, Math.round(cropHeight * scale));
  const cropped = document.createElement("canvas");
  cropped.width = outWidth;
  cropped.height = outHeight;
  const croppedCtx = cropped.getContext("2d");
  croppedCtx.imageSmoothingQuality = "high";
  croppedCtx.drawImage(canvas, minX, minY, cropWidth, cropHeight, 0, 0, outWidth, outHeight);

  return {
    dataUrl: cropped.toDataURL("image/png"),
    aspect: outWidth / outHeight,
    name,
  };
};

// Returns the rendered signature for the doctor's name, or null when it cannot
// be drawn (the PDF then keeps its blank signature line).
export const getDoctorSignature = async (doctorName) => {
  const name = getSignatureName(doctorName);
  if (!isSignatureNameSupported(name)) return null;
  try {
    return await renderSignatureImage(name);
  } catch (error) {
    console.error("Unable to render the doctor's signature for the prescription PDF:", error);
    return null;
  }
};

// Vertical space (mm) above the footer line that page content must leave free.
export const SIGNATURE_CLEARANCE = 28;

// Draws the signature with its "Doctor's Signature" label directly above the
// footer line; the small disclaimer sits just below the line.
// Returns false when there is no signature so the caller can draw the
// original blank signature line instead.
export const drawSignatureArea = (pdf, signature, { right, footerY }) => {
  if (!signature) return false;

  const maxWidth = 52;
  const maxHeight = 14;
  let height = maxHeight;
  let width = height * signature.aspect;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / signature.aspect;
  }

  pdf.addImage(
    signature.dataUrl,
    "PNG",
    right - width,
    footerY - 9 - height,
    width,
    height,
    `signature-${signature.name}`,
    "FAST",
  );

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(30, 30, 30);
  pdf.text("Doctor's Signature", right, footerY - 2.5, { align: "right" });
  pdf.setFontSize(6.5);
  pdf.setTextColor(120, 120, 120);
  pdf.text(SIGNATURE_DISCLAIMER, right, footerY + 8, { align: "right" });
  pdf.setTextColor(30, 30, 30);
  return true;
};
