"use client";
import { DirectionProvider } from "@radix-ui/react-direction";
import { useLangStore } from "@/lib/i18n";
export function RadixDirection({ children }) {
  var lang = useLangStore(function(s) {
    return s.lang;
  });
  return <DirectionProvider dir={lang === "en" ? "ltr" : "rtl"}>
      {children}
    </DirectionProvider>;
}
