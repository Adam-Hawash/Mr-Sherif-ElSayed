"use client";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAppStore, gradesFromConfig } from "@/stores/app-store";
import { getDeviceId, getDeviceCandidates, getDeviceType, getDeviceTraits } from "@/lib/device";
import { ArrowRight, Phone, Lock, GraduationCap, Users, Loader2, AlertCircle, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
var fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 }
};
var TEXT_ONLY_REGEX = /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFa-zA-Z\s]+$/;
var PHONE_REGEX = /^\d{11}$/;
function normPasswordInput(v) {
  var t = String(v || "");
  t = t.replace(/[٠-٩]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  t = t.replace(/[۰-۹]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  return t.replace(/\s+/g, "").trim();
}
function ComplaintsLink() {
  var T = useT();
  return <Link
    href="/complaints"
    className="font-bold underline decoration-2 underline-offset-2 text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 transition-colors"
  >
      {T("\u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u064A", "Complaints Section")}
    </Link>;
}
var ADMIN_PHONE = "22222222222";
function DeviceWarningBanner({ mode }) {
  return <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5" role="alert">
      <AlertTriangle className="h-4.5 w-4.5 text-amber-500 shrink-0 mt-0.5" />
      <p className="text-[13px] leading-relaxed text-foreground">
        {mode === "register" ? <>
            <span className="font-bold">مهم جدًا:</span> الحساب بيتقفل على <span className="font-bold">جهاز واحد بس</span> — الجهاز اللي هتعمل بيه الحساب دلوقتي. اعمل الحساب من الجهاز اللي هتفتح بيه المنصة دايمًا، ولو حصلت أي مشكلة اكتبها في <ComplaintsLink />.
          </> : <>
            <span className="font-bold">تنبيه مهم:</span> الجهاز اللي أنت هتعمل منه <span className="font-bold">تسجيل الدخول</span> دلوقتي هو ده الجهاز اللي هتخش منه على حسابك <span className="font-bold">على طول</span> — ما ينفعش تغيّره ولا تدخل بجهاز تاني. الحساب بيدخل بـ <span className="font-bold">جهاز واحد بس</span>، والجهاز اللي هتدخل منه ده هيفضل بتاعك. لو واجهتك أي مشكلة اكتبها في <ComplaintsLink />.
          </>}
      </p>
    </div>;
}
function PhoneField(props) {
  var value = props.value;
  var onChange = props.onChange;
  var placeholder = props.placeholder;
  var id = props.id;
  var error = props.error;
  return <div className="space-y-2">
      <Label htmlFor={id} className="text-foreground">{placeholder} <span className="text-destructive">*</span></Label>
      <div className="relative">
        <Phone className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input id={id} placeholder={placeholder} value={value} onChange={function(e) {
    var v = e.target.value.replace(/[^\d]/g, "");
    if (v.length <= 11) onChange(v);
  }} dir="ltr" className={"pr-10 min-h-[44px]" + (error ? " border-destructive focus-visible:ring-destructive" : "")} maxLength={11} />
      </div>
      {error && <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
    </div>;
}
function NameField(props) {
  var value = props.value;
  var onChange = props.onChange;
  var placeholder = props.placeholder;
  var id = props.id;
  var error = props.error;
  return <div className="space-y-1.5">
      <Label htmlFor={id} className="text-foreground text-xs">{placeholder} <span className="text-destructive">*</span></Label>
      <Input id={id} placeholder={placeholder} value={value} onChange={function(e) {
    onChange(e.target.value);
  }} className={"min-h-[44px]" + (error ? " border-destructive focus-visible:ring-destructive" : "")} />
      {error && <p className="text-[10px] text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
    </div>;
}
function PasswordField(props) {
  var value = props.value;
  var onChange = props.onChange;
  var placeholder = props.placeholder;
  var id = props.id;
  var error = props.error;
  var showState = useState(false);
  var show = showState[0];
  var setShow = showState[1];
  return <div className="space-y-2">
      <Label htmlFor={id} className="text-foreground">{placeholder} <span className="text-destructive">*</span></Label>
      <div className="relative">
        <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input id={id} type={show ? "text" : "password"} placeholder={placeholder} value={value} onChange={function(e) {
    onChange(e.target.value);
  }} dir="ltr" className={"pr-10 pl-10 min-h-[44px]" + (error ? " border-destructive focus-visible:ring-destructive" : "")} autoComplete={id.includes("login") ? "current-password" : "new-password"} />
        <button type="button" onClick={function() {
    setShow(!show);
  }} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
    </div>;
}
export function LoginView() {
  var store = useAppStore();
  var T = useT();
  var setView = store.setView;
  var setCurrentStudent = store.setCurrentStudent;
  var setCurrentParent = store.setCurrentParent;
  var setShowAdminLogin = store.setShowAdminLogin;
  var setCurrentAdmin = store.setCurrentAdmin;
  var setAdminLoggedIn = store.setAdminLoggedIn;
  var phoneState = useState("");
  var studentPhone = phoneState[0];
  var setStudentPhone = phoneState[1];
  var passState1 = useState("");
  var studentPassword = passState1[0];
  var setStudentPassword = passState1[1];
  var loadState1 = useState(false);
  var studentLoading = loadState1[0];
  var setStudentLoading = loadState1[1];
  var dbState = useState("");
  var deviceBlockMsg = dbState[0];
  var setDeviceBlockMsg = dbState[1];
  var handleStudentLogin = async function() {
    if (studentLoading) return;
    if (!studentPhone.trim()) {
      toast.error("\u0627\u0644\u0631\u062C\u0627\u0621 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641");
      return;
    }
    if (!PHONE_REGEX.test(studentPhone.trim())) {
      toast.error("\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 11 \u0631\u0642\u0645");
      return;
    }
    if (!studentPassword.trim()) {
      toast.error("\u0627\u0644\u0631\u062C\u0627\u0621 \u0625\u062F\u062E\u0627\u0644 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631");
      return;
    }
    setDeviceBlockMsg("");
    if (studentPhone.trim() === ADMIN_PHONE) {
      setStudentLoading(true);
      try {
        var gRes = await fetch("/api/auth/admin-gate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: studentPhone.trim(), password: studentPassword })
        });
        var gData = await gRes.json().catch(function() {
          return {};
        });
        if (gRes.ok && gData && gData.ok && gData.admin) {
          setCurrentAdmin(gData.admin);
          setAdminLoggedIn(true);
          setShowAdminLogin(false);
          setView("admin-dashboard");
          toast.success("\u0645\u0631\u062D\u0628\u0627\u064B \u0628\u0643 \u0641\u064A \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645");
          setStudentPhone("");
          setStudentPassword("");
        } else {
          toast.error(gData && gData.error || "\u0627\u0644\u0631\u0642\u0645 \u0623\u0648 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u0644\u0637", { duration: 8e3 });
          setStudentPassword("");
        }
      } catch (eG) {
        toast.error("\u062A\u0639\u0630\u0651\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0627\u0644\u062E\u0627\u062F\u0645 \u2014 \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
      } finally {
        setStudentLoading(false);
      }
      return;
    }
    setStudentLoading(true);
    try {
      var loginController = new AbortController();
      var loginTimeout = setTimeout(function() {
        loginController.abort();
      }, 25e3);
      var res = await fetch("/api/students?phone=" + encodeURIComponent(studentPhone.trim()) + "&password=" + encodeURIComponent(normPasswordInput(studentPassword)) + "&deviceId=" + encodeURIComponent(getDeviceId()) + "&deviceIds=" + encodeURIComponent(JSON.stringify(getDeviceCandidates())) + "&deviceTraits=" + encodeURIComponent(JSON.stringify(getDeviceTraits())) + "&deviceType=" + encodeURIComponent(getDeviceType()), { signal: loginController.signal, cache: "no-store" });
      clearTimeout(loginTimeout);
      var data = await res.json();
      if (res.status === 403 && data.deviceBlocked) {
        var msg = data.error || "\u{1F6AB} \u0644\u0627\u0632\u0645 \u062A\u062F\u062E\u0644 \u0628\u0627\u0644\u062C\u0647\u0627\u0632 \u0627\u0644\u0644\u064A \u0627\u0646\u062A \u0639\u0645\u0644\u062A \u0645\u0646 \u0639\u0644\u064A\u0647 \u0627\u0644\u062D\u0633\u0627\u0628 \u2014 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0645\u0631\u0628\u0648\u0637 \u0628\u062C\u0647\u0627\u0632 \u0648\u0627\u062D\u062F \u0628\u0633. \u0644\u0648 \u062D\u0635\u0644\u062A \u0645\u0639\u0627\u0643 \u0623\u064A \u0645\u0634\u0643\u0644\u0629 \u0627\u0643\u062A\u0628\u0647\u0627 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u064A.";
        setDeviceBlockMsg(msg);
        toast.error(msg, { duration: 12e3 });
        setStudentPassword("");
        return;
      }
      if (!res.ok && data.error) {
        toast.error(data.error, { duration: 8e3 });
        return;
      }
      var students = data.students || [];
      var normPhoneClient = function(v) {
        var digits = String(v || "").replace(/[^0-9]/g, "");
        if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
        else if (digits.length > 11) digits = digits.slice(digits.length - 11);
        return digits;
      };
      var typedPhone = normPhoneClient(studentPhone.trim());
      var student = null;
      for (var i = 0; i < students.length; i++) {
        if (normPhoneClient(students[i].phone) === typedPhone) {
          student = students[i];
          break;
        }
      }
      if (!student) {
        try {
          var pRes = await fetch("/api/parents/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: studentPhone.trim(), password: normPasswordInput(studentPassword) })
          });
          var pData = await pRes.json();
          if (pRes.ok && pData && pData.success && pData.parent && pData.parent.id) {
            var pStu = pData.parent.student;
            setCurrentParent({
              id: pData.parent.id,
              name: pData.parent.name || "\u0648\u0644\u064A \u0623\u0645\u0631",
              phone: pData.parent.phone,
              studentId: pData.parent.studentId,
              student: pStu ? { id: pStu.id, name: pStu.name, grade: pStu.grade, status: pStu.status, isPaidAccess: !!pStu.isPaidAccess } : null
            });
            setView("parent-portal");
            toast.success("\u0623\u0647\u0644\u0627\u064B \u0628\u064A\u0643 \u{1F44B} \u2014 \u0628\u062A\u062A\u0627\u0628\u0639 \u062D\u0633\u0627\u0628 " + (pStu && pStu.name || "\u0627\u0628\u0646\u0643"));
            setStudentPassword("");
            return;
          }
        } catch (pErr) {
        }
        if (data && data.reason === "not_found") {
          toast.error("\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u0634 \u0645\u0633\u062C\u0644 \u0639\u0646\u062F\u0646\u0627 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0643 \u0643\u0627\u062A\u0628\u0647 \u0635\u062D\u060C \u0648\u0644\u0648 \u0644\u0633\u0647 \u0645\u0634 \u0639\u0627\u0645\u0644 \u062D\u0633\u0627\u0628 \u0627\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F", { duration: 8e3 });
        } else if (data && data.reason === "wrong_password") {
          toast.error("\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u063A\u0644\u0637 \u2014 \u0644\u0648 \u0646\u0633\u064A\u062A \u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0633\u062A\u0631 \u0623\u0648 \u0627\u0643\u062A\u0628 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u064A", { duration: 8e3 });
        } else {
          toast.error("\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0623\u0648 \u0627\u0644\u0631\u0642\u0645 \u0628\u062A\u0627\u0639\u0643 \u063A\u0644\u0637");
        }
      } else if (student.status === "pending") {
        setCurrentStudent(student);
        setView("student-pending");
        toast.info("\u062D\u0633\u0627\u0628\u0643 \u0644\u0633\u0647 \u0641\u064A \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0639\u0645\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A \u0628\u0639\u062F\u064A\u0646 \u0648\u0634\u0648\u0641 \u0627\u062A\u0642\u0628\u0644\u062A \u0648\u0644\u0627 \u0644\u0633\u0647");
      } else if (student.status === "approved" || student.status === "paid" || student.status === "active") {
        setCurrentStudent(student);
        setView("student-portal");
        toast.success("\u0645\u0631\u062D\u0628\u0627\u064B " + student.name + "!");
        fetch("/api/students/track-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: student.id })
        }).catch(function() {
        });
      } else if (student.status === "rejected" || student.status === "refused") {
        toast.error("\u274C Your account has been rejected from the platform. If you have any questions, contact the teacher", { duration: 8e3 });
        setStudentPhone("");
        setStudentPassword("");
      } else {
        toast.error("\u062A\u0645 \u062D\u0630\u0641 \u062D\u0633\u0627\u0628\u0643 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629\u060C \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0645\u0633\u062A\u0631");
      }
    } catch (e) {
      if (e && (e.name === "AbortError" || String(e.message || "").indexOf("abort") >= 0)) {
        toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0637\u064A\u0621 \u2014 \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0646\u062A \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      } else {
        toast.error("\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      }
    } finally {
      setStudentLoading(false);
    }
  };
  return <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <DeviceWarningBanner mode="login" />
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-primary/10 mb-4"><GraduationCap className="h-8 w-8 text-primary" /></div>
          <h1 className="text-2xl font-bold text-foreground mb-2">{T("\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644", "Login")}</h1>
          <p className="text-sm text-muted-foreground">{T("\u0627\u062F\u062E\u0644 \u0644\u062D\u0633\u0627\u0628\u0643 \u0648\u0643\u0645\u0644 \u062A\u0639\u0644\u0645", "Log in and keep learning")}</p>
        </div>
        <div className="relative rounded-2xl p-[2px] bg-gradient-to-br from-gold-400 via-gold-600 to-gold-400">
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="space-y-4">
                {deviceBlockMsg && <div className="rounded-xl border-2 border-red-500 bg-red-50 dark:bg-red-950/40 p-4 text-center" role="alert">
                    <p className="text-sm font-extrabold text-red-700 dark:text-red-300 leading-relaxed" style={{ whiteSpace: "pre-line" }}>{deviceBlockMsg}</p>
                  </div>}
                <PhoneField value={studentPhone} onChange={setStudentPhone} placeholder={T("\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641", "Phone number")} id="login-phone" />
                <PasswordField value={studentPassword} onChange={setStudentPassword} placeholder={T("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631", "Password")} id="login-password" />
                <button
    type="button"
    className="w-full min-h-[44px] font-semibold inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors px-4 py-2 cursor-pointer relative z-10"
    onClick={handleStudentLogin}
    disabled={studentLoading}
    style={{ WebkitTapHighlightColor: "transparent", position: "relative", zIndex: 10 }}
  >
                  {studentLoading ? <><Loader2 className="h-4 w-4 ml-2 animate-spin" />{T("\u0627\u0633\u062A\u0646\u0649 \u0634\u0648\u064A\u0629...", "One moment...")}</> : T("\u0627\u062F\u062E\u0644 \u0644\u062D\u0633\u0627\u0628\u0643", "Enter your account")}
                </button>
                <p className="text-center text-sm text-muted-foreground">{T("\u0639\u0646\u062F\u0643 \u062D\u0633\u0627\u0628\u061F", "Have an account?")} <button onClick={function() {
    setView("auth-register");
  }} className="text-primary font-medium hover:underline cursor-pointer">{T("\u0627\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F", "Create one")}</button></p>
                {
    /* (و45 بطلب المستر) سطر «انت ولي أمر وعايز تتابع ابنك؟ ادخل من هنا» اتشال من
      صفحة الدخول — دخول ولي الأمر شغال من نفس الصفحة أوتوماتيك (و44:
      لو مطابقة الطالب فشلت بيتحقق /api/parents/login تلقائيًا) */
  }
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="mt-6 text-center"><button onClick={function() {
    setView("landing");
  }} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px] px-3 cursor-pointer"><ArrowRight className="h-4 w-4" />{T("\u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u0631\u0626\u064A\u0633\u064A\u0629", "Back to Home")}</button></div>
      </div>
    </div>;
}
export function RegisterView() {
  var store = useAppStore();
  var T = useT();
  var setView = store.setView;
  var setCurrentStudent = store.setCurrentStudent;
  var n1s = useState("");
  var name1 = n1s[0];
  var setName1 = n1s[1];
  var n2s = useState("");
  var name2 = n2s[0];
  var setName2 = n2s[1];
  var n3s = useState("");
  var name3 = n3s[0];
  var setName3 = n3s[1];
  var n4s = useState("");
  var name4 = n4s[0];
  var setName4 = n4s[1];
  var ps = useState("");
  var phone = ps[0];
  var setPhone = ps[1];
  var pwdState = useState("");
  var password = pwdState[0];
  var setPassword = pwdState[1];
  var pwd2State = useState("");
  var password2 = pwd2State[0];
  var setPassword2 = pwd2State[1];
  var gs = useState("");
  var grade = gs[0];
  var setGrade = gs[1];
  var p1s = useState("");
  var parentName1 = p1s[0];
  var setParentName1 = p1s[1];
  var p2s = useState("");
  var parentName2 = p2s[0];
  var setParentName2 = p2s[1];
  var pps = useState("");
  var parentPhone = pps[0];
  var setParentPhone = pps[1];
  var ls = useState(false);
  var loading = ls[0];
  var setLoading = ls[1];
  var es = useState({});
  var errors = es[0];
  var setErrors = es[1];
  var validate = function() {
    var e = {};
    if (!name1.trim()) e.name1 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(name1.trim())) e.name1 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!name2.trim()) e.name2 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(name2.trim())) e.name2 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!name3.trim()) e.name3 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(name3.trim())) e.name3 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!name4.trim()) e.name4 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(name4.trim())) e.name4 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!phone.trim()) e.phone = "\u0645\u0637\u0644\u0648\u0628";
    else if (!PHONE_REGEX.test(phone.trim())) e.phone = "\u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 11 \u0631\u0642\u0645 \u0628\u0627\u0644\u0636\u0628\u0637";
    if (!password.trim()) e.password = "\u0645\u0637\u0644\u0648\u0628";
    else if (password.trim().length < 4) e.password = "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 4 \u0623\u062D\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644";
    if (password.trim() !== password2.trim()) e.password2 = "\u0643\u0644\u0645\u062A\u0627 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u062A\u064A\u0646";
    if (!grade) e.grade = "\u0645\u0637\u0644\u0648\u0628";
    if (!parentName1.trim()) e.parentName1 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(parentName1.trim())) e.parentName1 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!parentName2.trim()) e.parentName2 = "\u0645\u0637\u0644\u0648\u0628";
    else if (!TEXT_ONLY_REGEX.test(parentName2.trim())) e.parentName2 = "\u062D\u0631\u0648\u0641 \u0641\u0642\u0637";
    if (!parentPhone.trim()) e.parentPhone = "\u0645\u0637\u0644\u0648\u0628";
    else if (!PHONE_REGEX.test(parentPhone.trim())) e.parentPhone = "\u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 11 \u0631\u0642\u0645 \u0628\u0627\u0644\u0636\u0628\u0637";
    setErrors(e);
    if (Object.keys(e).length > 0) {
      toast.error("\u0627\u0644\u0631\u062C\u0627\u0621 \u062A\u0635\u062D\u064A\u062D \u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u0645\u0634\u0627\u0631 \u0625\u0644\u064A\u0647\u0627");
      return false;
    }
    return true;
  };
  var handleRegister = async function() {
    if (!validate()) return;
    var fullName = name1.trim() + " " + name2.trim() + " " + name3.trim() + " " + name4.trim();
    var fullParentName = parentName1.trim() + " " + parentName2.trim();
    setLoading(true);
    try {
      var res = await fetch("/api/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: fullName, phone: phone.trim(), grade, parentName: fullParentName, parentPhone: parentPhone.trim(), password: password.trim(), deviceId: getDeviceId(), deviceIds: getDeviceCandidates(), deviceTraits: JSON.stringify(getDeviceTraits()), deviceType: getDeviceType() }) });
      var data = await res.json();
      if (res.ok) {
        var newStu = data && data.student;
        if (newStu && (newStu.status === "approved" || newStu.status === "paid")) {
          try {
            var autoRes = await fetch("/api/students?phone=" + encodeURIComponent(phone.trim()) + "&password=" + encodeURIComponent(normPasswordInput(password)) + "&deviceId=" + encodeURIComponent(getDeviceId()) + "&deviceIds=" + encodeURIComponent(JSON.stringify(getDeviceCandidates())) + "&deviceTraits=" + encodeURIComponent(JSON.stringify(getDeviceTraits())) + "&deviceType=" + encodeURIComponent(getDeviceType()), { cache: "no-store" });
            var autoData = await autoRes.json();
            var autoList = autoData && autoData.students || [];
            var autoStudent = null;
            var autoTyped = String(phone.trim()).replace(/[^0-9]/g, "");
            if (autoTyped.length === 12 && autoTyped.indexOf("20") === 0) autoTyped = "0" + autoTyped.slice(2);
            else if (autoTyped.length > 11) autoTyped = autoTyped.slice(autoTyped.length - 11);
            for (var ai = 0; ai < autoList.length; ai++) {
              var lp = String(autoList[ai].phone || "").replace(/[^0-9]/g, "");
              if (lp === autoTyped) {
                autoStudent = autoList[ai];
                break;
              }
            }
            if (autoStudent && (autoStudent.status === "approved" || autoStudent.status === "paid")) {
              setCurrentStudent(autoStudent);
              setView("student-portal");
              toast.success("\u0623\u0647\u0644\u0627\u064B \u0628\u064A\u0643 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u064A\u0627 " + autoStudent.name + " \u2014 \u062D\u0633\u0627\u0628\u0643 \u0627\u062A\u0641\u0639\u0651\u0644 \u0641\u0648\u0631\u064B\u0627 \u0648\u0627\u0628\u062F\u0623 \u062A\u0639\u0644\u0651\u0645 \u0639\u0644\u0649 \u0637\u0648\u0644! \u{1F389}", { duration: 6e3 });
              fetch("/api/students/track-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId: autoStudent.id }) }).catch(function() {
              });
              setLoading(false);
              return;
            }
          } catch (autoErr) {
          }
        }
        setCurrentStudent(data.student);
        setView("student-pending");
        toast.success("\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0637\u0644\u0628\u0643 \u0628\u0646\u062C\u0627\u062D! \u062E\u0634 \u0627\u0639\u0645\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0648\u0634\u0648\u0641 \u0627\u062A\u0642\u0628\u0644\u062A \u0648\u0644\u0627 \u0644\u0633\u0647");
      } else {
        toast.error(data.error || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062A\u0633\u062C\u064A\u0644");
      }
    } catch (e) {
      toast.error("\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setLoading(false);
  };
  return <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8">
      <motion.div className="w-full max-w-lg" initial="hidden" animate="visible" variants={fadeInUp} transition={{ duration: 0.5, ease: "easeOut" }}>
        <DeviceWarningBanner mode="register" />
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary/10 mb-3"><Users className="h-7 w-7 text-primary" /></div>
          <h1 className="text-2xl font-bold text-foreground mb-1">{T("\u0627\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F", "Create Account")}</h1>
          <p className="text-sm text-muted-foreground">{T("\u0633\u062C\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0643 \u0648\u0627\u0628\u062F\u0623 \u0631\u062D\u0644\u062A\u0643 \u0645\u0639\u0646\u0627", "Enter your details and start your journey")}</p>
        </div>
        <div className="relative rounded-2xl p-[2px] bg-gradient-to-br from-gold-400 via-gold-600 to-gold-400">
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardContent className="p-5">
              <div className="space-y-4">
                {
    /* (2026-و37) نوع الحساب: طالب أو ولي أمر — طلب المستر */
  }
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted">
                  <button type="button" className="min-h-[40px] rounded-lg bg-primary text-primary-foreground text-sm font-bold cursor-pointer" aria-current="true">{T("\u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628", "Student Account")}</button>
                  <button type="button" onClick={function() {
    setView("parent-register");
  }} className="min-h-[40px] rounded-lg text-sm font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer">{T("\u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0623\u0645\u0631", "Parent Account")}</button>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground mb-2">{T("\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u0631\u0628\u0627\u0639\u064A", "Student's Full Name")}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <NameField value={name1} onChange={setName1} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0623\u0648\u0644", "First Name")} id="reg-name1" error={errors.name1} />
                    <NameField value={name2} onChange={setName2} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0627\u0646\u064A", "Second Name")} id="reg-name2" error={errors.name2} />
                    <NameField value={name3} onChange={setName3} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0627\u0644\u062B", "Third Name")} id="reg-name3" error={errors.name3} />
                    <NameField value={name4} onChange={setName4} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0631\u0627\u0628\u0639", "Fourth Name")} id="reg-name4" error={errors.name4} />
                  </div>
                </div>
                <PhoneField value={phone} onChange={setPhone} placeholder={T("\u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0627\u0644\u0637\u0627\u0644\u0628", "Student's Phone Number")} id="reg-phone" error={errors.phone} />
                <div className="grid grid-cols-2 gap-2">
                  <PasswordField value={password} onChange={setPassword} placeholder={T("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631", "Password")} id="reg-password" error={errors.password} />
                  <PasswordField value={password2} onChange={setPassword2} placeholder={T("\u062A\u0623\u0643\u064A\u062F \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631", "Confirm Password")} id="reg-password2" error={errors.password2} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-grade" className="text-foreground">{T("\u0627\u0644\u0635\u0641 \u0627\u0644\u062F\u0631\u0627\u0633\u064A", "Grade Level")} <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <GraduationCap className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <select id="reg-grade" value={grade} onChange={function(e) {
    setGrade(e.target.value);
  }} className={"flex h-11 w-full rounded-md border border-input bg-transparent pr-10 pl-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[44px] appearance-none cursor-pointer" + (errors.grade ? " border-destructive" : "")}>
                      <option value="">{T("\u0627\u062E\u062A\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u062F\u0631\u0627\u0633\u064A", "Select your grade")}</option>
                      {gradesFromConfig(store.siteConfig).map(function(g) {
    return <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>;
  })}
                    </select>
                  </div>
                  {errors.grade && <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{errors.grade}</p>}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground mb-2">{T("\u0627\u0633\u0645 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631", "Parent's Name")}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <NameField value={parentName1} onChange={setParentName1} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0623\u0648\u0644", "First Name")} id="reg-pname1" error={errors.parentName1} />
                    <NameField value={parentName2} onChange={setParentName2} placeholder={T("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0627\u0646\u064A", "Second Name")} id="reg-pname2" error={errors.parentName2} />
                  </div>
                </div>
                <PhoneField value={parentPhone} onChange={setParentPhone} placeholder={T("\u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631", "Parent's Phone Number")} id="reg-parent-phone" error={errors.parentPhone} />
                <Button className="w-full min-h-[44px] font-semibold" onClick={handleRegister} disabled={loading}>{loading ? <><Loader2 className="h-4 w-4 ml-2 animate-spin" />{T("\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u0633\u062C\u064A\u0644...", "Registering...")}</> : T("\u0627\u0639\u0645\u0644 \u0627\u0644\u062D\u0633\u0627\u0628", "Create Account")}</Button>
                <p className="text-center text-sm text-muted-foreground">{T("\u0639\u0646\u062F\u0643 \u062D\u0633\u0627\u0628\u061F", "Have an account?")} <button onClick={function() {
    setView("auth-login");
  }} className="text-primary font-medium hover:underline cursor-pointer">{T("\u0633\u062C\u0644 \u062F\u062E\u0648\u0644\u0643", "Login")}</button></p>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="mt-6 text-center"><button onClick={function() {
    setView("landing");
  }} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px] px-3 cursor-pointer"><ArrowRight className="h-4 w-4" />{T("\u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u0631\u0626\u064A\u0633\u064A\u0629", "Back to Home")}</button></div>
      </motion.div>
    </div>;
}
