"use client";
import { useState, useRef } from "react";
import { Calculator, X, Delete, CornerDownLeft, Image as ImageIcon, Camera, Loader2, Eye, ArrowDownToLine } from "lucide-react";
import { chunkedUpload } from "@/lib/chunked-upload";
import { FractionText, hasMathMarkup } from "@/components/FractionText";
import { notifyPickerOpen, notifyPickerClose } from "@/components/student/useAntiCheat";
import { toast } from "sonner";
const SUP_MAP = {
  "0": "\u2070",
  "1": "\xB9",
  "2": "\xB2",
  "3": "\xB3",
  "4": "\u2074",
  "5": "\u2075",
  "6": "\u2076",
  "7": "\u2077",
  "8": "\u2078",
  "9": "\u2079"
};
const SUP_CHARS = "\u2070\xB9\xB2\xB3\u2074\u2075\u2076\u2077\u2078\u2079";
const SYMBOL_GROUPS = [
  {
    title: "Numbers & Operations",
    symbols: [
      { label: "1", insert: "1", hint: "One" },
      { label: "2", insert: "2", hint: "Two" },
      { label: "3", insert: "3", hint: "Three" },
      { label: "4", insert: "4", hint: "Four" },
      { label: "5", insert: "5", hint: "Five" },
      { label: "6", insert: "6", hint: "Six" },
      { label: "7", insert: "7", hint: "Seven" },
      { label: "8", insert: "8", hint: "Eight" },
      { label: "9", insert: "9", hint: "Nine" },
      { label: "0", insert: "0", hint: "Zero" },
      { label: ".", insert: ".", hint: "Decimal point" },
      { label: ",", insert: ",", hint: "Comma" },
      { label: "+", insert: "+", hint: "Plus" },
      { label: "\u2212", insert: "-", hint: "Minus" },
      { label: "\xD7", insert: "\xD7", hint: "Multiply" },
      { label: "\xF7", insert: "\xF7", hint: "Divide" },
      { label: "=", insert: "=", hint: "Equals" },
      { label: "\u2260", insert: "\u2260", hint: "Not equal" },
      { label: "<", insert: "<", hint: "Less than" },
      { label: ">", insert: ">", hint: "Greater than" },
      { label: "\u2264", insert: "\u2264", hint: "Less than or equal" },
      { label: "\u2265", insert: "\u2265", hint: "Greater than or equal" },
      { label: "\xB1", insert: "\xB1", hint: "Plus or minus" },
      { label: "(", insert: "(", hint: "Open parenthesis" },
      { label: ")", insert: ")", hint: "Close parenthesis" }
    ]
  },
  {
    title: "Powers & Roots",
    symbols: [
      { label: "x^n", insert: "^", hint: "Power - type number after ^" },
      { label: "x^2", insert: "^2", hint: "Squared" },
      { label: "x^3", insert: "^3", hint: "Cubed" },
      { label: "x^4", insert: "^4", hint: "Power 4" },
      { label: "x^5", insert: "^5", hint: "Power 5" },
      { label: "x^6", insert: "^6", hint: "Power 6" },
      { label: "\u221A", insert: "\u221A", hint: "Square root" },
      { label: "\u221B", insert: "\u221B", hint: "Cube root" },
      { label: "\u221C", insert: "\u221C", hint: "Fourth root" }
    ]
  },
  {
    title: "Advanced Symbols",
    symbols: [
      { label: "\u2211", insert: "\u2211", hint: "Sigma" },
      { label: "\u222B", insert: "\u222B", hint: "Integral" },
      { label: "\u0394", insert: "\u0394", hint: "Delta" },
      { label: "\u03B8", insert: "\u03B8", hint: "Theta" },
      { label: "\u03B1", insert: "\u03B1", hint: "Alpha" },
      { label: "\u03B2", insert: "\u03B2", hint: "Beta" },
      { label: "\u03B3", insert: "\u03B3", hint: "Gamma" },
      { label: "\u03BB", insert: "\u03BB", hint: "Lambda" },
      { label: "\u03BC", insert: "\u03BC", hint: "Mu" },
      { label: "\u03C3", insert: "\u03C3", hint: "Sigma" },
      { label: "\u03C6", insert: "\u03C6", hint: "Phi" },
      { label: "\u03C9", insert: "\u03C9", hint: "Omega" }
    ]
  },
  {
    title: "Angles & Ratios",
    symbols: [
      { label: "\xB0", insert: "\xB0", hint: "Degree" },
      { label: "\u2220", insert: "\u2220", hint: "Angle" },
      { label: "\u22A5", insert: "\u22A5", hint: "Perpendicular" },
      { label: "\u2225", insert: "\u2225", hint: "Parallel" },
      { label: "sin", insert: "sin", hint: "Sine" },
      { label: "cos", insert: "cos", hint: "Cosine" },
      { label: "tan", insert: "tan", hint: "Tangent" },
      { label: "log", insert: "log", hint: "Logarithm" },
      { label: "ln", insert: "ln", hint: "Natural log" },
      { label: "|x|", insert: "|", hint: "Absolute value" },
      { label: "gcd", insert: "gcd", hint: "GCD" },
      { label: "lcm", insert: "lcm", hint: "LCM" }
    ]
  },
  {
    title: "Numbers",
    symbols: [
      { label: "0", insert: "0" },
      { label: "1", insert: "1" },
      { label: "2", insert: "2" },
      { label: "3", insert: "3" },
      { label: "4", insert: "4" },
      { label: "5", insert: "5" },
      { label: "6", insert: "6" },
      { label: "7", insert: "7" },
      { label: "8", insert: "8" },
      { label: "9", insert: "9" },
      { label: ".", insert: "." },
      { label: ",", insert: "," }
    ]
  }
];
export function MathKeyboard({ value, onChange, placeholder = "Type your answer here...", rows = 4, onImageUpload, onUploadStateChange }) {
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [activeGroup, setActiveGroup] = useState(0);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [camOpen, setCamOpen] = useState(false);
  const [camError, setCamError] = useState("");
  const [camStarting, setCamStarting] = useState(false);
  const [camFacing, setCamFacing] = useState("environment");
  const camVideoRef = useRef(null);
  const camStreamRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadedImage, setUploadedImage] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [showFraction, setShowFraction] = useState(false);
  const [fractionTop, setFractionTop] = useState("");
  const [fractionBottom, setFractionBottom] = useState("");
  const [powerMode, setPowerMode] = useState(false);
  const syncPowerModeFromCursor = function() {
    var ref = textareaRef.current;
    if (!ref) return;
    var pos = ref.selectionStart;
    var before = pos > 0 ? value[pos - 1] : "";
    setPowerMode(SUP_CHARS.indexOf(before) !== -1);
  };
  const insertSupDigit = function(digit) {
    var sup = SUP_MAP[digit];
    if (!sup) return;
    if (!textareaRef.current) {
      onChange(value + sup);
      return;
    }
    var start = textareaRef.current.selectionStart;
    var end = textareaRef.current.selectionEnd;
    var newValue = value.substring(0, start) + sup + value.substring(end);
    onChange(newValue);
    setTimeout(function() {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(start + 1, start + 1);
      }
    }, 0);
  };
  const insertSymbol = (symbol) => {
    if (!textareaRef.current) {
      onChange(value + symbol);
      return;
    }
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const charBefore = start > 0 ? value[start - 1] : "";
    let actualSymbol = symbol;
    if (charBefore === "\u221A") {
      if (symbol === "3") {
        const newValue2 = value.substring(0, start - 1) + "\u221B" + value.substring(end);
        onChange(newValue2);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(start, start);
          }
        }, 0);
        return;
      } else if (symbol === "4") {
        const newValue2 = value.substring(0, start - 1) + "\u221C" + value.substring(end);
        onChange(newValue2);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(start, start);
          }
        }, 0);
        return;
      } else if (symbol === "2") {
        const newValue2 = value.substring(0, start) + symbol + value.substring(end);
        onChange(newValue2);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(start + 1, start + 1);
          }
        }, 0);
        return;
      }
    }
    if (charBefore === "^") {
      if (SUP_MAP[symbol]) {
        const newValue2 = value.substring(0, start - 1) + SUP_MAP[symbol] + value.substring(end);
        onChange(newValue2);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(start, start);
          }
        }, 0);
        return;
      }
    }
    if (symbol === "\xD7" || symbol === "\xF7" || symbol === "+" || symbol === "-") {
      const charAfter = end < value.length ? value[end] : "";
      const hasNumBefore = /[0-9²³⁴⁵⁶⁷⁸⁹⁰¹]/.test(charBefore);
      const hasNumAfter = /[0-9a-zA-Z(√∑∫π]/.test(charAfter);
      if (hasNumBefore && hasNumAfter) {
        actualSymbol = " " + symbol + " ";
      }
    }
    if (symbol === "(" && start >= 3) {
      const prevThree = value.substring(start - 3, start).toLowerCase();
      if (["sin", "cos", "tan", "log", "lcm", "gcd"].includes(prevThree)) {
        actualSymbol = "(";
      }
    }
    const newValue = value.substring(0, start) + actualSymbol + value.substring(end);
    onChange(newValue);
    setCursorPos(start + actualSymbol.length);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(start + actualSymbol.length, start + actualSymbol.length);
      }
    }, 0);
  };
  const handleBackspace = () => {
    if (!textareaRef.current) {
      onChange(value.slice(0, -1));
      return;
    }
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    if (start === end && start > 0) {
      const newValue = value.substring(0, start - 1) + value.substring(end);
      onChange(newValue);
      setCursorPos(start - 1);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(start - 1, start - 1);
        }
      }, 0);
    } else if (start !== end) {
      const newValue = value.substring(0, start) + value.substring(end);
      onChange(newValue);
      setCursorPos(start);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(start, start);
        }
      }, 0);
    }
  };
  const handleEnter = () => {
    insertSymbol("\n");
  };
  const handleFractionInsert = () => {
    var top = fractionTop.trim();
    var bottom = fractionBottom.trim();
    if (top && bottom) {
      var fraction = " \\frac{" + top + "}{" + bottom + "} ";
      insertSymbol(fraction);
    }
    setFractionTop("");
    setFractionBottom("");
    setShowFraction(false);
  };
  const compressImageFile = async (file) => {
    try {
      if (!file.type || file.type.indexOf("image/") !== 0 || file.type === "image/gif") return file;
      if (file.size <= 400 * 1024) return file;
      var imgUrl = URL.createObjectURL(file);
      try {
        var img = await new Promise(function(resolve, reject) {
          var image = new Image();
          image.onload = function() {
            resolve(image);
          };
          image.onerror = function() {
            reject(new Error("decode failed"));
          };
          image.src = imgUrl;
        });
        var maxSide = 1600;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (!w || !h) return file;
        var scale = Math.min(1, maxSide / Math.max(w, h));
        if (scale >= 1 && file.size <= 1.5 * 1024 * 1024) return file;
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        var ctx = canvas.getContext("2d");
        if (!ctx) return file;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var blob = await new Promise(function(resolve) {
          canvas.toBlob(resolve, "image/jpeg", 0.75);
        });
        if (!blob || blob.size <= 0) return file;
        if (blob.size >= file.size) return file;
        var baseName = String(file.name || "paper.jpg").replace(/\.[^.]+$/, "");
        return new File([blob], baseName + ".jpg", { type: "image/jpeg" });
      } finally {
        try {
          URL.revokeObjectURL(imgUrl);
        } catch (e2) {
        }
      }
    } catch (e) {
      return file;
    }
  };
  const stopCamStream = function() {
    try {
      if (camStreamRef.current) {
        var tracks = camStreamRef.current.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
        camStreamRef.current = null;
      }
    } catch (e) {
    }
  };
  const startCamera = async function(facing) {
    setCamError("");
    setCamStarting(true);
    try {
      stopCamStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("unsupported");
      }
      var stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      camStreamRef.current = stream;
      if (camVideoRef.current) {
        camVideoRef.current.srcObject = stream;
        try {
          await camVideoRef.current.play();
        } catch (e2) {
        }
      }
    } catch (err) {
      var ename = err && err.name ? String(err.name) : "";
      if (ename === "NotAllowedError" || ename === "PermissionDeniedError") {
        setCamError("\u0644\u0627\u0632\u0645 \u062A\u0633\u0645\u062D \u0644\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0627\u0644\u0623\u0648\u0644 \u2014 \u0627\u0636\u063A\u0637 \xAB\u0633\u0645\u0627\u062D / Allow\xBB \u0641\u064A \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0644\u064A \u0641\u0648\u0642\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u062F\u0648\u0633 \u0639\u0644\u0649 \u0632\u0631\u0627\u0631 \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u062A\u0627\u0646\u064A.");
      } else if (ename === "NotFoundError" || ename === "OverconstrainedError") {
        setCamError("\u0645\u0641\u064A\u0634 \u0643\u0627\u0645\u064A\u0631\u0627 \u0645\u062A\u0648\u0635\u0644\u0629 \u0628\u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0632\u0631\u0627\u0631 \xAB\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0648\u0631\u0642\u0629 \u0627\u0644\u062D\u0644\xBB \u0628\u062F\u0644\u0647\u0627.");
      } else {
        setCamError("\u0645\u0642\u062F\u0631\u0646\u0627\u0634 \u0646\u0641\u062A\u062D \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0639\u0644\u0649 \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0632\u0631\u0627\u0631 \u0627\u0644\u0631\u0641\u0639 \u0627\u0644\u0639\u0627\u062F\u064A \u0623\u0648 \u0643\u0627\u0645\u064A\u0631\u0627 \u0627\u0644\u062C\u0647\u0627\u0632 \u0645\u0646 \u0627\u0644\u0632\u0631\u0627\u0631 \u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A \u062A\u062D\u062A.");
      }
    } finally {
      setCamStarting(false);
    }
  };
  const openCamera = function() {
    notifyPickerOpen();
    try {
      toast.info("\u{1F4F8} \u0644\u0648 \u0638\u0647\u0631\u0644\u0643 \u0637\u0644\u0628 \u0625\u0630\u0646 \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0627\u0636\u063A\u0637 \xAB\u0633\u0645\u0627\u062D / Allow\xBB \u2014 \u0648\u0644\u0648 \u0633\u0645\u062D\u062A \u0642\u0628\u0644 \u0643\u062F\u0647 \u0647\u062A\u0641\u062A\u062D \u0639\u0644\u0649 \u0637\u0648\u0644", { duration: 5e3 });
    } catch (eT) {
    }
    setCamError("");
    setCamOpen(true);
    setTimeout(function() {
      startCamera(camFacing);
    }, 50);
  };
  const closeCamera = function() {
    setCamOpen(false);
    stopCamStream();
    notifyPickerClose();
  };
  const switchCamFacing = function() {
    var next = camFacing === "environment" ? "user" : "environment";
    setCamFacing(next);
    startCamera(next);
  };
  const capturePhoto = async function() {
    var video = camVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    try {
      var canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      var ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      var blob = await new Promise(function(resolve) {
        canvas.toBlob(resolve, "image/jpeg", 0.92);
      });
      if (!blob || blob.size <= 0) return;
      var file = new File([blob], "camera-" + Date.now() + ".jpg", { type: "image/jpeg" });
      closeCamera();
      await uploadImageFiles([file]);
    } catch (e) {
    }
  };
  const uploadImageFiles = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadPct(0);
    if (onUploadStateChange) onUploadStateChange(true, 0);
    try {
      var newMarkers = "";
      var uploadedPaths = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) {
          alert("\u0628\u0631\u062C\u0627\u0621 \u0627\u062E\u062A\u064A\u0627\u0631 \u0635\u0648\u0631 \u0641\u0642\u0637: " + file.name);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          alert("\u062D\u062C\u0645 \u0627\u0644\u0635\u0648\u0631\u0629 " + file.name + " \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B (\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 10MB)");
          continue;
        }
        try {
          var fileToUpload = await compressImageFile(file);
          const data = await chunkedUpload(fileToUpload, "homework-answers", function(pct) {
            const overall = Math.max(1, Math.min(99, Math.round((i + pct / 100) / files.length * 100)));
            setUploadPct(overall);
            if (onUploadStateChange) onUploadStateChange(true, overall);
          }, void 0);
          uploadedPaths.push(data.filePath);
          newMarkers += "\n[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629: " + data.filePath + "]\n";
        } catch (err) {
          alert("\u0641\u0634\u0644 \u0631\u0641\u0639 " + file.name + ": " + (err.message || "\u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649"));
        }
      }
      if (newMarkers) {
        setUploadedImage(uploadedPaths[uploadedPaths.length - 1] || "");
        onChange(value + newMarkers);
        if (onImageUpload) {
          onImageUpload(uploadedPaths[0] || "");
        }
      }
    } finally {
      setUploading(false);
      setUploadPct(100);
      if (onUploadStateChange) onUploadStateChange(false, 100);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  };
  const handleImageUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadImageFiles(Array.from(files));
  };
  return <div className="w-full space-y-2">
      {
    /* (2026-س2) إرشاد الحل بالصورة — بيظهر والخانة لسه فاضية:
       ده اللي بيخلي الطالب اللي «ما بيعرفش يصور/يرفع» يعرف الخطوات
       من أول ثانية — اكتب في الكشكول ← صوّر/ارفع من الزرارين اللي تحت */
  }
      {!value && !uploading && <div className="flex items-start gap-2 p-2.5 rounded-lg border-2 border-sky-400/50 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-700/60" dir="rtl">
          <span className="text-lg leading-none mt-0.5">📸</span>
          <p className="text-xs sm:text-[13px] font-bold text-sky-800 dark:text-sky-200 leading-relaxed">
            اكتب حلك في كشكولك الأول ✍️ وبعدين صوّر الورقة بزرار
            <span className="mx-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white">📷 تصوير بالكاميرا</span>
            أو ارفع صورة جاهزة بزرار
            <span className="mx-1 px-1.5 py-0.5 rounded bg-amber-400 text-amber-950">📎 رفع صورة</span>
            — الصورة بتوصل للمستر تلقائيًا مع إجابتك
          </p>
        </div>}
      {
    /* Toolbar above textarea - not overlapping */
  }
      <div className="flex items-center gap-1.5 flex-wrap">
        {
    /* (2026-س2) زرار الكاميرا بقى أول زرار وأكبر وأوضح — ده الحل الأساسي
       لشكوى «الطلاب ما بيعرفوش يصوروا ورقة الحل»: زرار كبير بلون صريح
       ونص واضح بحد أدنى 44px لمس على الموبايل */
  }
        <button
    type="button"
    onClick={openCamera}
    disabled={uploading}
    className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg text-sm font-bold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 active:bg-emerald-800 transition-colors disabled:opacity-50"
    title="صوّر ورقة حلك بالكاميرا وارفعها"
  >
          <Camera className="h-4 w-4" />
          <span>📷 تصوير بالكاميرا</span>
        </button>
        <button
    type="button"
    onClick={function() {
      notifyPickerOpen();
      try {
        toast.info("\u{1F4F8} \u0644\u0648 \u0638\u0647\u0631\u0644\u0643 \u0637\u0644\u0628 \u0625\u0630\u0646 \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0623\u0648 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0636\u063A\u0637 \xAB\u0633\u0645\u0627\u062D / Allow\xBB \u2014 \u0639\u0634\u0627\u0646 \u062A\u0642\u062F\u0631 \u062A\u0635\u0648\u0631 \u0648\u0631\u0642\u0629 \u0627\u0644\u062D\u0644 \u0648\u062A\u0631\u0641\u0639\u0647\u0627", { duration: 5e3 });
      } catch (eT2) {
      }
      fileInputRef.current?.click();
    }}
    disabled={uploading}
    className="inline-flex items-center gap-2 px-3 min-h-[44px] rounded-lg text-sm font-bold border-2 border-amber-500/60 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors disabled:opacity-50"
    title="ارفع صورة ورقة الحل من الجهاز"
  >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
          <span>{uploading ? "\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0648\u0631\u0642\u0629... " + uploadPct + "%" : "\u{1F4CE} \u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644"}</span>
        </button>
        <button
    type="button"
    onClick={() => setShowKeyboard(!showKeyboard)}
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${showKeyboard ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
    title="آلة حاسبة للرموز الرياضية"
  >
          <Calculator className="h-3.5 w-3.5" />
          <span>Symbols</span>
        </button>
      </div>
      <input
    ref={fileInputRef}
    type="file"
    accept="image/*"
    multiple
    className="hidden"
    onChange={handleImageUpload}
  />
      {
    /* (2026-و73) مدخل الكاميرا — capture بيفتح كاميرا الجهاز على الموبايل
     * مباشرة، ونفس معالج الرفع بيشتغل معاه عادي */
  }
      <input
    ref={cameraInputRef}
    type="file"
    accept="image/*"
    capture="environment"
    multiple
    className="hidden"
    onChange={handleImageUpload}
  />
      {
    /* Textarea below the toolbar */
  }
      <div className="relative">
        <textarea
    ref={textareaRef}
    value={value}
    onChange={function(e) {
      if (powerMode) {
        setPowerMode(false);
      }
      var val = e.target.value;
      var converted = val.replace(/\^([0-9]+)/g, function(match, digits) {
        var result = "";
        for (var i = 0; i < digits.length; i++) {
          result += SUP_MAP[digits[i]] || digits[i];
        }
        return result;
      });
      converted = converted.replace(/√3/g, "\u221B").replace(/√4/g, "\u221C");
      onChange(converted);
    }}
    onKeyDown={function(e) {
      if (powerMode && e.key === "ArrowDown") {
        e.preventDefault();
        setPowerMode(false);
        return;
      }
      if (powerMode && e.key >= "0" && e.key <= "9" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        insertSupDigit(e.key);
        return;
      }
      if (powerMode && e.key.length === 1 && e.key !== "Backspace" && e.key !== "Delete") {
        setPowerMode(false);
      }
    }}
    onClick={syncPowerModeFromCursor}
    onKeyUp={function(e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") {
        syncPowerModeFromCursor();
      }
    }}
    placeholder={placeholder}
    rows={rows}
    className="w-full min-h-[120px] p-3 text-sm rounded-lg border border-border bg-background text-foreground resize-y font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
    dir="auto"
  />
      </div>

      {
    /* Live rendered preview — shows fractions stacked / powers as superscripts exactly like the student sees */
  }
      {value && hasMathMarkup(value) && <div className="p-2 rounded-lg bg-muted/40 border border-border/40">
          <p className="text-[10px] font-semibold text-muted-foreground mb-1 flex items-center gap-1"><Eye className="h-3 w-3" /> المعاينة (زي ما الطالب هيشوفها):</p>
          <div className="text-sm text-foreground" dir="ltr" style={{ textAlign: "left" }}>
            <FractionText text={value} />
          </div>
        </div>}

      {
    /* شريط وضع الأس — زي الآلة الحاسبة: الأرقام بتتكتب أسّية لحد ما تخرج */
  }
      {powerMode && <div className="flex items-center gap-2 p-2 rounded-lg border-2 border-amber-500/60 bg-amber-50 dark:bg-amber-900/20 animate-pulse">
          <span className="text-base leading-none">ⁿ</span>
          <p className="text-xs font-bold text-amber-700 dark:text-amber-300 flex-1">
            وضع الأس مفعّل — كل رقم هيتكتب أس صغير. للخروج دوس ⬇ أو دوس بالماوس في مكان تاني في النص.
          </p>
          <button
    type="button"
    onClick={function() {
      setPowerMode(false);
      if (textareaRef.current) textareaRef.current.focus();
    }}
    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer"
    title="خروج من وضع الأس — الأرقام بترجع عادية"
  >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            خروج من الأس
          </button>
        </div>}

      {uploadedImage && <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/40">
          <ImageIcon className="h-4 w-4 text-emerald-600" />
          <span className="text-xs text-emerald-700 dark:text-emerald-300">تم رفع الصورة بنجاح - هتظهر للأستاذ في التصحيح</span>
          <button
    type="button"
    onClick={() => {
      setUploadedImage("");
      if (onImageUpload) onImageUpload("");
    }}
    className="mr-auto text-xs text-red-500 hover:underline"
  >
            حذف
          </button>
        </div>}

      {showKeyboard && <div className="mt-2 border border-border rounded-lg bg-card shadow-lg overflow-hidden">
          {
    /* Group tabs */
  }
          <div className="flex overflow-x-auto border-b border-border bg-muted/30 custom-scrollbar">
            {SYMBOL_GROUPS.map((group, idx) => <button
    key={idx}
    type="button"
    onClick={() => setActiveGroup(idx)}
    className={`px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${activeGroup === idx ? "bg-card text-primary border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}
  >
                {group.title}
              </button>)}
          </div>

          {
    /* Symbols grid */
  }
          <div className="p-2">
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
              {SYMBOL_GROUPS[activeGroup].symbols.map((sym, idx) => {
    var isDigit = /^[0-9]$/.test(sym.insert);
    var isPowerBtn = sym.insert === "^";
    return <button
      key={idx}
      type="button"
      onClick={function() {
        if (isPowerBtn) {
          setPowerMode(function(v) {
            return !v;
          });
          setTimeout(function() {
            if (textareaRef.current) textareaRef.current.focus();
          }, 0);
          return;
        }
        if (powerMode && isDigit) {
          insertSupDigit(sym.insert);
          return;
        }
        if (powerMode && !isDigit) setPowerMode(false);
        insertSymbol(sym.insert);
      }}
      title={isPowerBtn ? powerMode ? "\u0648\u0636\u0639 \u0627\u0644\u0623\u0633 \u0645\u0641\u0639\u0651\u0644 \u2014 \u062F\u0648\u0633 \u062A\u0627\u0646\u064A \u0644\u0644\u062E\u0631\u0648\u062C" : "\u0623\u0633 \u2014 \u062A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647 \u0648\u062A\u0643\u062A\u0628 \u0627\u0644\u0623\u0633 \u0628\u0639\u062F\u062F \u0623\u0631\u0642\u0627\u0645 \u0645\u0627\u060C \u0648\u062A\u062E\u0631\u062C \u0628\u0640 \u2B07" : sym.hint || sym.label}
      className={"aspect-square flex items-center justify-center text-lg font-semibold rounded-md transition-colors border select-none " + (isPowerBtn && powerMode ? "bg-amber-500 text-white border-amber-600 shadow-inner animate-pulse" : isPowerBtn ? "bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-400 border-amber-500/30" : powerMode && isDigit ? "bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-400 border-amber-500/30" : "bg-muted/50 hover:bg-primary hover:text-primary-foreground border-border/50")}
    >
                    {isPowerBtn ? <span className="text-sm font-bold">xⁿ</span> : sym.label}
                  </button>;
  })}

              {
    /* Backspace button */
  }
              <button
    type="button"
    onClick={handleBackspace}
    title="حذف"
    className="aspect-square flex items-center justify-center bg-red-500/10 hover:bg-red-500/20 text-red-600 rounded-md transition-colors border border-red-500/20 select-none"
  >
                <Delete className="h-4 w-4" />
              </button>

              {
    /* Fraction button - opens popup with numerator/denominator */
  }
              <button
    type="button"
    onClick={() => setShowFraction(true)}
    title="Fraction - Numerator / Denominator"
    className="aspect-square flex flex-col items-center justify-center bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-md transition-colors border border-amber-500/20 select-none"
  >
                <span className="text-[10px] font-bold leading-none">a</span>
                <span className="w-5 border-t border-current my-0.5" />
                <span className="text-[10px] font-bold leading-none">b</span>
              </button>

              {
    /* Enter button */
  }
              <button
    type="button"
    onClick={handleEnter}
    title="سطر جديد"
    className="aspect-square flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 rounded-md transition-colors border border-emerald-500/20 select-none"
  >
                <CornerDownLeft className="h-4 w-4" />
              </button>
            </div>

            {
    /* Close button */
  }
            <button
    type="button"
    onClick={() => setShowKeyboard(false)}
    className="mt-2 w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-md transition-colors flex items-center justify-center gap-1.5"
  >
              <X className="h-3.5 w-3.5" />
              Close keyboard
            </button>
          </div>
        </div>}

      {
    /* Fraction popup - numerator on top, denominator below */
  }
      {showFraction && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowFraction(false)}>
          <div className="bg-card border border-border rounded-xl p-4 shadow-2xl w-full max-w-xs" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold">Enter Fraction</p>
              <button type="button" onClick={() => setShowFraction(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            {
    /* Fraction visual: box on top, line, box below */
  }
            <div className="flex flex-col items-center gap-1 mb-3">
              <input
    type="text"
    value={fractionTop}
    onChange={function(e) {
      setFractionTop(e.target.value);
    }}
    onKeyDown={function(e) {
      if (e.key === "Enter") {
        var b = document.getElementById("frac-bottom");
        if (b) b.focus();
      }
    }}
    placeholder="Numerator"
    dir="ltr"
    className="w-24 text-center text-lg font-bold px-2 py-1.5 rounded-md border-2 border-amber-500/40 bg-amber-50 dark:bg-amber-900/10 focus:outline-none focus:border-amber-500"
    autoFocus
  />
              <div className="w-32 h-0.5 bg-foreground" />
              <input
    id="frac-bottom"
    type="text"
    value={fractionBottom}
    onChange={function(e) {
      setFractionBottom(e.target.value);
    }}
    onKeyDown={function(e) {
      if (e.key === "Enter") handleFractionInsert();
    }}
    placeholder="Denominator"
    dir="ltr"
    className="w-24 text-center text-lg font-bold px-2 py-1.5 rounded-md border-2 border-amber-500/40 bg-amber-50 dark:bg-amber-900/10 focus:outline-none focus:border-amber-500"
  />
            </div>
            <button
    type="button"
    onClick={handleFractionInsert}
    disabled={!fractionTop.trim() || !fractionBottom.trim()}
    className="w-full py-2 text-sm font-bold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
  >
              Insert Fraction
            </button>
          </div>
        </div>}

      {
    /* (2026-و74) مودال الكاميرا الحقيقي — فيديو مباشر جوه الصفحة + زرار تصوير.
     * كده «تصوير بالكاميرا» بيفتح الكاميرا فعلًا على الديسكتوب والموبايل
     * (بدل منتقي الملفات) والطالب بيفضل جوه المنصة طول الوقت = مفيش خروج */
  }
      {camOpen && <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" dir="rtl">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/40">
              <p className="text-sm font-bold flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-600" />
                صوّر ورقة حلك
              </p>
              <button type="button" onClick={closeCamera} className="text-muted-foreground hover:text-foreground transition-colors" title="إغلاق الكاميرا">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative bg-black" style={{ minHeight: 260 }}>
              <video
    ref={camVideoRef}
    autoPlay
    playsInline
    muted
    className="w-full h-auto max-h-[55vh] object-contain"
    style={{ display: camStarting || camError ? "none" : "block" }}
  />
              {camStarting && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm font-medium">جاري فتح الكاميرا...</p>
                </div>}
              {!camStarting && camError && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <span className="text-4xl">📷</span>
                  <p className="text-sm text-white/90 leading-relaxed max-w-xs">{camError}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
    type="button"
    onClick={function() {
      startCamera(camFacing);
    }}
    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold transition-colors"
  >
                      جرب تاني
                    </button>
                    <button
    type="button"
    onClick={function() {
      notifyPickerClose();
      notifyPickerOpen();
      setCamOpen(false);
      stopCamStream();
      if (cameraInputRef.current) cameraInputRef.current.click();
    }}
    className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-bold transition-colors"
  >
                      كاميرا الجهاز
                    </button>
                  </div>
                </div>}
            </div>
            <div className="flex items-center justify-center gap-3 px-4 py-4 bg-muted/30">
              <button
    type="button"
    onClick={switchCamFacing}
    disabled={camStarting || !!camError}
    className="inline-flex items-center justify-center h-11 w-11 rounded-full bg-muted text-muted-foreground hover:bg-muted/80 transition-colors disabled:opacity-50"
    title="تبديل الكاميرا (أمامية/خلفية)"
  >
                <Camera className="h-4 w-4" />
              </button>
              <button
    type="button"
    onClick={capturePhoto}
    disabled={camStarting || !!camError}
    className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-base font-black shadow-lg transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
    title="التقاط الصورة ورفعها"
  >
                <Camera className="h-5 w-5" />
                تصوير
              </button>
              <div className="h-11 w-11" aria-hidden="true" />
            </div>
          </div>
        </div>}
    </div>;
}
