import { create } from "zustand";
/* (و140) طلب المستر: «أنا كل ما آجي أضيف فيديو الصفوف أنت جايب لي من أول
   سادسة لحد أولى ثانوي — يعني رابعة وخامسة مش موجودين — صلح الحاجة» —
   رابع وخامس ابتدائي بقوا في كل قوائم الصفوف بالمنصة */
export const GRADES = [
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A",
  "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A",
  "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A",
  "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A",
  "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627"
];
export const GRADE_SHORT_NAMES = {
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G4",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G5",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G6",
  "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A": "1",
  "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "2",
  "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "3",
  "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627": "1B"
};
export const GRADES_EN = [
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 4", icon: "G4" },
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 5", icon: "G5" },
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 6", icon: "G6" },
  { ar: "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 1", icon: "1" },
  { ar: "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 2", icon: "2" },
  { ar: "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 3", icon: "3" },
  { ar: "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627", en: "1 Bac", icon: "1B" }
];
export const DEFAULT_GRADES = [
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 4", emoji: "4\uFE0F\u20E3", short: "G4" },
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 5", emoji: "5\uFE0F\u20E3", short: "G5" },
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 6", emoji: "6\uFE0F\u20E3", short: "G6" },
  { ar: "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 1", emoji: "1\uFE0F\u20E3", short: "1" },
  { ar: "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 2", emoji: "2\uFE0F\u20E3", short: "2" },
  { ar: "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A", en: "Prep 3", emoji: "3\uFE0F\u20E3", short: "3" },
  { ar: "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627", en: "1 Bac", emoji: "\u{1F171}\uFE0F", short: "1B" }
];
/* (و140) الصفوف الابتدائية المضمونة — حتى لو grades_data متسجل في
   الداتابيز من قبل بدون رابع وخامس، الاتنين دول بيتدمجوا تلقائيًا
   في الأول عشان يظهروا في كل حاجة: فيديوهات + واجبات + تسجيل + شاشات */
var GUARANTEED_PRIMARY_GRADES = [
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 4", emoji: "4\uFE0F\u20E3", short: "G4" },
  { ar: "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A", en: "Grade 5", emoji: "5\uFE0F\u20E3", short: "G5" }
];
export function gradesFromConfig(siteConfig) {
  try {
    var raw = siteConfig ? siteConfig.grades_data : null;
    if (typeof raw === "string" && raw.trim() !== "") {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        var items = [];
        for (var i = 0; i < parsed.length; i++) {
          var g = parsed[i] || {};
          items.push({
            ar: typeof g.ar === "string" ? g.ar : "",
            en: typeof g.en === "string" ? g.en : "",
            emoji: typeof g.emoji === "string" ? g.emoji : "",
            short: typeof g.short === "string" ? g.short : typeof g.en === "string" && g.en ? g.en : typeof g.ar === "string" ? g.ar : ""
          });
        }
        var hasAny = false;
        for (var j = 0; j < items.length; j++) {
          if (items[j].ar.trim() !== "") {
            hasAny = true;
            break;
          }
        }
        if (hasAny) {
          var seen = {};
          var clean = [];
          for (var m = 0; m < items.length; m++) {
            var ar = (items[m].ar || "").trim();
            if (!ar || seen[ar]) continue;
            seen[ar] = true;
            clean.push({ ar, en: items[m].en, emoji: items[m].emoji, short: items[m].short });
          }
          if (clean.length > 0) return mergePrimaryGrades(clean);
        }
      }
    }
  } catch (e) {
  }
  return mergePrimaryGrades(DEFAULT_GRADES);
}
/* (و140) دمج رابع وخامس ابتدائي — لو مش موجودين في أي قايمة صفوف
   بيتدمجوا في الأول تلقائيًا — طلب المستر الحرفي: «رابعة وخامسة
   مش موجودين — صلح الحاجة» */
export function mergePrimaryGrades(list) {
  try {
    var out = [];
    var seen = {};
    for (var g = 0; g < GUARANTEED_PRIMARY_GRADES.length; g++) {
      var pg = GUARANTEED_PRIMARY_GRADES[g];
      seen[pg.ar] = false;
    }
    for (var i = 0; i < (list || []).length; i++) {
      var item = list[i] || {};
      if (seen.hasOwnProperty(item.ar)) seen[item.ar] = true;
      out.push(item);
    }
    var head = [];
    for (var k = GUARANTEED_PRIMARY_GRADES.length - 1; k >= 0; k--) {
      if (!seen[GUARANTEED_PRIMARY_GRADES[k].ar]) head.unshift(GUARANTEED_PRIMARY_GRADES[k]);
    }
    return head.concat(out);
  } catch (e2) {
    return list || [];
  }
}
export const useAppStore = create((set) => ({
  currentView: "landing",
  setView: (view) => set({ currentView: view }),
  currentStudent: null,
  // ربط الجلسة بين الصفحات: /videos/[id] وصفحة الدفع بيبوا على localStorage
  // (mg_student) لأنهم routes منفصلة والـ store بيتصفّر مع كل تحميل صفحة.
  // من غير الحفظ ده: صفحة الفيديو بتفتح من غير هوية الطالب → مفيش ووترمارك
  // باسمه + التقدم مش بيتحفظ + الفيديوهات المدفوعة بتبان مقفولة (مش بيفتح).
  setCurrentStudent: (student) => {
    try {
      if (typeof window !== "undefined") {
        if (student) {
          localStorage.setItem("mg_student", JSON.stringify(student));
          var cairoDay = "";
          try {
            cairoDay = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Africa/Cairo",
              year: "numeric",
              month: "2-digit",
              day: "2-digit"
            }).format(/* @__PURE__ */ new Date());
          } catch (eD) {
            cairoDay = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
          }
          localStorage.setItem("mg_last_login_day", cairoDay);
          try {
            localStorage.removeItem("mg_teaser_dismiss_day");
          } catch (eR) {
          }
        } else localStorage.removeItem("mg_student");
      }
    } catch (e) {
    }
    set({ currentStudent: student });
  },
  currentAdmin: null,
  setCurrentAdmin: (admin) => set({ currentAdmin: admin }),
  currentParent: null,
  // (2026-و37) جلسة ولي الأمر زي جلسة الطالب بالظبط: localStorage حتى ترجع
  // بعد الـ reload من غير تسجيل دخول من الأول (نفس علاج مشكلة الخروج)
  setCurrentParent: (parent) => {
    try {
      if (typeof window !== "undefined") {
        if (parent) localStorage.setItem("mg_parent", JSON.stringify(parent));
        else localStorage.removeItem("mg_parent");
      }
    } catch (e) {
    }
    set({ currentParent: parent });
  },
  isAdminLoggedIn: false,
  setAdminLoggedIn: (v) => set({ isAdminLoggedIn: v }),
  showStudentLogin: false,
  setShowStudentLogin: (v) => set({ showStudentLogin: v }),
  showStudentRegister: false,
  setShowStudentRegister: (v) => set({ showStudentRegister: v }),
  showAdminLogin: false,
  setShowAdminLogin: (v) => set({ showAdminLogin: v }),
  adminTab: "students",
  setAdminTab: (tab) => set({ adminTab: tab }),
  studentTab: "videos",
  setStudentTab: (tab) => set({ studentTab: tab }),
  siteConfig: {},
  setSiteConfig: (config) => set({ siteConfig: config }),
  configLoaded: false,
  setConfigLoaded: (v) => set({ configLoaded: v }),
  socialLinks: {
    social_facebook: "",
    social_whatsapp_channel: "",
    social_instagram: "",
    social_youtube: ""
  },
  setSocialLinks: (links) => set({ socialLinks: links }),
  stats: null,
  setStats: (stats) => set({ stats }),
  galleryImages: [],
  setGalleryImages: (images) => set({ galleryImages: images }),
  pendingPaymentVideo: null,
  setPendingPaymentVideo: (v) => set({ pendingPaymentVideo: v }),
  logout: () => set({
    currentStudent: null,
    currentParent: null,
    currentAdmin: null,
    isAdminLoggedIn: false,
    currentView: "landing",
    adminTab: "students",
    studentTab: "videos",
    showStudentLogin: false,
    showStudentRegister: false,
    showAdminLogin: false,
    pendingPaymentVideo: null
  })
}));
