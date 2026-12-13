"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Save, Upload, Loader2, Image as ImageIcon, Trash2, Link2, Layout, GraduationCap, Compass, Lightbulb, BookOpen, Globe, CalendarClock, PlusCircle, Plus } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { PlatformLoader } from "@/components/PlatformLoader";
import { chunkedUpload } from "@/lib/chunked-upload";
import { VideoLinksCard } from "./VideoLinksCard";
var TEXT_SECTIONS = [
  {
    id: "navbar",
    title: "\u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0646\u0642\u0644",
    titleEn: "Navbar",
    icon: Layout,
    fields: [
      { key: "navbar_brand", label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0648\u0642\u0639 \u0641\u064A \u0627\u0644\u0646\u0627\u0641\u0628\u0627\u0631", type: "text" },
      { key: "navbar_subtitle", label: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0641\u0631\u0639\u064A \u0641\u064A \u0627\u0644\u0646\u0627\u0641\u0628\u0627\u0631", type: "text" }
    ]
  },
  {
    id: "hero",
    title: "\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0631\u0626\u064A\u0633\u064A",
    titleEn: "Hero Section",
    icon: GraduationCap,
    fields: [
      { key: "hero_badge", label: "\u0634\u0627\u0631\u0629 \u0627\u0644\u0628\u0637\u0644 | Hero Badge", type: "text" },
      { key: "hero_title_line1", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0628\u0637\u0644 \u0633\u0637\u0631 1", type: "text" },
      { key: "hero_title_line2", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0628\u0637\u0644 \u0633\u0637\u0631 2", type: "text" },
      { key: "hero_subtitle", label: "\u0646\u0635 \u0627\u0644\u0628\u0637\u0644 | Hero Subtitle", type: "textarea" },
      { key: "hero_stat1_value", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 1 \u0627\u0644\u0642\u064A\u0645\u0629", type: "text" },
      { key: "hero_stat1_label", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 1 \u0627\u0644\u062A\u0633\u0645\u064A\u0629", type: "text" },
      { key: "hero_stat2_value", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 2 \u0627\u0644\u0642\u064A\u0645\u0629", type: "text" },
      { key: "hero_stat2_label", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 2 \u0627\u0644\u062A\u0633\u0645\u064A\u0629", type: "text" },
      { key: "hero_stat3_value", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 3 \u0627\u0644\u0642\u064A\u0645\u0629", type: "text" },
      { key: "hero_stat3_label", label: "\u0625\u062D\u0635\u0627\u0626\u064A\u0629 3 \u0627\u0644\u062A\u0633\u0645\u064A\u0629", type: "text" },
      { key: "instructor_name", label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0639\u0644\u0645 | Instructor Name", type: "text" },
      { key: "instructor_name_en", label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0639\u0644\u0645 \u0628\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A (\u062A\u062D\u062A \u0627\u0644\u0635\u0648\u0631\u0629)", type: "text" },
      { key: "instructor_title", label: "\u0644\u0642\u0628 \u0627\u0644\u0645\u0639\u0644\u0645 | Instructor Title", type: "text" },
      { key: "hero_developer_url", label: "\u0631\u0627\u0628\u0637 Hero Developer Portfolio", type: "text" },
      { key: "prime_developer_url", label: "\u0631\u0627\u0628\u0637 Prime Developer (Powered by)", type: "text" },
      { key: "hero_developer_label", label: "\u0643\u0644\u0645\u0629 Hero Developer (\u0627\u0644\u0646\u0635 \u0627\u0644\u0638\u0627\u0647\u0631)", type: "text" },
      { key: "footer_made_by_label", label: "\u0643\u0644\u0645\u0629 Made by ... (\u0627\u0644\u0646\u0635 \u0627\u0644\u0638\u0627\u0647\u0631 \u0641\u064A \u0627\u0644\u0641\u0648\u062A\u0631)", type: "text" }
    ]
  },
  {
    id: "features",
    title: "\u0642\u0633\u0645 \u0627\u0644\u0645\u0645\u064A\u0632\u0627\u062A",
    titleEn: "Features Section",
    icon: BookOpen,
    fields: [
      { key: "features_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "features_subtitle", label: "\u0648\u0635\u0641 \u0627\u0644\u0642\u0633\u0645", type: "textarea" },
      { key: "feature1_title", label: "\u0645\u064A\u0632\u0629 1 \u0627\u0644\u0639\u0646\u0648\u0627\u0646", type: "text" },
      { key: "feature1_desc", label: "\u0645\u064A\u0632\u0629 1 \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "feature2_title", label: "\u0645\u064A\u0632\u0629 2 \u0627\u0644\u0639\u0646\u0648\u0627\u0646", type: "text" },
      { key: "feature2_desc", label: "\u0645\u064A\u0632\u0629 2 \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "feature3_title", label: "\u0645\u064A\u0632\u0629 3 \u0627\u0644\u0639\u0646\u0648\u0627\u0646", type: "text" },
      { key: "feature3_desc", label: "\u0645\u064A\u0632\u0629 3 \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "feature4_title", label: "\u0645\u064A\u0632\u0629 4 \u0627\u0644\u0639\u0646\u0648\u0627\u0646", type: "text" },
      { key: "feature4_desc", label: "\u0645\u064A\u0632\u0629 4 \u0627\u0644\u0648\u0635\u0641", type: "textarea" }
    ]
  },
  {
    id: "grades",
    title: "\u0627\u0644\u0633\u0646\u0648\u0627\u062A \u0627\u0644\u062F\u0631\u0627\u0633\u064A\u0629",
    titleEn: "Grades Section",
    icon: BookOpen,
    fields: [
      { key: "grades_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "grades_subtitle", label: "\u0648\u0635\u0641 \u0627\u0644\u0642\u0633\u0645", type: "textarea" }
    ]
  },
  {
    id: "schedule",
    title: "\u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0633\u0646\u062A\u0631",
    titleEn: "Schedule Page",
    icon: CalendarClock,
    fields: [
      { key: "schedule_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0635\u0641\u062D\u0629", type: "text" },
      { key: "schedule_badge", label: "\u0634\u0627\u0631\u0629 \u0627\u0644\u0635\u0641\u062D\u0629", type: "text" },
      { key: "schedule_subtitle", label: "\u0648\u0635\u0641 \u0627\u0644\u0635\u0641\u062D\u0629", type: "textarea" },
      { key: "schedule_brand", label: "\u0627\u0633\u0645 \u0627\u0644\u0628\u0631\u0627\u0646\u062F \u062A\u062D\u062A \u0627\u0644\u0639\u0646\u0648\u0627\u0646", type: "text" },
      { key: "schedule_footer_note", label: "\u0645\u0644\u0627\u062D\u0638\u0629 \u0627\u0644\u0641\u0648\u062A\u0631", type: "textarea" },
      { key: "schedule_data", label: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F (JSON) - \u0627\u062A\u0631\u0643\u0647 \u0641\u0627\u0631\u063A \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629", type: "textarea" }
    ]
  },
  {
    id: "tips",
    title: "\u0646\u0635\u0627\u0626\u062D \u0627\u0644\u0623\u0633\u062A\u0627\u0630",
    titleEn: "Tips Section",
    icon: Lightbulb,
    fields: [
      { key: "tips_badge", label: "\u0634\u0627\u0631\u0629 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "tips_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "tips_subtitle", label: "\u0648\u0635\u0641 \u0627\u0644\u0642\u0633\u0645", type: "textarea" },
      { key: "tips_card1_title", label: "\u0646\u0635\u064A\u062D\u0629 1 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "tips_card1_title_en", label: "\u0646\u0635\u064A\u062D\u0629 1 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "tips_card1_desc", label: "\u0646\u0635\u064A\u062D\u0629 1 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "tips_card2_title", label: "\u0646\u0635\u064A\u062D\u0629 2 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "tips_card2_title_en", label: "\u0646\u0635\u064A\u062D\u0629 2 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "tips_card2_desc", label: "\u0646\u0635\u064A\u062D\u0629 2 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "tips_card3_title", label: "\u0646\u0635\u064A\u062D\u0629 3 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "tips_card3_title_en", label: "\u0646\u0635\u064A\u062D\u0629 3 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "tips_card3_desc", label: "\u0646\u0635\u064A\u062D\u0629 3 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "tips_card4_title", label: "\u0646\u0635\u064A\u062D\u0629 4 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "tips_card4_title_en", label: "\u0646\u0635\u064A\u062D\u0629 4 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "tips_card4_desc", label: "\u0646\u0635\u064A\u062D\u0629 4 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" }
    ]
  },
  {
    id: "guide",
    title: "\u062F\u0644\u064A\u0644 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
    titleEn: "Guide Section",
    icon: Compass,
    fields: [
      { key: "guide_badge", label: "\u0634\u0627\u0631\u0629 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "guide_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0642\u0633\u0645", type: "text" },
      { key: "guide_subtitle", label: "\u0648\u0635\u0641 \u0627\u0644\u0642\u0633\u0645", type: "textarea" },
      { key: "guide_card1_title", label: "\u062E\u0637\u0648\u0629 1 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card1_title_en", label: "\u062E\u0637\u0648\u0629 1 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card1_desc", label: "\u062E\u0637\u0648\u0629 1 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "guide_card2_title", label: "\u062E\u0637\u0648\u0629 2 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card2_title_en", label: "\u062E\u0637\u0648\u0629 2 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card2_desc", label: "\u062E\u0637\u0648\u0629 2 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "guide_card3_title", label: "\u062E\u0637\u0648\u0629 3 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card3_title_en", label: "\u062E\u0637\u0648\u0629 3 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card3_desc", label: "\u062E\u0637\u0648\u0629 3 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "guide_card4_title", label: "\u062E\u0637\u0648\u0629 4 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card4_title_en", label: "\u062E\u0637\u0648\u0629 4 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card4_desc", label: "\u062E\u0637\u0648\u0629 4 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "guide_card5_title", label: "\u062E\u0637\u0648\u0629 5 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card5_title_en", label: "\u062E\u0637\u0648\u0629 5 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card5_desc", label: "\u062E\u0637\u0648\u0629 5 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" },
      { key: "guide_card6_title", label: "\u062E\u0637\u0648\u0629 6 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0631\u0628\u064A", type: "text" },
      { key: "guide_card6_title_en", label: "\u062E\u0637\u0648\u0629 6 - \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0625\u0646\u062C\u0644\u064A\u0632\u064A", type: "text" },
      { key: "guide_card6_desc", label: "\u062E\u0637\u0648\u0629 6 - \u0627\u0644\u0648\u0635\u0641", type: "textarea" }
    ]
  },
  {
    id: "gallery",
    title: "\u0645\u0639\u0631\u0636 \u0627\u0644\u0635\u0648\u0631",
    titleEn: "Gallery Section",
    icon: ImageIcon,
    fields: [
      { key: "gallery_title", label: "\u0639\u0646\u0648\u0627\u0646 \u0645\u0639\u0631\u0636 \u0627\u0644\u0635\u0648\u0631", type: "text" },
      { key: "gallery_subtitle", label: "\u0648\u0635\u0641 \u0645\u0639\u0631\u0636 \u0627\u0644\u0635\u0648\u0631", type: "textarea" }
    ]
  },
  {
    id: "contact",
    title: "\u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0648\u0627\u0644\u0641\u0648\u062A\u0631",
    titleEn: "Contact & Footer",
    icon: Globe,
    fields: [
      { key: "whatsapp_number", label: "\u0631\u0642\u0645 \u0648\u0627\u062A\u0633\u0627\u0628 (\u0628\u062F\u0648\u0646 +)", type: "text" },
      { key: "social_facebook", label: "\u0631\u0627\u0628\u0637 \u0641\u064A\u0633\u0628\u0648\u0643", type: "text" },
      { key: "social_whatsapp_channel", label: "\u0631\u0627\u0628\u0637 \u0642\u0646\u0627\u0629 \u0648\u0627\u062A\u0633\u0627\u0628", type: "text" },
      { key: "social_instagram", label: "\u0631\u0627\u0628\u0637 \u0627\u0646\u0633\u062A\u062C\u0631\u0627\u0645", type: "text" },
      { key: "social_youtube", label: "\u0631\u0627\u0628\u0637 \u064A\u0648\u062A\u064A\u0648\u0628", type: "text" },
      { key: "footer_brand", label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0648\u0642\u0639 \u0641\u064A \u0627\u0644\u0641\u0648\u062A\u0631", type: "text" },
      { key: "footer_copyright", label: "\u0646\u0635 \u062D\u0642\u0648\u0642 \u0627\u0644\u0645\u0644\u0643\u064A\u0629", type: "text" },
      { key: "hero_developer_url", label: "\u0631\u0627\u0628\u0637 Hero Developer Portfolio", type: "text" },
      { key: "prime_developer_url", label: "\u0631\u0627\u0628\u0637 Prime Developer (Powered by)", type: "text" },
      { key: "hero_developer_label", label: "\u0643\u0644\u0645\u0629 Hero Developer (\u0627\u0644\u0646\u0635 \u0627\u0644\u0638\u0627\u0647\u0631)", type: "text" },
      { key: "footer_made_by_label", label: "\u0643\u0644\u0645\u0629 Made by ... (\u0627\u0644\u0646\u0635 \u0627\u0644\u0638\u0627\u0647\u0631 \u0641\u064A \u0627\u0644\u0641\u0648\u062A\u0631)", type: "text" }
    ]
  }
];
var IMAGE_SLOTS = [
  { configKey: "hero_bg_image", label: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0628\u0627\u0646\u0631 (\u0627\u0644\u062E\u0644\u0641\u064A\u0629)", labelEn: "Hero Banner Image", shape: "wide" },
  { configKey: "instructor_photo", label: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0639\u0644\u0645 (\u0627\u0644\u0647\u064A\u0631\u0648)", labelEn: "Instructor Photo (Hero)", shape: "circle" },
  { configKey: "profile_photo", label: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0628\u0631\u0648\u0641\u0627\u064A\u0644 (\u0641\u0648\u0642 \u0641\u064A \u0627\u0644\u0646\u0627\u0641\u0628\u0627\u0631)", labelEn: "Profile Photo (Navbar)", shape: "circle" },
  { configKey: "site_logo", label: "\u0634\u0639\u0627\u0631 \u0627\u0644\u0645\u0648\u0642\u0639", labelEn: "Site Logo", shape: "wide" },
  { configKey: "tip1_image", label: "\u0635\u0648\u0631\u0629 \u0646\u0635\u064A\u062D\u0629 1", labelEn: "Tip 1 Image", shape: "square" },
  { configKey: "tip2_image", label: "\u0635\u0648\u0631\u0629 \u0646\u0635\u064A\u062D\u0629 2", labelEn: "Tip 2 Image", shape: "square" },
  { configKey: "tips_bg_image", label: "\u0635\u0648\u0631\u0629 \u062E\u0644\u0641\u064A\u0629 \u0642\u0633\u0645 \u0627\u0644\u0646\u0635\u0627\u0626\u062D", labelEn: "Tips Section Background", shape: "wide" },
  { configKey: "tips_section_image", label: "\u0635\u0648\u0631\u0629 \u0642\u0633\u0645 \u0627\u0644\u0646\u0635\u0627\u0626\u062D (\u0627\u0644\u0648\u0633\u0637)", labelEn: "Tips Section Image (Center)", shape: "wide" },
  { configKey: "tip3_image", label: "\u0635\u0648\u0631\u0629 \u0646\u0635\u064A\u062D\u0629 3", labelEn: "Tip 3", shape: "square" },
  { configKey: "favicon_url", label: "\u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u062A\u0628\u0648\u064A\u0628 (Favicon)", labelEn: "Browser Tab Icon", shape: "square" }
];
export function CMSPanel() {
  var [config, setConfig] = useState({});
  var [loading, setLoading] = useState(true);
  var [saving, setSaving] = useState(false);
  var [uploading, setUploading] = useState(null);
  var fileRefs = useRef({});
  var [previews, setPreviews] = useState({});
  var [activeSection, setActiveSection] = useState("navbar");
  var loadConfig = async function() {
    setLoading(true);
    try {
      var res = await fetch("/api/config?fresh=" + Date.now());
      if (!res.ok) {
        var errText = "";
        try {
          errText = await res.text();
        } catch (x) {
        }
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A: " + res.status + " " + errText.substring(0, 100));
        setLoading(false);
        return;
      }
      var data = await res.json();
      if (data && data.error && data.defaults) {
        console.warn("CMSPanel: config API returned error shape, using defaults");
        data = data.defaults || {};
      }
      setConfig(data);
      var pvs = {};
      IMAGE_SLOTS.forEach(function(slot) {
        pvs[slot.configKey] = data[slot.configKey] || "";
      });
      setPreviews(pvs);
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A");
    }
    setLoading(false);
  };
  useEffect(function() {
    loadConfig();
  }, []);
  var handleSave = async function() {
    setSaving(true);
    try {
      var cleanConfig = {};
      var keys = Object.keys(config);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (key === "error" || key === "defaults" || key === "grades_data" || key === "schedule_data" || key === "favicon_reset_v1") continue;
        cleanConfig[key] = config[key];
      }
      var res = await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanConfig)
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0628\u0646\u062C\u0627\u062D | Settings saved");
        var storeState = await (await import("@/stores/app-store")).useAppStore.getState();
        storeState.setSiteConfig(cleanConfig);
      } else {
        var errText = "";
        try {
          errText = await res.text();
        } catch (x) {
        }
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638: " + res.status + " " + errText.substring(0, 150));
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  var handleUpload = async function(file, configKey) {
    setUploading(configKey);
    try {
      var data = await chunkedUpload(file, "photos");
      var newConfig = Object.assign({}, config);
      newConfig[configKey] = data.filePath;
      setConfig(newConfig);
      setPreviews(function(prev) {
        var n = Object.assign({}, prev);
        n[configKey] = data.filePath;
        return n;
      });
      toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0646\u062C\u0627\u062D");
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629");
    }
    setUploading(null);
  };
  var handleRemove = function(configKey) {
    var newConfig = Object.assign({}, config);
    newConfig[configKey] = "";
    setConfig(newConfig);
    setPreviews(function(prev) {
      var n = Object.assign({}, prev);
      n[configKey] = "";
      return n;
    });
    toast.success("\u062A\u0645 \u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0635\u0648\u0631\u0629");
  };
  var handleSetUrl = function(configKey, url) {
    var newConfig = Object.assign({}, config);
    newConfig[configKey] = url;
    setConfig(newConfig);
    setPreviews(function(prev) {
      var n = Object.assign({}, prev);
      n[configKey] = url;
      return n;
    });
  };
  var parseCustomItems = function(key) {
    var raw = config[key];
    if (typeof raw !== "string" || raw.trim() === "") return [];
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      var out = [];
      for (var i = 0; i < parsed.length; i++) {
        var it = parsed[i];
        if (!it || typeof it !== "object") continue;
        out.push({
          titleAr: typeof it.titleAr === "string" ? it.titleAr : "",
          titleEn: typeof it.titleEn === "string" ? it.titleEn : "",
          descAr: typeof it.descAr === "string" ? it.descAr : "",
          descEn: typeof it.descEn === "string" ? it.descEn : ""
        });
      }
      return out;
    } catch (e) {
      return [];
    }
  };
  var persistConfig = async function(newConfig, okMsg) {
    try {
      var cleanConfig = {};
      var keys = Object.keys(newConfig);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] === "error" || keys[i] === "defaults" || keys[i] === "grades_data" || keys[i] === "schedule_data" || keys[i] === "favicon_reset_v1") continue;
        cleanConfig[keys[i]] = newConfig[keys[i]];
      }
      var res = await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanConfig)
      });
      if (res.ok) {
        toast.success(okMsg);
        var storeState = await (await import("@/stores/app-store")).useAppStore.getState();
        storeState.setSiteConfig(cleanConfig);
      } else {
        var errText = "";
        try {
          errText = await res.text();
        } catch (x) {
        }
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638: " + res.status + " " + errText.substring(0, 150));
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var handleAddCustomItem = function(key, okMsg) {
    var items = parseCustomItems(key);
    items.push({ titleAr: "", titleEn: "", descAr: "", descEn: "" });
    var newConfig = Object.assign({}, config);
    newConfig[key] = JSON.stringify(items);
    setConfig(newConfig);
    persistConfig(newConfig, okMsg);
  };
  var handleDeleteCustomItem = function(key, idx, okMsg) {
    var items = parseCustomItems(key);
    if (!items[idx]) return;
    items.splice(idx, 1);
    var newConfig = Object.assign({}, config);
    newConfig[key] = JSON.stringify(items);
    setConfig(newConfig);
    persistConfig(newConfig, okMsg);
  };
  var handleEditCustomItem = function(key, idx, field, value) {
    var items = parseCustomItems(key);
    if (!items[idx]) return;
    items[idx] = Object.assign({}, items[idx]);
    items[idx][field] = value;
    var newConfig = Object.assign({}, config);
    newConfig[key] = JSON.stringify(items);
    setConfig(newConfig);
  };
  var handleSaveCustom = function() {
    persistConfig(Object.assign({}, config), "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A \u0628\u0646\u062C\u0627\u062D | Custom content saved");
  };
  var renderCustomItemBox = function(key, idx, itemLabel) {
    var items = parseCustomItems(key);
    var item = items[idx];
    if (!item) return null;
    return <div key={key + "-" + idx} className="border border-border rounded-lg p-4 space-y-3 bg-muted/20">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-muted-foreground">{itemLabel} #{idx + 1}</p>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={handleSaveCustom} className="h-7">
              <Save className="h-3 w-3" />
              <span className="text-[10px] mr-1">حفظ</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={function() {
      handleDeleteCustomItem(key, idx, "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0639\u0646\u0635\u0631 (\u0627\u0636\u063A\u0637 \u062A\u0645 \u0625\u0646 \u0644\u0645 \u064A\u064F\u062D\u0641\u0638 \u0628\u0639\u062F)");
    }} className="h-7">
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-xs mb-1 block">عنوان عربي</Label>
            <Input
      value={item.titleAr}
      onChange={function(e) {
        handleEditCustomItem(key, idx, "titleAr", e.target.value);
      }}
      placeholder="مثال: راجع قبل النوم"
    />
          </div>
          <div>
            <Label className="text-xs mb-1 block">Title EN</Label>
            <Input
      value={item.titleEn}
      dir="ltr"
      onChange={function(e) {
        handleEditCustomItem(key, idx, "titleEn", e.target.value);
      }}
      placeholder="Review before bed"
    />
          </div>
          <div>
            <Label className="text-xs mb-1 block">وصف عربي</Label>
            <Textarea
      value={item.descAr}
      onChange={function(e) {
        handleEditCustomItem(key, idx, "descAr", e.target.value);
      }}
      rows={3}
      placeholder="الوصف بالعربي..."
    />
          </div>
          <div>
            <Label className="text-xs mb-1 block">Description EN</Label>
            <Textarea
      value={item.descEn}
      dir="ltr"
      onChange={function(e) {
        handleEditCustomItem(key, idx, "descEn", e.target.value);
      }}
      rows={3}
      placeholder="English description..."
    />
          </div>
        </div>
      </div>;
  };
  var renderCustomContentSection = function() {
    var customTipsItems = parseCustomItems("custom_tips");
    var customFeaturesItems = parseCustomItems("custom_features");
    return <div className="space-y-6">
        {
      /* نصائح إضافية | Custom Tips */
    }
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center justify-between">
              <span className="flex items-center gap-2"><Lightbulb className="h-5 w-5" />نصائح إضافية | Custom Tips</span>
              <Button size="sm" variant="outline" onClick={function() {
      handleAddCustomItem("custom_tips", "\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 \u0646\u0635\u064A\u062D\u0629 \u062C\u062F\u064A\u062F\u0629 \u2014 \u0627\u0645\u0644\u0623 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0627\u0636\u063A\u0637 \u062D\u0641\u0638");
    }}>
                <Plus className="h-4 w-4" />
                إضافة نصيحة جديدة
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {customTipsItems.length === 0 && <p className="text-sm text-muted-foreground">مفيش نصائح إضافية لسه — اضغط «إضافة نصيحة جديدة» وهتظهر مع النصائح الأساسية في الصفحة الرئيسية.</p>}
            {customTipsItems.map(function(_item, idx) {
      return renderCustomItemBox("custom_tips", idx, "\u0646\u0635\u064A\u062D\u0629 \u0625\u0636\u0627\u0641\u064A\u0629");
    })}
          </CardContent>
        </Card>

        {
      /* مميزات إضافية | Custom Features */
    }
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center justify-between">
              <span className="flex items-center gap-2"><PlusCircle className="h-5 w-5" />مميزات إضافية | Custom Features</span>
              <Button size="sm" variant="outline" onClick={function() {
      handleAddCustomItem("custom_features", "\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 \u0645\u064A\u0632\u0629 \u062C\u062F\u064A\u062F\u0629 \u2014 \u0627\u0645\u0644\u0623 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0627\u0636\u063A\u0637 \u062D\u0641\u0638");
    }}>
                <Plus className="h-4 w-4" />
                إضافة ميزة جديدة
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {customFeaturesItems.length === 0 && <p className="text-sm text-muted-foreground">مفيش مميزات إضافية لسه — اضغط «إضافة ميزة جديدة» وهتظهر بعد المميزات الأساسية في الصفحة الرئيسية.</p>}
            {customFeaturesItems.map(function(_item, idx) {
      return renderCustomItemBox("custom_features", idx, "\u0645\u064A\u0632\u0629 \u0625\u0636\u0627\u0641\u064A\u0629");
    })}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSaveCustom} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin ml-1" /> : <Save className="h-4 w-4 ml-1" />}
            {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A | Save Custom Content"}
          </Button>
        </div>
      </div>;
  };
  if (loading) return <PlatformLoader variant="inline" label="جاري تحميل المحتوى..." />;
  return <div className="space-y-6">
      {
    /* (ص119) الفيديوهات التعريفية — فيديو المنصة + فيديو المستر (نفس Zicola-Math) */
  }
      <VideoLinksCard />

      {
    /* Image Management */
  }
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center justify-between">
            <span className="flex items-center gap-2"><ImageIcon className="h-5 w-5" />إدارة الصور | Image Management</span>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u0643\u0644"}
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {IMAGE_SLOTS.map(function(slot) {
    var preview = previews[slot.configKey] || "";
    var isUploading = uploading === slot.configKey;
    return <div key={slot.configKey} className="flex flex-col items-center gap-2 p-4 rounded-lg border border-dashed hover:border-primary/30 transition-colors">
                  <div className={"overflow-hidden border-2 border-primary/20 shrink-0 bg-muted " + (slot.shape === "circle" ? "w-24 h-24 rounded-full" : slot.shape === "wide" ? "w-full h-24 rounded-lg" : "w-full h-20 rounded-lg")}>
                    {preview ? <img src={preview} alt={slot.label} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        {slot.shape === "circle" ? <span className="text-2xl">👤</span> : <ImageIcon className="h-6 w-6" />}
                      </div>}
                  </div>
                  <p className="text-xs font-medium text-center">{slot.label} | {slot.labelEn}</p>
                  <div className="flex items-center gap-1.5">
                    <input
      ref={function(el) {
        fileRefs.current[slot.configKey] = el;
      }}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={function(e) {
        var f = e.target.files?.[0];
        if (f) handleUpload(f, slot.configKey);
      }}
    />
                    <Button variant="outline" size="sm" onClick={function() {
      fileRefs.current[slot.configKey]?.click();
    }} disabled={isUploading} className="h-8">
                      {isUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                      <span className="text-[10px] mr-1">رفع</span>
                    </Button>
                    {preview && <Button variant="ghost" size="sm" onClick={function() {
      handleRemove(slot.configKey);
    }} className="h-8">
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>}
                  </div>
                  <div className="flex items-center gap-1.5 w-full">
                    <Link2 className="h-3 w-3 text-muted-foreground shrink-0" />
                    <Input
      placeholder="أو أدخل رابط صورة..."
      value={config[slot.configKey] && !config[slot.configKey].startsWith("/uploads/") ? config[slot.configKey] : ""}
      onChange={function(e) {
        handleSetUrl(slot.configKey, e.target.value);
      }}
      dir="ltr"
      className="h-7 text-[10px]"
    />
                  </div>
                </div>;
  })}
          </div>
        </CardContent>
      </Card>

      {
    /* Section Tabs */
  }
      <div className="flex flex-wrap gap-2">
        {TEXT_SECTIONS.map(function(section) {
    var IconComp = section.icon;
    var isActive = activeSection === section.id;
    return <Button
      key={section.id}
      variant={isActive ? "default" : "outline"}
      size="sm"
      onClick={function() {
        setActiveSection(section.id);
      }}
      className="text-xs"
    >
              <IconComp className="h-3.5 w-3.5 mr-1.5" />
              {section.title}
            </Button>;
  })}
        {
    /* (و78) تاب إضافة نصائح ومميزات ديناميكية */
  }
        <Button
    key="custom-content"
    variant={activeSection === "custom-content" ? "default" : "outline"}
    size="sm"
    onClick={function() {
      setActiveSection("custom-content");
    }}
    className="text-xs"
  >
          <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
          إضافة نصائح ومميزات
        </Button>
      </div>

      {
    /* (و78) Custom Tips & Features — إضافة نصائح ومميزات جديدة ديناميكيًا */
  }
      {activeSection === "custom-content" && renderCustomContentSection()}

      {
    /* Active Section Fields */
  }
      {TEXT_SECTIONS.map(function(section) {
    if (section.id !== activeSection) return null;
    var IconComp = section.icon;
    return <Card key={section.id}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <IconComp className="h-5 w-5" />{section.title} | {section.titleEn}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-5 sm:grid-cols-2">
                {section.fields.map(function(field) {
      return <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                      <Label className="text-xs mb-1 block">{field.label}</Label>
                      {field.type === "textarea" ? <Textarea
        value={config[field.key] || ""}
        onChange={function(e) {
          var n = Object.assign({}, config);
          n[field.key] = e.target.value;
          setConfig(n);
        }}
        rows={3}
      /> : <Input
        value={config[field.key] || ""}
        onChange={function(e) {
          var n = Object.assign({}, config);
          n[field.key] = e.target.value;
          setConfig(n);
        }}
      />}
                    </div>;
    })}
              </div>
              <div className="mt-4 flex justify-end">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin ml-1" /> : <Save className="h-4 w-4 ml-1" />}
                  {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 | Save"}
                </Button>
              </div>
            </CardContent>
          </Card>;
  })}
    </div>;
}
