"use client";
import { useState, useEffect } from "react";
export function useAuth() {
  const [student, setStudent] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    try {
      const storedStudent = localStorage.getItem("mg_student");
      /* (و150 التحصين): بيانات الأدمن عمرها ما بتتخزن في localStorage —
         الجلسة بتتأكد من السيرفر بالكوكي الموقّع /api/admin/whoami،
         ولو فيه بيانات أدمن قديمة متخزنة من نسخ قديمة بتتشال هنا */
      localStorage.removeItem("mg_admin");
      if (storedStudent) {
        setStudent(JSON.parse(storedStudent));
      }
    } catch (e) {
      console.error("Failed to parse auth", e);
    } finally {
      setLoading(false);
    }
  }, []);
  const loginStudent = (data) => {
    localStorage.setItem("mg_student", JSON.stringify(data));
    localStorage.removeItem("mg_admin");
    setStudent(data);
    setAdmin(null);
  };
  const loginAdmin = (data) => {
    /* (و150 التحصين) الأدمن في الذاكرة بس — مفيش localStorage خالص */
    localStorage.removeItem("mg_admin");
    localStorage.removeItem("mg_student");
    setAdmin(data);
    setStudent(null);
  };
  const logout = () => {
    /* (و152) مسح كوكي جلسة الطالب الموقعة مع الخروج */
    try {
      fetch("/api/student-session/logout", { method: "POST" }).catch(function() {});
    } catch (eSess) {}
    localStorage.removeItem("mg_student");
    localStorage.removeItem("mg_admin");
    setStudent(null);
    setAdmin(null);
    window.location.href = "/";
  };
  const refreshStudent = async () => {
    if (!student?.id) return;
    try {
      const res = await fetch(`/api/students/${student.id}`);
      if (res.ok) {
        const data = await res.json();
        setStudent(data);
        localStorage.setItem("mg_student", JSON.stringify(data));
      }
    } catch (e) {
      console.error("Refresh student failed", e);
    }
  };
  return {
    student,
    admin,
    loading,
    loginStudent,
    loginAdmin,
    logout,
    refreshStudent,
    isStudent: !!student,
    isAdmin: !!admin
  };
}
