"use client";
import { useAppStore } from "@/stores/app-store";
import { Card, CardContent } from "@/components/ui/card";
import { BookOpen, Brain, Puzzle, ClipboardCheck, Star, Target, Zap, Award, Sparkles, TrendingUp } from "lucide-react";
var FEATURE_ICONS = [BookOpen, Brain, Puzzle, ClipboardCheck, Star, Target, Zap, Award, Sparkles, TrendingUp];
var FEATURE_COLORS = [
  "bg-[#EA580C]/10 text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]",
  "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  "bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  "bg-teal-500/10 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
  "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400"
];
export function FeaturesSection() {
  const { siteConfig } = useAppStore();
  const cfg = siteConfig;
  const features = [
    {
      icon: BookOpen,
      title: cfg.feature1_title || "\u0634\u0631\u062D \u0645\u0628\u0633\u0637 | Simplified Explanations",
      description: cfg.feature1_desc || "\u0634\u0631\u062D \u0648\u0627\u0636\u062D \u0648\u0645\u0628\u0633\u0637 \u0644\u0643\u0644 \u062F\u0631\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0628\u0637\u0631\u064A\u0642\u0629 \u062A\u0633\u0627\u0639\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u0639\u0644\u0649 \u0627\u0644\u0641\u0647\u0645 \u0627\u0644\u0633\u0631\u064A\u0639 \u0648\u0627\u0644\u0627\u0633\u062A\u064A\u0639\u0627\u0628 \u0627\u0644\u0639\u0645\u064A\u0642 \u0644\u0645\u0641\u0627\u0647\u064A\u0645 Algebra \u0648 Geometry \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629.",
      color: "bg-[#EA580C]/10 text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]"
    },
    {
      icon: Brain,
      title: cfg.feature2_title || "\u0641\u0647\u0645 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A | Deep Understanding",
      description: cfg.feature2_desc || "\u0646\u0631\u0643\u0651\u0632 \u0639\u0644\u0649 \u0641\u0647\u0645 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629 \u0645\u0646 \u0627\u0644\u062C\u0630\u0648\u0631 \u0648\u0644\u064A\u0633 \u0627\u0644\u062D\u0641\u0638 \u0641\u0642\u0637\u060C \u0645\u0645\u0627 \u064A\u0628\u0646\u064A \u0642\u062F\u0631\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0639\u0644\u0649 \u062D\u0644 \u0623\u064A \u0645\u0633\u0623\u0644\u0629 \u0641\u064A Formulas \u0648 Problem Solving.",
      color: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
    },
    {
      icon: Puzzle,
      title: cfg.feature3_title || "\u062D\u0644 \u0627\u0644\u0645\u0633\u0627\u0626\u0644 | Step-by-Step Solutions",
      description: cfg.feature3_desc || "\u062D\u0644 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0644\u0644\u0645\u0633\u0627\u0626\u0644 \u0627\u0644\u0645\u0639\u0642\u062F\u0629 \u0645\u0639 Cheat Sheets \u0648\u0645\u0644\u062E\u0635\u0627\u062A \u0628\u0635\u0631\u064A\u0629 \u062A\u0633\u0647\u0651\u0644 \u0627\u0644\u0641\u0647\u0645 \u0648\u0627\u0644\u062A\u0630\u0643\u0651\u0631 \u0644\u0643\u0644 \u0645\u0646 Algebra \u0648 Trigonometry.",
      color: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400"
    },
    {
      icon: ClipboardCheck,
      title: cfg.feature4_title || "\u062A\u062D\u0636\u064A\u0631 \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A | Reviews & Exams",
      description: cfg.feature4_desc || "\u062A\u062D\u0636\u064A\u0631 \u0634\u0627\u0645\u0644 \u0648\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u062F\u0648\u0631\u064A\u0629 \u0648\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A \u0623\u0633\u0628\u0648\u0639\u064A\u0629 \u0644\u0636\u0645\u0627\u0646 \u0627\u0644\u062A\u0641\u0648\u0651\u0642 \u0648\u0627\u0644\u0627\u0633\u062A\u0639\u062F\u0627\u062F \u0627\u0644\u0643\u0627\u0645\u0644 \u0644\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0641\u064A \u062C\u0645\u064A\u0639 \u0641\u0631\u0648\u0639 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A.",
      color: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
    }
  ];
  var customFeatures = [];
  try {
    var rawCustomFeatures = cfg.custom_features;
    if (typeof rawCustomFeatures === "string" && rawCustomFeatures.trim() !== "") {
      var parsedCustomFeatures = JSON.parse(rawCustomFeatures);
      if (Array.isArray(parsedCustomFeatures)) {
        for (var cfi = 0; cfi < parsedCustomFeatures.length; cfi++) {
          var cf = parsedCustomFeatures[cfi];
          if (!cf || typeof cf !== "object") continue;
          var cfTitleAr = typeof cf.titleAr === "string" ? cf.titleAr : "";
          var cfTitleEn = typeof cf.titleEn === "string" ? cf.titleEn : "";
          var cfDescAr = typeof cf.descAr === "string" ? cf.descAr : "";
          var cfDescEn = typeof cf.descEn === "string" ? cf.descEn : "";
          if (!cfTitleAr && !cfTitleEn && !cfDescAr && !cfDescEn) continue;
          customFeatures.push({
            _uid: "custom-feature-" + cfi,
            icon: FEATURE_ICONS[(4 + cfi) % FEATURE_ICONS.length],
            title: [cfTitleAr, cfTitleEn].filter(Boolean).join(" | ") || "\u0645\u064A\u0632\u0629 \u0625\u0636\u0627\u0641\u064A\u0629",
            description: [cfDescAr, cfDescEn].filter(Boolean).join(" "),
            color: FEATURE_COLORS[(4 + cfi) % FEATURE_COLORS.length]
          });
        }
      }
    }
  } catch (e) {
  }
  var allFeatures = features.concat(customFeatures);
  return <section className="py-16 sm:py-20 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-12">
          <h2 className="text-2xl font-bold sm:text-3xl">{cfg.features_title || "\u0644\u0645\u0627\u0630\u0627 \u062A\u062E\u062A\u0627\u0631\u0646\u0627\u061F | Why Choose Us?"}</h2>
          <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
            {cfg.features_subtitle || "\u0646\u0642\u062F\u0651\u0645 \u0644\u0643 \u062A\u062C\u0631\u0628\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0641\u0631\u064A\u062F\u0629 \u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0634\u0631\u062D \u0627\u0644\u0645\u0628\u0633\u0637 \u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u0639\u0645\u0644\u064A \u0641\u064A Algebra, Geometry, and More"}
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {allFeatures.map((feature) => <Card
    key={feature._uid || feature.title}
    className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-border/50"
  >
              <CardContent className="p-6 space-y-4">
                <div
    className={`inline-flex h-12 w-12 items-center justify-center rounded-lg ${feature.color}`}
  >
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-base leading-snug">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </CardContent>
            </Card>)}
        </div>
      </div>
    </section>;
}
