"use client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/stores/app-store";
import {
  BookOpen,
  Video,
  ClipboardList,
  FileText,
  Layers,
  Trophy,
  Compass
} from "lucide-react";
var GUIDE_ICONS = [BookOpen, Video, ClipboardList, FileText, Layers, Trophy];
var GUIDE_COLORS = [
  "bg-[#EA580C]/10 text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]",
  "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  "bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400"
];
export default function FeaturesGuideSection() {
  var { siteConfig } = useAppStore();
  var cfg = siteConfig;
  var cards = [
    {
      icon: GUIDE_ICONS[0],
      titleAr: cfg.guide_card1_title || "\u062A\u0633\u062C\u064A\u0644 \u062D\u0633\u0627\u0628\u0643",
      titleEn: cfg.guide_card1_title_en || "Register",
      description: cfg.guide_card1_desc || "\u0623\u0646\u0634\u0626 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0633\u0631\u0639\u0629 \u0648\u0633\u0647\u0648\u0644\u0629. \u0627\u062E\u062A\u0631 \u0635\u0641\u0651\u0643 \u0627\u0644\u062F\u0631\u0627\u0633\u064A \u0648\u0627\u0628\u062F\u0623 \u0631\u062D\u0644\u062A\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0641\u0648\u0631\u0627\u064B. Create your account quickly and start learning.",
      color: GUIDE_COLORS[0]
    },
    {
      icon: GUIDE_ICONS[1],
      titleAr: cfg.guide_card2_title || "\u0645\u0634\u0627\u0647\u062F\u0629 \u0627\u0644\u062F\u0631\u0648\u0633",
      titleEn: cfg.guide_card2_title_en || "Watch Lessons",
      description: cfg.guide_card2_desc || "\u062A\u0627\u0628\u0639 \u0634\u0631\u0648\u062D\u0627\u062A \u0645\u0628\u0633\u0651\u0637\u0629 \u0648\u0645\u062A\u0633\u0644\u0633\u0644\u0629 \u0644\u0643\u0644 \u062F\u0631\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0628\u0623\u0633\u0644\u0648\u0628 \u062A\u0641\u0627\u0639\u0644\u064A \u064A\u062C\u0639\u0644 \u0627\u0644\u0641\u0647\u0645 \u0623\u0633\u0647\u0644. Watch simplified, step-by-step video lessons.",
      color: GUIDE_COLORS[1]
    },
    {
      icon: GUIDE_ICONS[2],
      titleAr: cfg.guide_card3_title || "\u062D\u0644 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A",
      titleEn: cfg.guide_card3_title_en || "Homework",
      description: cfg.guide_card3_desc || "\u0623\u0643\u0645\u0644 \u0648\u0627\u062C\u0628\u0627\u062A\u0643 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A\u0629 \u0648\u062D\u0644\u0651 \u0627\u0644\u062A\u0645\u0627\u0631\u064A\u0646 \u0644\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0648\u0627\u062E\u062A\u0628\u0627\u0631 \u0641\u0647\u0645\u0643. Complete weekly homework to reinforce your learning.",
      color: GUIDE_COLORS[2]
    },
    {
      icon: GUIDE_ICONS[3],
      titleAr: cfg.guide_card4_title || "\u0623\u062F\u0627\u0621 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A",
      titleEn: cfg.guide_card4_title_en || "Take Exams",
      description: cfg.guide_card4_desc || "\u0634\u0627\u0631\u0643 \u0641\u064A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u0648\u0631\u064A\u0629 \u0644\u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0633\u062A\u0648\u0627\u0643 \u0648\u0627\u0644\u0627\u0633\u062A\u0639\u062F\u0627\u062F \u0644\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629. Take periodic exams to track your progress.",
      color: GUIDE_COLORS[3]
    },
    {
      icon: GUIDE_ICONS[4],
      titleAr: cfg.guide_card5_title || "\u0628\u0637\u0627\u0642\u0627\u062A \u062A\u0639\u0644\u064A\u0645\u064A\u0629",
      titleEn: cfg.guide_card5_title_en || "Flashcards",
      description: cfg.guide_card5_desc || "\u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0648\u0627\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629 \u0628\u0634\u0643\u0644 \u0633\u0631\u064A\u0639. Review formulas and terms with flashcards.",
      color: GUIDE_COLORS[4]
    },
    {
      icon: GUIDE_ICONS[5],
      titleAr: cfg.guide_card6_title || "\u062A\u062D\u062F\u064A\u0627\u062A \u0648\u0645\u0633\u0627\u0628\u0642\u0627\u062A",
      titleEn: cfg.guide_card6_title_en || "Challenges",
      description: cfg.guide_card6_desc || "\u062A\u0646\u0627\u0641\u0633 \u0645\u0639 \u0632\u0645\u0644\u0627\u0626\u0643 \u0641\u064A \u062A\u062D\u062F\u064A\u0627\u062A \u0631\u064A\u0627\u0636\u064A\u0629 \u0645\u0645\u062A\u0639\u0629 \u0648\u0627\u0631\u0628\u062D \u0645\u0631\u0627\u0643\u0632 \u0645\u062A\u0642\u062F\u0645\u0629. Compete in fun math challenges with your classmates.",
      color: GUIDE_COLORS[5]
    }
  ];
  return <section className="py-16 sm:py-20 bg-muted/30" dir="rtl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {
    /* Section Header */
  }
        <div className="text-center mb-12 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Compass className="h-4 w-4" />
            <span>{cfg.guide_badge || "\u062F\u0644\u064A\u0644\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A | Learning Guide"}</span>
          </div>
          <h2 className="text-2xl font-bold sm:text-3xl text-foreground">
            {cfg.guide_title || "\u0643\u064A\u0641 \u062A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0645\u0646\u0635\u0629\u061F | How to Use the Platform"}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-sm sm:text-base">
            {cfg.guide_subtitle || "\u0633\u062A \u062E\u0637\u0648\u0627\u062A \u0628\u0633\u064A\u0637\u0629 \u062A\u0628\u062F\u0623 \u0628\u064A\u0647\u0645 \u0631\u062D\u0644\u062A\u0643 \u0645\u0639\u0627\u0646\u0627 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629"}
          </p>
        </div>

        {
    /* Cards Grid */
  }
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(function(card, index) {
    return <Card
      key={card.titleEn}
      className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-border/50 bg-card"
    >
                <CardContent className="p-6 space-y-4">
                  {
      /* Step Number + Icon */
    }
                  <div className="flex items-center gap-3">
                    <div
      className={"inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 " + card.color}
    >
                      <card.icon className="h-6 w-6" />
                    </div>
                    <Badge
      variant="secondary"
      className="text-xs font-medium"
    >
                      {String(index + 1).padStart(2, "0")}
                    </Badge>
                  </div>

                  {
      /* Title */
    }
                  <h3 className="font-semibold text-base leading-snug text-foreground">
                    <span className="block">{card.titleAr}</span>
                    <span className="block text-sm text-muted-foreground font-normal mt-0.5">
                      {card.titleEn}
                    </span>
                  </h3>

                  {
      /* Description */
    }
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                </CardContent>
              </Card>;
  })}
        </div>
      </div>
    </section>;
}
