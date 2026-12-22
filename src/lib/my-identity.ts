// @ts-nocheck
import { useAppStore } from "@/stores/app-store";

/* التحصين v3 (الملكية): رقم الطالب المسجل حاليًا — بيتبعت مع كل نداء
   بيانات خاصة عشان السيرفر يأكد الملكية (رقم مطابق لسجل الطالب).
   بيتقرأ من ستور الواجهة مباشرة من غير hooks — عشان يشتغل في أي
   مكان في كود العميل. ولو الستور فاضي (مثلاً بعد reload والجلسة
   اترجعت من localStorage) بنرجّع للنسخة المحفوظة زي ما هي —
   (و152) عشان الرقم ما يضيعش أبدًا والطالب المسجل ما يترفضش. */
export function getMyPhone(): string {
  try {
    var s: any = (useAppStore as any).getState ? (useAppStore as any).getState() : null;
    var st = s && s.currentStudent;
    var p = String((st && st.phone) || "");
    if (p) return p;
  } catch (e) {
  }
  try {
    if (typeof window !== "undefined") {
      var raw = window.localStorage.getItem("mg_student");
      if (raw) {
        var saved = JSON.parse(raw);
        var sp = String((saved && saved.phone) || "");
        if (sp) return sp;
      }
    }
  } catch (e2) {
  }
  return "";
}
