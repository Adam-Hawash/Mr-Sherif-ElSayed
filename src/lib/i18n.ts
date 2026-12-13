"use client";
import { useEffect } from "react";
import { create } from "zustand";
var LANG_KEY = "sh_lang";
function applyToDocument(l) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = l;
  document.documentElement.dir = l === "en" ? "ltr" : "rtl";
}
export function readStoredLang() {
  if (typeof window === "undefined") return "en";
  try {
    var v = window.localStorage.getItem(LANG_KEY);
    if (v === "en" || v === "ar") return v;
  } catch (e) {
  }
  return "en";
}
export var useLangStore = create(function() {
  return {
    lang: "en",
    setLang: function(l) {
      try {
        window.localStorage.setItem(LANG_KEY, l);
      } catch (e) {
      }
      applyToDocument(l);
      useLangStore.setState({ lang: l });
    }
  };
});
export function useT() {
  var lang = useLangStore(function(s) {
    return s.lang;
  });
  return function(ar, en) {
    return lang === "en" ? en : ar;
  };
}
export function t(ar, en) {
  return useLangStore.getState().lang === "en" ? en : ar;
}
export function currentLang() {
  return useLangStore.getState().lang;
}
export function LangBoot() {
  useEffect(function() {
    var l = readStoredLang();
    applyToDocument(l);
    useLangStore.setState({ lang: l });
  }, []);
  return null;
}
