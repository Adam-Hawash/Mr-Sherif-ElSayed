// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
var DEFAULTS = {
  // === Navbar ===
  // (2026-و8) وصف المنصة تحت اسم المستر — طلب المستر حرفيًا:
  // «اكتب تحت اسم المنصة أو اسم المستر: الماث أسهل مع مستر شريف»
  navbar_brand: "Mr. Sherif ElSayed",
  navbar_subtitle: "\u0627\u0644\u0645\u0627\u062B \u0623\u0633\u0647\u0644 \u0645\u0639 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641",
  // === Hero Section ===
  hero_badge: "\u{1F393} \u062A\u0639\u0644\u0651\u0645 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0628\u0637\u0631\u064A\u0642\u0629 \u0639\u0627\u0645\u0629 \u0648\u0645\u0645\u062A\u0639\u0629!",
  /* (ص119) الفيديو التعريفي في أعلى الصفحة الرئيسية (لينك يوتيوب/درايف/فيميو/ستريمابل
     أو ملف مرفوع) — فاضي = القسم مش بيظهر خالص من الـ DOM */
  intro_video_url: "",
  /* (ص119) الفيديو التعريفي عن المستر — بيظهر قبل قسم المعرض — نفس المنطق بالظبط */
  teacher_video_url: "",
  hero_title_line1: "Mr. Sherif ElSayed",
  hero_title_line2: "\u0645\u0646\u0635\u0629 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0627\u0644\u0645\u062A\u0643\u0627\u0645\u0644\u0629",
  hero_subtitle: "\u0645\u062F\u0631\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A\u060C \u0628\u0634\u0631\u062D\u0644\u0643 \u0627\u0644\u0645\u0627\u062B \u0628\u0637\u0631\u064A\u0642\u0629 \u0647\u062A\u0641\u0647\u0645\u0647\u0627 \u0645\u0646 \u0623\u0648\u0644 \u0645\u0631\u0629 \u2728 \u0634\u0631\u062D \u0633\u0647\u0644\u060C \u0623\u0641\u0643\u0627\u0631 \u0630\u0643\u064A\u0629\u060C \u0648\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0639\u0644\u0649 \u0637\u0648\u0644 \u2014 \u0643\u0644 \u062F\u0647 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0644\u062D\u062F \u0645\u0627 \u062A\u0648\u0635\u0644 \u0644\u0623\u0639\u0644\u0649 \u0645\u062C\u0645\u0648\u0639 \u0625\u0646 \u0634\u0627\u0621 \u0627\u0644\u0644\u0647.",
  hero_stat1_value: "5",
  hero_stat1_label: "\u0635\u0641\u0648\u0641 \u062F\u0631\u0627\u0633\u064A\u0629",
  hero_stat2_value: "100+",
  hero_stat2_label: "\u062F\u0631\u0633 \u0641\u064A\u062F\u064A\u0648",
  hero_stat3_value: "24/7",
  hero_stat3_label: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0633\u062A\u0645\u0631\u0629",
  hero_developer_url: "https://prime-developer-portfolio-11.vercel.app",
  hero_developer_label: "Hero Developer",
  footer_made_by_label: "Developed by Adam Hawash",
  prime_developer_url: "https://prime-developer-portfolio-11.vercel.app",
  // === Schedule Page ===
  schedule_title: "\u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0633\u0646\u062A\u0631",
  schedule_subtitle: "\u062C\u062F\u0648\u0644 \u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u062D\u0635\u0635 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A\u0629 \u0644\u0643\u0644 \u0627\u0644\u0635\u0641\u0648\u0641 \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u064A\u0648\u0645 \u0627\u0644\u0644\u064A \u064A\u0646\u0627\u0633\u0628\u0643 \u0648\u0627\u0639\u0631\u0641 \u0645\u0648\u0639\u062F \u062D\u0635\u062A\u0643",
  schedule_badge: "\u062C\u062F\u0648\u0644 \u0627\u0644\u062D\u0635\u0635 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A",
  schedule_footer_note: "\u0643\u0644 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F \u0628\u062A\u0648\u0642\u064A\u062A \u0627\u0644\u0642\u0627\u0647\u0631\u0629. \u0644\u0648 \u0639\u0646\u062F\u0643 \u0623\u064A \u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0639\u0646 \u0645\u0648\u0639\u062F \u062D\u0635\u062A\u0643 \u0643\u0644\u0645\u0646\u0627 \u0639\u0644\u0649 \u0648\u0627\u062A\u0633\u0627\u0628.",
  schedule_brand: "Mr. Sherif ElSayed",
  schedule_data: "",
  // === Instructor ===
  instructor_name: "\u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
  instructor_name_en: "Mr. Sherif ElSayed",
  instructor_title: "\u0645\u062F\u0631\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A | Math Teacher",
  instructor_photo: "",
  profile_photo: "",
  // === Features Section ===
  features_title: "\u0644\u064A\u0647 \u062A\u062E\u062A\u0627\u0631\u0646\u0627\u061F",
  features_subtitle: "\u062A\u062C\u0631\u0628\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0645\u062E\u062A\u0644\u0641\u0629 \u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0634\u0631\u062D \u0627\u0644\u0633\u0647\u0644 \u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u0639\u0645\u0644\u064A \u2014 Algebra \u0648 Geometry \u0648\u063A\u064A\u0631\u0647\u0645",
  feature1_title: "\u0634\u0631\u062D \u0628\u064A\u0633\u0647\u0651\u0644\u0644\u0643 \u0627\u0644\u0645\u0627\u062B",
  feature1_desc: "\u0634\u0631\u062D \u0648\u0627\u0636\u062D \u0648\u0633\u0647\u0644 \u0644\u0643\u0644 \u062F\u0631\u0633 \u0628\u0637\u0631\u064A\u0642\u0629 \u0647\u062A\u0641\u0647\u0645\u0647\u0627 \u0645\u0646 \u0623\u0648\u0644 \u0645\u0631\u0629\u060C \u0645\u0646 \u063A\u064A\u0631 \u0644\u062E\u0628\u0637\u0629 \u0648\u0644\u0627 \u062A\u0639\u0642\u064A\u062F.",
  feature2_title: "\u0641\u0647\u0645 \u0645\u0634 \u062D\u0641\u0638",
  feature2_desc: "\u0628\u0646\u0631\u0643\u0651\u0632 \u0625\u0646\u0643 \u062A\u0641\u0647\u0645 \u0627\u0644\u0641\u0643\u0631\u0629 \u0645\u0646 \u062C\u0648\u0627\u0647\u0627 \u0645\u0634 \u062A\u062D\u0641\u0638\u0647\u0627 \u0628\u0633 \u2014 \u0643\u062F\u0647 \u0647\u062A\u0639\u0631\u0641 \u062A\u062D\u0644 \u0623\u064A \u0645\u0633\u0623\u0644\u0629 \u0645\u0647\u0645\u0627 \u0643\u0627\u0646\u062A \u0635\u0639\u0628\u0629.",
  feature3_title: "\u062D\u0644 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629",
  feature3_desc: "\u0628\u0646\u062D\u0644 \u0627\u0644\u0645\u0633\u0627\u0626\u0644 \u0627\u0644\u0635\u0639\u0628\u0629 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629\u060C \u0648\u0645\u0639\u0627\u0647\u0627 \u0645\u0644\u062E\u0635\u0627\u062A \u0648\u0633\u0627\u064A\u0628\u0627\u062A \u0630\u0643\u064A\u0629 \u062A\u0633\u0647\u0651\u0644 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629.",
  feature4_title: "\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0628\u0627\u0633\u062A\u0645\u0631\u0627\u0631",
  feature4_desc: "\u0648\u0627\u062C\u0628\u0627\u062A \u0623\u0633\u0628\u0648\u0639\u064A\u0629 \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u062F\u0648\u0631\u064A\u0629 \u0639\u0634\u0627\u0646 \u062A\u0639\u0631\u0641 \u0645\u0633\u062A\u0648\u0627\u0643 \u062F\u0627\u064A\u0645\u0627\u064B \u0648\u062A\u0643\u0648\u0646 \u062C\u0627\u0647\u0632 \u0644\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A.",
  // === Grades Section ===
  grades_title: "\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u062F\u0631\u0627\u0633\u064A\u0629",
  grades_subtitle: "\u0627\u062E\u062A\u0627\u0631 \u0635\u0641\u0643 \u0648\u0647\u062A\u0644\u0627\u0642\u064A \u0643\u0644 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0644\u064A \u064A\u062E\u0635\u0643 \u2014 \u062F\u0631\u0648\u0633 \u0648\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A",
  // === Tips Section ===
  tips_badge: "\u0646\u0635\u0627\u064A\u062D \u0644\u0644\u062A\u0641\u0648\u0651\u0642",
  tips_title: "\u0646\u0635\u0627\u064A\u062D \u0627\u0644\u0645\u0633\u062A\u0631",
  tips_subtitle: "\u0646\u0635\u0627\u064A\u062D \u0630\u0647\u0628\u064A\u0629 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0639\u0634\u0627\u0646 \u062A\u062A\u0641\u0648\u0651\u0642 \u0641\u064A \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A",
  tips_card1_title: "\u062E\u0635\u0635 \u0648\u0642\u062A \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0643\u0644 \u064A\u0648\u0645",
  tips_card1_title_en: "Set Daily Review Time",
  tips_card1_desc: "\u0627\u062A\u0641\u0631\u0651\u063A 20-30 \u062F\u0642\u064A\u0642\u0629 \u0643\u0644 \u064A\u0648\u0645 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0644\u064A \u0623\u062E\u062F\u062A\u0647. \u0627\u0644\u0627\u0633\u062A\u0645\u0631\u0627\u0631\u064A\u0629 \u0647\u064A \u0633\u0631 \u0627\u0644\u062A\u0641\u0648\u0651\u0642 \u0641\u064A \u0627\u0644\u0645\u0627\u062B.",
  tips_card2_title: "\u0627\u0641\u0647\u0645 \u0645\u0634 \u0627\u062D\u0641\u0638",
  tips_card2_title_en: "Focus on Understanding",
  tips_card2_desc: "\u062D\u0627\u0648\u0644 \u062A\u0641\u0647\u0645 \u0644\u064A\u0647 \u0645\u0634 \u0628\u0633 \u0625\u0632\u0627\u064A. \u0627\u0644\u0641\u0647\u0645 \u0628\u064A\u062B\u0628\u0651\u062A \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u0641\u064A \u062F\u0645\u0627\u063A\u0643 \u0648\u064A\u0633\u0627\u0639\u062F\u0643 \u062A\u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u062C\u062F\u064A\u062F\u0629.",
  tips_card3_title: "\u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u0632\u064A\u0627\u062F\u0629 \u0643\u0644 \u064A\u0648\u0645",
  tips_card3_title_en: "Solve Extra Problems Daily",
  tips_card3_desc: "\u0645\u062A\u0643\u062A\u0641\u064A\u0634 \u0628\u0627\u0644\u0648\u0627\u062C\u0628 \u0628\u0633 \u2014 \u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u0632\u064A\u0627\u062F\u0629 \u0645\u0646 \u0627\u0644\u0643\u062A\u0627\u0628 \u0648\u0647\u062A\u0644\u0627\u0642\u064A \u0646\u0641\u0633\u0643 \u0628\u062A\u062D\u0633\u0646 \u0628\u0633\u0631\u0639\u0629.",
  tips_card4_title: "\u0645\u062A\u062A\u0643\u0633\u0641\u0634 \u062A\u0633\u0623\u0644",
  tips_card4_title_en: "Never Hesitate to Ask",
  tips_card4_desc: "\u0644\u0648 \u0645\u0634 \u0641\u0627\u0647\u0645 \u062D\u0627\u062C\u0629 \u0627\u0633\u0623\u0644 \u0639\u0644\u0649 \u0637\u0648\u0644. \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0630\u0643\u064A \u0647\u0648 \u0623\u0648\u0644 \u062E\u0637\u0648\u0629 \u0641\u064A \u0627\u0644\u0641\u0647\u0645.",
  // === Guide Section ===
  guide_badge: "\u062F\u0644\u064A\u0644\u0643 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629",
  guide_title: "\u0628\u062A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0645\u0646\u0635\u0629 \u0625\u0632\u0627\u064A\u061F",
  guide_subtitle: "\u0633\u062A \u062E\u0637\u0648\u0627\u062A \u0628\u0633\u064A\u0637\u0629 \u062A\u0628\u062F\u0623 \u0628\u064A\u0647\u0645 \u0631\u062D\u0644\u062A\u0643 \u0645\u0639\u0627\u0646\u0627",
  guide_card1_title: "\u0627\u0639\u0645\u0644 \u062D\u0633\u0627\u0628\u0643",
  guide_card1_title_en: "Register",
  guide_card1_desc: "\u0633\u062C\u0651\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0643 \u0641\u064A \u062F\u0642\u064A\u0642\u0629 \u0648\u0627\u062E\u062A\u0627\u0631 \u0635\u0641\u0643 \u0627\u0644\u062F\u0631\u0627\u0633\u064A \u0648\u0627\u0628\u062F\u0623 \u0639\u0644\u0649 \u0637\u0648\u0644.",
  guide_card2_title: "\u0634\u0648\u0641 \u0627\u0644\u062F\u0631\u0648\u0633",
  guide_card2_title_en: "Watch Lessons",
  guide_card2_desc: "\u062A\u0627\u0628\u0639 \u0627\u0644\u0634\u0631\u0648\u062D\u0627\u062A \u0627\u0644\u0645\u0631\u062A\u0628\u0629 \u0644\u0643\u0644 \u062F\u0631\u0633 \u0628\u0623\u0633\u0644\u0648\u0628 \u0633\u0647\u0644 \u064A\u062E\u0644\u064A\u0643 \u062A\u0641\u0647\u0645 \u0628\u0633\u0631\u0639\u0629.",
  guide_card3_title: "\u062D\u0644 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A",
  guide_card3_title_en: "Homework",
  guide_card3_desc: "\u062D\u0648\u0651\u0644 \u0648\u0627\u062C\u0628\u0627\u062A\u0643 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A\u0629 \u0639\u0634\u0627\u0646 \u062A\u062B\u0628\u0651\u062A \u0627\u0644\u0644\u064A \u0641\u0647\u0645\u062A\u0647 \u0648\u062A\u0639\u0631\u0641 \u0645\u0633\u062A\u0648\u0627\u0643.",
  guide_card4_title: "\u0627\u062F\u062E\u0644 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A",
  guide_card4_title_en: "Take Exams",
  guide_card4_desc: "\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u062F\u0648\u0631\u064A\u0629 \u0628\u062A\u0642\u064A\u0633 \u0645\u0633\u062A\u0648\u0627\u0643 \u0648\u0628\u062A\u062E\u0644\u064A\u0643 \u062C\u0627\u0647\u0632 \u0644\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A \u0627\u0644\u0643\u0628\u064A\u0631\u0629.",
  guide_card5_title: "\u0628\u0637\u0627\u0642\u0627\u062A \u0645\u0631\u0627\u062C\u0639\u0629",
  guide_card5_title_en: "Flashcards",
  guide_card5_desc: "\u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0648\u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0628\u0633\u0631\u0639\u0629.",
  guide_card6_title: "\u062A\u062D\u062F\u064A\u0627\u062A \u0648\u0645\u0633\u0627\u0628\u0642\u0627\u062A",
  guide_card6_title_en: "Challenges",
  guide_card6_desc: "\u0646\u0627\u0641\u0633 \u0632\u0645\u0627\u064A\u0644\u0643 \u0641\u064A \u062A\u062D\u062F\u064A\u0627\u062A \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0645\u0645\u062A\u0639\u0629 \u0648\u0627\u0643\u0633\u0628 \u0645\u0631\u0627\u0643\u0632 \u0645\u062A\u0642\u062F\u0645\u0629.",
  // === Gallery ===
  gallery_title: "\u0635\u0648\u0631 \u0637\u0644\u0627\u0628\u064A \u0627\u0644\u0623\u0639\u0632\u0627\u0621",
  gallery_subtitle: "\u0644\u062D\u0638\u0627\u062A \u0645\u0645\u064A\u0632\u0629 \u0645\u0646 \u0631\u062D\u0644\u062A\u0646\u0627 \u0645\u0639 \u0628\u0639\u0636",
  // === Social Links ===
  social_facebook: "",
  social_whatsapp_channel: "",
  social_instagram: "",
  social_youtube: "",
  // === WhatsApp Button ===
  whatsapp_number: "201017201680",
  // === Footer ===
  footer_brand: "Mr. Sherif ElSayed",
  footer_copyright: "\u062C\u0645\u064A\u0639 \u0627\u0644\u062D\u0642\u0648\u0642 \u0645\u062D\u0641\u0648\u0638\u0629 \u2014 Mr. Sherif ElSayed",
  // === Favicon ===
  favicon_url: "",
  // === Tips Section Background ===
  tips_bg_image: "",
  // === Tips Section Center Image ===
  tips_section_image: "",
  // === API Keys ===
  resend_api_key: "",
  // === Payment Numbers (shown to students) ===
  payment_vodafone_cash: "",
  payment_instapay: "",
  payment_fawry: "",
  // === (Z-30) القبول التلقائي للطلاب الجدد — طلب المستر: مفعّل افتراضيًا في كل المنصات ===
  // '1' = الطالب الجديد بيتقبل تلقائيًا ويدخل المنصة فورًا بعد التسجيل
  // '0' = الوضع القديم: الطالب بيتسجل pending وبيستنى موافقة الأدمن
  student_auto_approve: "1"
};
var SECRET_KEY_PATTERN = /apikey|secret|token|password|webhook|private|bearer|credential|vapidprivate/i;
function isSecretKey(key) {
  return SECRET_KEY_PATTERN.test(String(key || ""));
}
export async function GET(request) {
  /* (و144ج3) القراءة الخام أولًا — درس التشخيص اللاتيفي (/api/db-diag): القراءة
     الخام بتمشي على قاعدة البيانات الحقيقية (128 صف) بينما findMany كان
     بيرجّع صفر صفوف على النشر فالمنصة كانت بتعرض الافتراضيات بس — يعني
     الكونتنت المحفوظ ما كانش بيوصل لوحة الأدمن ولا الصفحات */
  var map = Object.assign({}, DEFAULTS);
  try {
    var rawRows = await db.$queryRawUnsafe("SELECT key, value FROM SiteConfig");
    var configs = (rawRows || []).map(function(r) {
      return { key: String(r.key || ""), value: r.value == null ? "" : String(r.value) };
    });
    for (var i = 0; i < configs.length; i++) {
      var c = configs[i];
      if (!c.key || c.key === "favicon_reset_v1") continue;
      /* التحصين v2: مفاتيح الأسرار (سر جلسة الأدمن، مفاتيح API...) عمرها ما تخرج
         في response عام — كان ممكن يفتح باب تزوير جلسة أدمن كاملة */
      if (isSecretKey(c.key)) continue;
      map[c.key] = c.value;
    }
  } catch (error) {
    console.error("Config fetch raw error:", error);
    try {
      var configs2 = await db.siteConfig.findMany();
      for (var j = 0; j < configs2.length; j++) {
        var c2 = configs2[j];
        if (!c2.key || c2.key === "favicon_reset_v1") continue;
        if (isSecretKey(c2.key)) continue;
        map[c2.key] = c2.value;
      }
    } catch (error2) {
      console.error("Config fetch model error:", error2);
    }
  }
  var res = NextResponse.json(map);
  var isFresh = false;
  try {
    isFresh = new URL(request.url).searchParams.has("fresh");
  } catch (eU) {
  }
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("x-cfg-v", "2");
  return res;
}
export async function PUT(request) {
  try {
    /* التحصين v2: تعديل إعدادات المنصة للأدمن بس + 10 طلبات كتابة/دقيقة */
    var cfgAdmin = await verifyAdminRequest();
    if (!cfgAdmin) {
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
    }
    var cfgBlocked = rateLimitRequest(request, {
      key: "config-put:ip:" + clientIp(request),
      limit: 10,
      message: "طلبات كتابة كتيرة أوي — استنى دقيقة"
    });
    if (cfgBlocked) return cfgBlocked;
    var body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
    }
    var keys = Object.keys(body);
    /* (و158) إصلاح «خطأ في الحفظ: 400 طلب كبير أوي» بطلب المستر: لوحة
       الإعدادات بتضغط حفظ فبتنبعت بيها كل مفاتيح الكونفج المقروءة —
       ومع كثرة المفاتيح المحفوظة في القاعدة العدد بيعدي 80 فالطلب بيرفض
       غلط. السقف بقى 300 مفتاح — لسه محدود ضد أي تلاعب وبياخد كل مفاتيح
       المنصة الفعلية */
    if (keys.length > 300) {
      return NextResponse.json({ error: "طلب كبير أوي" }, { status: 400 });
    }
    var upserts = [];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var value = body[key];
      if (String(key).length > 120) {
        return NextResponse.json({ error: "مفتاح غير صالح" }, { status: 400 });
      }
      if (String(value).length > 400000) {
        return NextResponse.json({ error: "قيمة كبيرة أوي" }, { status: 400 });
      }
      if (key === "error" || key === "defaults" || key === "grades_data" || key === "schedule_data" || key === "favicon_reset_v1") continue;
      let capturedKey = key;
      let capturedValue = String(value);
      /* (و144ب) درس لايف قاطع: upsert بفروع create مع محوّل libsql بيرجّع
         نجاح من غير ما ينفذ INSERT فعلًا — التحديث على مفتاح موجود بيحفظ
         والإنشاء الجديد بيضيع بصمت — فالكتابة كلها بقى SQL خام واحد
         INSERT ... ON CONFLICT (نفس الأسلوب المجرّب في هيلات القاعدة) */
      upserts.push(function() {
        return db.$executeRawUnsafe(
          "INSERT INTO SiteConfig (key, value, \"updatedAt\") VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, \"updatedAt\" = CURRENT_TIMESTAMP",
          capturedKey,
          capturedValue
        );
      });
    }
    if (upserts.length > 0) {
      await safeWrite(async function() {
        for (var u = 0; u < upserts.length; u++) {
          await upserts[u]();
        }
        return true;
      });
    }
    return NextResponse.json({ message: "Config updated" });
  } catch (error) {
    console.error("Config update error:", error);
    return NextResponse.json({ error: "Failed to update config", detail: error.message, code: error.code }, { status: 500 });
  }
}
