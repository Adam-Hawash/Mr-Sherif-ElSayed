"use client";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore, gradesFromConfig } from "@/stores/app-store";
import { toast } from "sonner";
var gradeIcons = {
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G4",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G5",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "G6",
  "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A": "1",
  "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "2",
  "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "3",
  "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627": "1B"
};
var gradeEnNames = {
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "Grade 4",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "Grade 5",
  "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A": "Grade 6",
  "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A": "Prep 1",
  "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "Prep 2",
  "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A": "Prep 3",
  "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627": "1 Bac"
};
export function GradesSection() {
  var { siteConfig } = useAppStore();
  var cfg = siteConfig;
  var grades = gradesFromConfig(siteConfig);
  var handleGradeClick = function(gradeName) {
    toast.info("\u0633\u062C\u0651\u0644 \u0623\u0648\u0644\u0627\u064B \u062B\u0645 \u0627\u062F\u062E\u0644 \u062D\u0633\u0627\u0628\u0643 \u0644\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0645\u0648\u0627\u062F " + gradeName);
    useAppStore.getState().setShowStudentRegister(true);
  };
  return <section className="py-12 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-12">
          <h2 className="text-2xl font-bold sm:text-3xl">{cfg.grades_title || "\u0627\u0644\u0633\u0646\u0648\u0627\u062A \u0627\u0644\u062F\u0631\u0627\u0633\u064A\u0629"}</h2>
          <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
            {cfg.grades_subtitle || "\u0627\u062E\u062A\u0631 \u0635\u0641\u0643 \u0627\u0644\u062F\u0631\u0627\u0633\u064A \u0644\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A \u0627\u0644\u0645\u062E\u0635\u0635 \u0644\u0643"}
          </p>
        </div>
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {grades.map(function(grade) {
    return <Card
      key={grade.ar}
      className="group cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 border-border/50"
      onClick={function() {
        handleGradeClick(grade.ar);
      }}
    >
                <CardContent className="p-4 sm:p-6 text-center space-y-3">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 group-hover:bg-primary/20 transition-colors">
                    <span className="text-lg font-bold text-primary">
                      {grade.emoji || gradeIcons[grade.ar] || grade.short || grade.ar[0]}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="font-semibold text-sm leading-tight">
                      {grade.ar}
                    </h3>
                    <p className="text-[11px] text-muted-foreground font-medium tracking-wide" dir="ltr">
                      {gradeEnNames[grade.ar] || grade.en}
                    </p>
                  </div>
                </CardContent>
              </Card>;
  })}
        </div>
      </div>
    </section>;
}
