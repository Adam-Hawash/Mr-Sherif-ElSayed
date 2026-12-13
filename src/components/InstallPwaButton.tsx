"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Smartphone, X, Download } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
var _moduleDeferred = null;
var _promptWaiters = [];
if (typeof window !== "undefined") {
  try {
    window.addEventListener("beforeinstallprompt", function(e) {
      e.preventDefault();
      _moduleDeferred = e;
      var waiters = _promptWaiters.splice(0);
      for (var i = 0; i < waiters.length; i++) waiters[i](_moduleDeferred);
    });
  } catch (e) {
  }
}
function waitForInstallPrompt(ms) {
  return new Promise(function(resolve) {
    if (_moduleDeferred) {
      resolve(_moduleDeferred);
      return;
    }
    var done = false;
    var to = setTimeout(function() {
      if (!done) {
        done = true;
        var ws = _promptWaiters.filter(function(w) {
          return w !== onEvt;
        });
        _promptWaiters = ws;
        resolve(null);
      }
    }, ms);
    var onEvt = function(e) {
      if (!done) {
        done = true;
        clearTimeout(to);
        resolve(e);
      }
    };
    _promptWaiters.push(onEvt);
  });
}
function usePwaInstall() {
  var T = useT();
  const [deferred, setDeferred] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [showHint, setShowHint] = useState(false);
  useEffect(function() {
    var alone = false;
    try {
      alone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    } catch (e) {
    }
    setStandalone(alone);
    var ua = String(window.navigator.userAgent || "");
    setIsIos(/iphone|ipad|ipod/i.test(ua));
    var handler = function(e) {
      e.preventDefault();
      setDeferred(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return function() {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);
  var alreadyInstalledToast = function() {
    toast.success(T("\u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0645\u062B\u0628\u062A \u0639\u0646\u062F\u0643 \u0628\u0627\u0644\u0641\u0639\u0644 \u2705", "The app is already installed \u2705"), {
      description: T("\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0646 \u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0639\u0644\u0649 \u0634\u0627\u0634\u062A\u0643", "Open the platform from the app icon on your screen")
    });
  };
  var install = async function() {
    var ev = deferred;
    if (!ev) {
      try {
        ev = await waitForInstallPrompt(3e3);
      } catch (e) {
        ev = null;
      }
    }
    if (ev) {
      try {
        toast.info(T("\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u2014 \u0628\u0646\u0641\u062A\u062D\u0644\u0643 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u062A\u062B\u0628\u064A\u062A\u2026", "Installing the app \u2014 opening the install window\u2026"), {
          description: T("\u062F\u0648\u0633 \u062A\u062B\u0628\u064A\u062A / Install \u0648\u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0647\u062A\u0646\u0632\u0644 \u0639\u0644\u0649 \u0634\u0627\u0634\u062A\u0643", "Tap Install and the app icon will be added to your screen")
        });
        await ev.prompt();
        var choice = await ev.userChoice;
        if (choice.outcome === "accepted") {
          toast.success(T("\u062A\u0645 \u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0628\u0646\u062C\u0627\u062D \u{1F389}", "App installed successfully \u{1F389}"), {
            description: T("\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0646 \u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u2014 \u0634\u0627\u0634\u0629 \u0643\u0627\u0645\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0645\u062A\u0635\u0641\u062D", "Open the platform from the app icon \u2014 full screen, no browser")
          });
        }
      } catch (e) {
      }
      return;
    }
    try {
      var nav = window.navigator;
      if (typeof nav.getInstalledRelatedApps === "function") {
        var related = await nav.getInstalledRelatedApps();
        if (related && related.length > 0) {
          alreadyInstalledToast();
          return;
        }
      }
    } catch (e) {
    }
    if (standalone) {
      alreadyInstalledToast();
      return;
    }
    setShowHint(true);
  };
  return { isIos, standalone, showHint, setShowHint, install };
}
function InstallHintModal({ isIos, onClose }) {
  var T = useT();
  return <div className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card w-full max-w-sm rounded-2xl border shadow-2xl p-5 space-y-3" onClick={function(e) {
    e.stopPropagation();
  }}>
        <div className="flex items-center justify-between">
          <p className="font-bold text-sm">{T("\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642", "Install the App")}</p>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label={T("\u0625\u063A\u0644\u0627\u0642", "Close")}><X className="h-4 w-4" /></button>
        </div>
        {isIos ? <ol className="text-sm space-y-2 text-muted-foreground list-decimal pr-5">
            <li>{T("\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A Safari (\u0644\u0648 \u0641\u0627\u062A\u062D\u0647\u0627 \u0645\u0646 \u0643\u0631\u0648\u0645 \u0627\u0641\u062A\u062D\u0647\u0627 \u0641\u064A Safari)", "Open the platform in Safari (if you are using Chrome, switch to Safari)")}</li>
            <li>{T("\u062F\u0648\u0633 \u0639\u0644\u0649 \u0632\u0631\u0627\u0631 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629", "Tap the Share button")} <span className="font-bold text-foreground">⬆️</span> {T("\u062A\u062D\u062A \u0641\u064A \u0627\u0644\u0646\u0635", "at the bottom middle")}</li>
            <li>{T("\u0627\u0646\u0632\u0644 \u062A\u062D\u062A \u0648\u062F\u0648\u0633", "Scroll down and tap")} <span className="font-bold text-foreground">{T("\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629", "Add to Home Screen")}</span></li>
            <li>{T("\u062F\u0648\u0633", "Tap")} <span className="font-bold text-foreground">{T("\u0625\u0636\u0627\u0641\u0629", "Add")}</span> — {T("\u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0647\u064A\u0638\u0647\u0631 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", "and the app will appear on your home screen")}</li>
          </ol> : <ol className="text-sm space-y-2 text-muted-foreground list-decimal pr-5">
            <li>{T("\u062F\u0648\u0633 \u0639\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u062A\u0635\u0641\u062D", "Open the browser menu")} <span className="font-bold text-foreground">⋮</span> {T("\u0641\u0648\u0642 \u062C\u0646\u0628 \u0627\u0644\u0639\u0646\u0648\u0627\u0646", "next to the address bar")}</li>
            <li>{T("\u0627\u062E\u062A\u0627\u0631", "Choose")} <span className="font-bold text-foreground">{T("\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642", "Install app")}</span> {T("\u0623\u0648", "or")} <span className="font-bold text-foreground">{T("\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629", "Add to Home Screen")}</span></li>
            <li>{T("\u062F\u0648\u0633", "Tap")} <span className="font-bold text-foreground">{T("\u062A\u062B\u0628\u064A\u062A", "Install")}</span> — {T("\u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0647\u064A\u0638\u0647\u0631 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", "and the app will appear on your home screen")}</li>
          </ol>}
        <p className="text-[11px] text-muted-foreground">{T("\u0628\u0639\u062F \u0627\u0644\u062A\u062B\u0628\u064A\u062A \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0646 \u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0645\u0628\u0627\u0634\u0631\u0629 \u2014 \u0634\u0627\u0634\u0629 \u0643\u0627\u0645\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0645\u062A\u0635\u0641\u062D", "After installing, open the platform directly from the app icon \u2014 full screen, no browser")}</p>
      </div>
    </div>;
}
export function InstallPwaButton({ variant = "default", size, className = "", label }) {
  var pwa = usePwaInstall();
  var T = useT();
  var finalLabel = label !== void 0 && label !== null && label !== "" ? label : T("\u0627\u0644\u062A\u0637\u0628\u064A\u0642", "App");
  return <>
      <Button variant={variant} size={size} className={className} onClick={pwa.install} aria-label={T("\u062B\u0628\u0651\u062A \u0627\u0644\u0645\u0646\u0635\u0629 \u0643\u062A\u0637\u0628\u064A\u0642 \u0639\u0644\u0649 \u062C\u0647\u0627\u0632\u0643", "Install the platform as an app on your device")}>
        <Smartphone className="h-4 w-4 ml-1.5" />
        <span>{finalLabel}</span>
      </Button>
      {pwa.showHint && <InstallHintModal isIos={pwa.isIos} onClose={function() {
    pwa.setShowHint(false);
  }} />}
    </>;
}
export function FloatingInstallButton() {
  var pwa = usePwaInstall();
  var T = useT();
  var pathname = usePathname();
  if (pathname && pathname.indexOf("/schedule") === 0) return null;
  return <>
      <button
    onClick={pwa.install}
    aria-label={T("\u062B\u0628\u0651\u062A \u0627\u0644\u0645\u0646\u0635\u0629 \u0643\u062A\u0637\u0628\u064A\u0642 \u0639\u0644\u0649 \u062C\u0647\u0627\u0632\u0643", "Install the platform as an app on your device")}
    className="fixed z-[90] left-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] flex items-center gap-2 rounded-full bg-primary text-primary-foreground shadow-xl border border-primary/30 pl-4 pr-3.5 min-h-[44px] font-bold text-sm hover:shadow-2xl hover:scale-[1.04] active:scale-95 transition-all"
  >
        <Download className="h-4 w-4 animate-pulse" />
        {T("\u062B\u0628\u0651\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642", "Install App")}
      </button>
      {pwa.showHint && <InstallHintModal isIos={pwa.isIos} onClose={function() {
    pwa.setShowHint(false);
  }} />}
    </>;
}
