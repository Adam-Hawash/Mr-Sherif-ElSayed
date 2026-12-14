// @ts-nocheck
import { useAppStore } from "@/stores/app-store";

/* التحصين v3 (الملكية): رقم الطالب المسجل حاليًا — بيتبعت مع كل نداء
   بيانات خاصة عشان السيرفر يأكد الملكية (رقم مطابق لسجل الطالب).
   بيتقرأ من ستور الواجهة مباشرة من غير hooks — عشان يشتغل في أي
   مكان في كود العميل. مفيش قيمة ثابتة ولا تخمين — لو مفيش طالب
   مسجل الرقم فاضي والسيرفر هيرد 403 زي أي حد مش موثوق. */
export function getMyPhone(): string {
  try {
    var s: any = (useAppStore as any).getState ? (useAppStore as any).getState() : null;
    var st = s && s.currentStudent;
    return String((st && st.phone) || "");
  } catch (e) {
    return "";
  }
}
