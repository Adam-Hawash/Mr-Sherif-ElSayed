"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/useAuth";
import {
  CreditCard,
  Phone,
  CheckCircle2,
  AlertCircle,
  Check,
  Copy,
  Lock,
  ShieldCheck,
  Store,
  Image as ImageIcon,
  Trash2
} from "lucide-react";
import { PlatformLoader } from "@/components/PlatformLoader";
function PaymentContent() {
  const searchParams = useSearchParams();
  const { student } = useAuth();
  const paramVideoId = searchParams.get("videoId") || "";
  const paramTitle = searchParams.get("title") || "";
  const paramPrice = searchParams.get("price") || "";
  const [videoId, setVideoId] = useState(paramVideoId);
  const [videoTitle, setVideoTitle] = useState(paramTitle);
  const [amount, setAmount] = useState(paramPrice || "150");
  const [method, setMethod] = useState("\u0641\u0648\u062F\u0627\u0641\u0648\u0646 \u0643\u0627\u0634 (Vodafone Cash)");
  const [studentName, setStudentName] = useState(student?.name || "");
  const [studentPhone, setStudentPhone] = useState(student?.phone || "");
  const [studentGrade, setStudentGrade] = useState(student?.grade || "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  const [transactionRef, setTransactionRef] = useState("");
  const [note, setNote] = useState("");
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedText, setCopiedText] = useState("");
  const [myPayments, setMyPayments] = useState([]);
  useEffect(() => {
    if (paramVideoId) setVideoId(paramVideoId);
    if (paramTitle) setVideoTitle(paramTitle);
    if (paramPrice) setAmount(paramPrice);
  }, [paramVideoId, paramTitle, paramPrice]);
  useEffect(() => {
    if (student) {
      setStudentName(student.name);
      setStudentPhone(student.phone);
      setStudentGrade(student.grade);
      fetchMyPayments(student.id);
    }
  }, [student]);
  const fetchMyPayments = async (sId) => {
    try {
      const res = await fetch(`/api/payments?studentId=${sId}`);
      if (res.ok) {
        const data = await res.json();
        setMyPayments(data);
      }
    } catch (e) {
      console.error(e);
    }
  };
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(""), 2e3);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!studentPhone) {
      setErrorMsg("\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641");
      return;
    }
    if (!receiptFile) {
      setErrorMsg("\u0635\u0648\u0631\u0629 \u0648\u0635\u0644 \u0627\u0644\u062F\u0641\u0639 \u0625\u062C\u0628\u0627\u0631\u064A\u0629 \u2014 \u0627\u0631\u0641\u0639 \u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0631\u0633\u0627\u0644\u0629 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    try {
      setLoading(true);
      const fd = new FormData();
      fd.append("studentId", student?.id || "temp-" + Date.now());
      fd.append("studentName", studentName || "\u0637\u0627\u0644\u0628 \u062C\u062F\u064A\u062F");
      fd.append("studentPhone", studentPhone);
      fd.append("studentGrade", studentGrade);
      fd.append("method", method);
      fd.append("amount", String(Number(amount)));
      fd.append("videoId", videoId);
      fd.append("videoTitle", videoTitle || "\u062A\u0641\u0639\u064A\u0644 \u062F\u0631\u0633 \u062A\u0639\u0644\u064A\u0645\u064A");
      fd.append("notes", `${note} ${transactionRef ? `(\u0645\u0631\u062C\u0639 \u0627\u0644\u0639\u0645\u0644\u064A\u0629: ${transactionRef})` : ""}`.trim());
      fd.append("receipt", receiptFile);
      const res = await fetch("/api/payments", {
        method: "POST",
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "\u0641\u0634\u0644 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628");
      setSuccessMsg("\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u0645\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u0648\u0635\u0644 \u0628\u0646\u062C\u0627\u062D! \u0648\u0635\u0644 \u0644\u0644\u0645\u0633\u062A\u0631 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0627\u062A \u0648\u0647\u064A\u062A\u0645 \u0627\u0644\u062A\u0623\u0643\u064A\u062F \u0648\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0641\u0648\u0631\u064B\u0627.");
      setTransactionRef("");
      setNote("");
      setReceiptFile(null);
      setReceiptPreview("");
      if (student?.id) fetchMyPayments(student.id);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };
  return <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10" dir="rtl">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          بوابة الدفع والتفعيل المعتمدة
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
          تفعيل الفيديوهات والدروس التعليمية
        </h1>
        <p className="text-slate-600 text-sm max-w-xl mx-auto">
          اختر وسيلة الدفع المناسبة لك من الخيارات الثلاثة المعتمدة في مصر (فودافون كاش، إنستاباي، فوري)
        </p>
      </div>

      {videoId && <div className="p-5 rounded-3xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-amber-800 font-bold block">الفيديو المراد شراؤه وتفعيله:</span>
              <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">{videoTitle}</h3>
            </div>
          </div>
          <div className="text-right sm:text-left bg-white px-4 py-2 rounded-2xl border border-amber-200">
            <span className="text-xs text-amber-700 block font-bold">المبلغ المطلوب:</span>
            <span className="text-xl font-black text-amber-900">{amount} ج.م</span>
          </div>
        </div>}

      {
    /* 3 طرق دفع معتمدة */
  }
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {
    /* 1. Vodafone Cash */
  }
        <div className="p-6 rounded-3xl bg-gradient-to-br from-red-600 via-red-500 to-rose-600 text-white shadow-lg space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-xl">
                1. فودافون كاش
              </span>
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-red-100 block font-semibold">رقم محفظة فودافون كاش:</span>
              <div className="text-2xl font-black tracking-wider mt-1 font-mono">01012345678</div>
            </div>
            <p className="text-xs text-red-100">
              كود التحويل السريع: <span className="font-mono font-bold bg-black/20 px-1 py-0.5 rounded">#المبلغ*الرقم*7*9*</span>
            </p>
          </div>
          <button
    type="button"
    onClick={() => copyToClipboard("01012345678", "vodafone")}
    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-red-600 hover:bg-red-50 font-black text-xs transition-all"
  >
            {copiedText === "vodafone" ? <><Check className="w-4 h-4" /> تم نسخ الرقم!</> : <><Copy className="w-4 h-4" /> نسخ رقم فودافون كاش</>}
          </button>
        </div>

        {
    /* 2. InstaPay */
  }
        <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-700 via-indigo-600 to-indigo-800 text-white shadow-lg space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-xl">
                2. إنستاباي - InstaPay
              </span>
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-purple-100 block font-semibold">عنوان الدفع اللحظي (IPA):</span>
              <div className="text-xl font-black tracking-wider mt-1 font-mono truncate">mathsgenius@instapay</div>
            </div>
            <p className="text-xs text-purple-100">تحويل فوري مجاني من أي تطبيق بنكي أو محفظة.</p>
          </div>
          <button
    type="button"
    onClick={() => copyToClipboard("mathsgenius@instapay", "instapay")}
    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-purple-700 hover:bg-purple-50 font-black text-xs transition-all"
  >
            {copiedText === "instapay" ? <><Check className="w-4 h-4" /> تم النسخ!</> : <><Copy className="w-4 h-4" /> نسخ عنوان إنستاباي</>}
          </button>
        </div>

        {
    /* 3. Fawry */
  }
        <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500 via-amber-600 to-yellow-600 text-white shadow-lg space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-xl">
                3. فوري - Fawry
              </span>
              <Store className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-amber-100 block font-semibold">رقم التحويل / كود فوري:</span>
              <div className="text-2xl font-black tracking-wider mt-1 font-mono">01012345678</div>
            </div>
            <p className="text-xs text-amber-100">ادفع من أي منفذ فوري أو ماكينة فوري بلس بالرقم أعلاه.</p>
          </div>
          <button
    type="button"
    onClick={() => copyToClipboard("01012345678", "fawry")}
    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-amber-800 hover:bg-amber-50 font-black text-xs transition-all"
  >
            {copiedText === "fawry" ? <><Check className="w-4 h-4" /> تم نسخ الرقم!</> : <><Copy className="w-4 h-4" /> نسخ رقم فوري</>}
          </button>
        </div>
      </div>

      {
    /* نموذج الإرسال */
  }
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <h2 className="text-xl font-black text-slate-900 border-b pb-4">
          نموذج تأكيد التحويل وتفعيل الفيديو
        </h2>

        {successMsg && <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            {successMsg}
          </div>}

        {errorMsg && <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-bold flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            {errorMsg}
          </div>}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم الطالب</label>
              <input
    type="text"
    value={studentName}
    onChange={(e) => setStudentName(e.target.value)}
    placeholder="أحمد محمد"
    required
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold bg-slate-50"
  />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف المسجل بالمنصة</label>
              <input
    type="tel"
    value={studentPhone}
    onChange={(e) => setStudentPhone(e.target.value)}
    placeholder="010xxxxxxxx"
    required
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-mono bg-slate-50"
  />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">طريقة التحويل</label>
              <select
    value={method}
    onChange={(e) => setMethod(e.target.value)}
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold bg-white"
  >
                <option value="فودافون كاش (Vodafone Cash)">📱 1. فودافون كاش (Vodafone Cash)</option>
                <option value="إنستاباي (InstaPay)">⚡ 2. إنستاباي (InstaPay)</option>
                <option value="فوري (Fawry)">🏪 3. فوري (Fawry / FawryPay)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">المبلغ المحول (ج.م)</label>
              <input
    type="number"
    value={amount}
    onChange={(e) => setAmount(e.target.value)}
    required
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-black bg-slate-50"
  />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">مرجع عملية التحويل (اختياري)</label>
              <input
    type="text"
    value={transactionRef}
    onChange={(e) => setTransactionRef(e.target.value)}
    placeholder="رقم العملية من رسالة المحفظة"
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-mono bg-slate-50"
  />
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                مرجع العملية = الرقم اللي بييجي في رسالة تأكيد التحويل من المحفظة أو البنك — اختياري بس بيسرّع التأكيد
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                صورة وصل الدفع <span className="text-red-600">(إجباري)</span>
              </label>
              <input
    type="file"
    accept="image/*"
    onChange={(e) => {
      const f = e.target.files?.[0] || null;
      if (!f) {
        setReceiptFile(null);
        setReceiptPreview("");
        return;
      }
      if (f.type.indexOf("image/") !== 0) {
        setErrorMsg("\u0644\u0627\u0632\u0645 \u0635\u0648\u0631\u0629 \u2014 \u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0631\u0633\u0627\u0644\u0629 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644");
        return;
      }
      if (f.size > 10 * 1024 * 1024) {
        setErrorMsg("\u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631\u0629 \u0623\u0648\u064A \u2014 \u0623\u0642\u0635\u0649 \u062D\u062F 10 \u0645\u064A\u062C\u0627");
        return;
      }
      setErrorMsg("");
      setReceiptFile(f);
      try {
        setReceiptPreview(URL.createObjectURL(f));
      } catch {
        setReceiptPreview("");
      }
    }}
    className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold bg-slate-50 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white file:font-bold file:text-xs"
  />
              {receiptPreview && <div className="relative mt-2 rounded-xl overflow-hidden border">
                  {
    /* eslint-disable-next-line @next/next/no-img-element */
  }
                  <img src={receiptPreview} alt="وصل الدفع" className="w-full max-h-44 object-contain bg-slate-50" />
                  <button
    type="button"
    onClick={() => {
      setReceiptFile(null);
      setReceiptPreview("");
    }}
    className="absolute top-2 left-2 h-8 w-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black/90"
    aria-label="إزالة الصورة"
  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>}
              <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                الصورة بتوصل للمستر في قسم المدفوعات — من غيرها الطلب مش هيتقبل
              </div>
            </div>
          </div>

          <button
    type="submit"
    disabled={loading}
    className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base shadow-lg transition-all"
  >
            {loading ? "\u062C\u0627\u0631\u064A \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628..." : `\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639 \u0648\u0625\u0631\u0633\u0627\u0644 \u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 (${amount} \u062C.\u0645)`}
          </button>
        </form>
      </div>
    </div>;
}
export default function PaymentPage() {
  return <Suspense fallback={<PlatformLoader variant="inline" label="جاري تحميل صفحة الدفع..." />}>
      <PaymentContent />
    </Suspense>;
}
