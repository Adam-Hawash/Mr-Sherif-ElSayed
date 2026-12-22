"use client";
import { useAppStore } from "@/stores/app-store";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { StudentPendingView } from "@/components/landing/StudentPendingView";
import { StudentPaymentView } from "@/components/landing/StudentPaymentView";
import { LoginView, RegisterView } from "@/components/landing/AuthPages";
import { Reveal } from "@/components/landing/Reveal";
import { DailyInfoToast } from "@/components/student/DailyInfoToast";
import dynamic from "next/dynamic";
import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { PlatformLoader } from "@/components/PlatformLoader";
/* (و139) تحدي الستريك القديم (سؤال اليوم × 10 أيام) اتمسح خالص
   بطلب المستر الحرفي: «امسح التحدي القديم خالص ال 10 أيام، خليه ال 15 يوم» —
   التحدي الرسمي الوحيد دلوقتي = تحدي XP اليومي (15 سؤال) في صفحة الطالب */
const HeroSection = dynamic(() => import("@/components/landing/HeroSection"), {
  loading: () => <div className="min-h-[70vh] bg-background" />
});
const FeaturesGuideSection = dynamic(() => import("@/components/landing/FeaturesGuideSection"), {
  loading: () => <div className="h-20" />
});
const FeaturesSection = dynamic(() => import("@/components/landing/FeaturesSection").then(function(m) {
  return { default: m.FeaturesSection };
}), {
  loading: () => <div className="h-20" />
});
const GradesSection = dynamic(() => import("@/components/landing/GradesSection").then(function(m) {
  return { default: m.GradesSection };
}), {
  loading: () => <div className="h-20" />
});
const TipsSection = dynamic(() => import("@/components/landing/TipsSection"), {
  loading: () => <div className="h-20" />
});
const LessonsSection = dynamic(() => import("@/components/landing/LessonsSection"), {
  loading: () => <div className="h-20" />,
  ssr: false
});
const IntroVideoSection = dynamic(() => import("@/components/landing/IntroVideoSection"), {
  loading: () => <div className="h-20" />
});
const TeacherVideoSection = dynamic(() => import("@/components/landing/TeacherVideoSection"), {
  loading: () => <div className="h-20" />
});
const WhatsAppButton = dynamic(() => import("@/components/landing/WhatsAppButton").then((m) => ({ default: m.WhatsAppButton })), {
  ssr: false
});
const ChallengeTeaserBanner = dynamic(() => import("@/components/landing/ChallengeTeaserBanner").then((m) => ({ default: m.ChallengeTeaserBanner })), {
  ssr: false
});
const FloatingLoginButton = dynamic(() => import("@/components/landing/FloatingLoginButton").then(function(m) {
  return { default: m.FloatingLoginButton };
}), {
  ssr: false
});
const VideoProtection = dynamic(() => import("@/components/landing/VideoProtection").then((m) => ({ default: m.VideoProtection })), {
  ssr: false
});
const StudentPortal = dynamic(() => import("@/components/student/StudentPortal").then((m) => ({ default: m.default || m.StudentPortal })), {
  loading: () => <div className="flex items-center justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>
});
const ParentPortal = dynamic(() => import("@/components/parent/ParentPortal").then((m) => ({ default: m.ParentPortal })), {
  loading: () => <div className="flex items-center justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>
});
const ParentLoginView = dynamic(() => import("@/components/parent/ParentAuthPages").then((m) => ({ default: m.ParentLoginView })), {
  loading: () => <div className="flex items-center justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>
});
const ParentRegisterView = dynamic(() => import("@/components/parent/ParentAuthPages").then((m) => ({ default: m.ParentRegisterView })), {
  loading: () => <div className="flex items-center justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>
});
const AdminDashboard = dynamic(() => import("@/components/admin/AdminDashboard").then((m) => ({ default: m.default || m.AdminDashboard })), {
  loading: () => <div className="flex items-center justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>
});
/* (و149 التحصين) بوابة لوحة الأدمن على العميل: الكونسول ممكن يقلب حالة
   الواجهة (setAdminLoggedIn(true) + setView) من شجرة React — لكن اللوحة
   نفسها مش هتترسم أصلًا غير لما السيرفر يأكد الجلسة الموقعة /api/admin/whoami.
   الحساب المش واضع كوكي أدمن حقيقي بيرجع للصفحة الرئيسية فورًا من غير
   ما يشوف أي محتوى — والبيانات كلها محمية فوق ذلك بجلسة السيرفر. */
function AdminGate() {
  const [gateOk, setGateOk] = useState(false);
  const [gateDone, setGateDone] = useState(false);
  useEffect(() => {
    var dead = false;
    fetch("/api/admin/whoami", { cache: "no-store" }).then(function(r) {
      if (dead) return;
      if (r.ok) {
        setGateOk(true);
      } else {
        setGateDone(true);
        try {
          localStorage.removeItem("mg_admin");
          localStorage.removeItem("mg_admin_community_seen");
        } catch (e0) {}
        try {
          useAppStore.getState().logout();
        } catch (e1) {}
        /* (و152) رسالة واضحة بدل الهدوء المبهم — الجلسة القديمة اتبطلت
           بعد تدوير السر، والدخول من جديد بيفتح اللوحة فورًا */
        try {
          toast.error("انتهت جلسة الأدمن — سجّل دخول من جديد", { duration: 6000 });
        } catch (eT) {}
      }
    }).catch(function() {
      if (!dead) setGateDone(true);
    });
    return function() { dead = true; };
  }, []);
  if (gateOk) return <AdminDashboard />;
  if (gateDone) return null;
  return <div className="flex items-center justify-center py-20" aria-busy="true"><div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" /></div>;
}
var MIN_LOADING_MS = 600;
var MAX_LOADING_MS = 3e3;
export default function HomePage() {
  var store = useAppStore();
  var currentView = store.currentView || "landing";
  var siteConfig = store.siteConfig || {};
  var configLoaded = store.configLoaded;
  var setSiteConfig = store.setSiteConfig;
  var setConfigLoaded = store.setConfigLoaded;
  var setStats = store.setStats;
  var preloadPhoto = function(url) {
    try {
      var u = String(url || "");
      if (!u || typeof window === "undefined") return;
      var im = new Image();
      im.src = u;
    } catch (e) {
    }
  };
  const [appReady, setAppReady] = useState(false);
  const startTimeRef = useRef(Date.now());
  useEffect(function() {
    try {
      var h = String(window.location.hash || "").replace("#", "");
      if (h === "parent-login") {
        var par = store.currentParent;
        store.setView && store.setView(par && par.id ? "parent-portal" : "parent-login");
        if (window.history && window.history.replaceState) window.history.replaceState(null, "", window.location.pathname);
      }
    } catch (eHash) {
    }
    try {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(function() {
        });
        navigator.serviceWorker.addEventListener("message", function(ev) {
          var d = ev && ev.data ? ev.data : null;
          if (!d || d.type !== "parent-notification-click") return;
          try {
            var st = store;
            if (st.currentParent && st.currentParent.id) st.setView && st.setView("parent-portal");
            else st.setView && st.setView("parent-login");
          } catch (eSwp) {
          }
        });
      }
    } catch (eSw) {
    }
    var dataReady = false;
    var minTimerDone = false;
    var minTimer = setTimeout(function() {
      minTimerDone = true;
      if (dataReady) setAppReady(true);
    }, MIN_LOADING_MS);
    var maxTimer = setTimeout(function() {
      setAppReady(true);
    }, MAX_LOADING_MS);
    Promise.all([
      fetch("/api/config").then(function(r) {
        return r.json();
      }).catch(function() {
        return {};
      }),
      fetch("/api/stats").then(function(r) {
        return r.json();
      }).catch(function() {
        return {};
      })
    ]).then(function(results) {
      var cfg = results[0];
      var sta = results[1];
      if (cfg && cfg.error && cfg.defaults) {
        cfg = cfg.defaults;
      }
      if (cfg && !configLoaded) {
        setSiteConfig(cfg);
        setConfigLoaded(true);
      }
      try {
        preloadPhoto(cfg.instructor_photo);
      } catch (ePc) {
      }
      if (sta && sta.totalStudents !== void 0) {
        setStats(sta);
      }
      dataReady = true;
      if (minTimerDone) {
        clearTimeout(maxTimer);
        setAppReady(true);
      }
    });
    return function() {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, []);
  const showFooter = currentView === "landing";
  const showWhatsApp = currentView === "landing" || currentView === "auth-login" || currentView === "auth-register";
  if (!appReady) {
    return <PlatformLoader variant="full" />;
  }
  return <div className="min-h-screen flex flex-col">
      <VideoProtection />
      <Navbar />

      {
    /* (وN11) معلومة/حكمة اليوم بطلب المستر — عامة للكل على الصفحة الرئيسية
       جنب الهيرو سيكشن حتى اللي مش مسجلين، وبتفضل ثابتة معاه حتى بعد تسجيل
       الدخول — وبتتقفل بس لما يدوس على الـ X — من غير أي وقت خالص */
  }
      {currentView !== "admin-dashboard" && <DailyInfoToast />}

      {
    /* (و139) تحدي الستريك القديم (من 10) اتمسح نهائيًا — التحدي الرسمي
       الوحيد = تحدي XP اليومي (15 سؤال) جوه صفحة الطالب نفسها */
  }

      {currentView === "landing" && <main className="flex-1">
          {
    /* (2026-وN8) بانر التحدي للي ما فتحش النهاردة — فوق الهيرو على طول عشان يتعاسأ عليه */
  }
          <ChallengeTeaserBanner />
          <HeroSection />
          {
    /* (و111-e) تأثير «لما بنزل الحاجات بتتكون» — كل قسم بيظهر بتلاشي وصعود (بدون الهيرو) */
  }
          {
    /* (ص119) الفيديو التعريفي — أول قسم بعد الهيرو مباشرة (نفس زيكولا) */
  }
          <Reveal><IntroVideoSection /></Reveal>
          <Reveal><FeaturesGuideSection /></Reveal>
          <Reveal><FeaturesSection /></Reveal>
          <Reveal><GradesSection /></Reveal>
          {
    /* (2026-و29) أفضل 3 طلاب بقوا في النافبار (زرار أوائل الطلبة) بدل الرئيسية */
  }
          <Reveal><LessonsSection /></Reveal>
          <Reveal><TipsSection /></Reveal>
          <Reveal><TeacherVideoSection /></Reveal>
        </main>}

      {currentView === "auth-login" && <main className="flex-1">
          <LoginView />
        </main>}

      {currentView === "auth-register" && <main className="flex-1">
          <RegisterView />
        </main>}

      {currentView === "student-pending" && <StudentPendingView />}
      {currentView === "student-portal" && <StudentPortal />}
      {currentView === "student-payment" && <StudentPaymentView />}
      {currentView === "admin-dashboard" && <AdminGate />}

      {
    /* (2026-و37) شاشات ولي الأمر */
  }
      {currentView === "parent-login" && <main className="flex-1">
          <ParentLoginView />
        </main>}
      {currentView === "parent-register" && <main className="flex-1">
          <ParentRegisterView />
        </main>}
      {currentView === "parent-portal" && <ParentPortal />}

      {showFooter && <Footer />}
      {showWhatsApp && <WhatsAppButton />}
      {showWhatsApp && <FloatingLoginButton />}
    </div>;
}
