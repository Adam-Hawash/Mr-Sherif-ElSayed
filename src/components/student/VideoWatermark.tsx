"use client";
import { useEffect, useRef, useState } from "react";
const WM_BLINK_CSS = "@keyframes wmBlink30 {0% { opacity: 0 } 1.5% { opacity: 0.55 } 31.5% { opacity: 0.55 } 33.5% { opacity: 0 } 98.5% { opacity: 0 } 100% { opacity: 0.55 } }";
function WmCard({ nm, num }) {
  var parts = nm.split(/\s+/).filter(Boolean);
  var shortName = parts.slice(0, 2).join(" ");
  return <div
    style={{
      display: "inline-block",
      background: "rgba(0,0,0,0.55)",
      border: "1px solid rgba(255,255,255,0.28)",
      color: "#fff",
      borderRadius: 10,
      padding: "4px 11px",
      textAlign: "center",
      direction: "rtl",
      opacity: 0.75,
      boxShadow: "0 4px 14px rgba(0,0,0,0.4)"
    }}
  >
      {shortName && <span
    style={{
      display: "block",
      fontSize: "clamp(8px, 1vw, 10.5px)",
      fontWeight: 800,
      unicodeBidi: "plaintext",
      letterSpacing: 0,
      whiteSpace: "nowrap",
      textShadow: "0 1px 2px rgba(0,0,0,0.8)"
    }}
  >
          {shortName}
        </span>}
      {num && <span
    style={{
      display: "block",
      fontSize: "clamp(7px, 0.8vw, 8.5px)",
      fontWeight: 700,
      direction: "ltr",
      unicodeBidi: "plaintext",
      letterSpacing: 0,
      opacity: 0.85,
      marginTop: 1
    }}
  >
          {num}
        </span>}
    </div>;
}
export function VideoWatermark({ name, phone }) {
  const layerRef = useRef(null);
  const [, setTick] = useState(0);
  useEffect(function() {
    const healTimer = setInterval(function() {
      if (layerRef.current && !document.body.contains(layerRef.current)) setTick(function(t) {
        return t + 1;
      });
    }, 6e3);
    return function() {
      clearInterval(healTimer);
    };
  }, []);
  var num = (phone || "").trim();
  var nm = (name || "").trim();
  if (!num && !nm) return null;
  var parts = nm.split(/\s+/).filter(Boolean);
  var shortName = parts.slice(0, 2).join(" ") || num;
  return <div
    ref={layerRef}
    data-wm="1"
    className="absolute inset-0 z-[60] pointer-events-none select-none overflow-hidden"
    aria-hidden="true"
  >
      <style dangerouslySetInnerHTML={{ __html: WM_BLINK_CSS }} />

      {
    /* ===== الووترمارك الكبيرة في نص الفيديو =====
       (MG-5) الاسم الثنائي كبير وتحتيه الرقم مباشرة — باينة ومقروءة */
  }
      <div
    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
    style={{ opacity: 0.55 }}
  >
        <div
    className="text-center font-black"
    style={{
      direction: "rtl",
      maxWidth: "94%",
      fontSize: "clamp(20px, 5.6vw, 72px)",
      letterSpacing: 0
    }}
  >
          {
    /* السطر الأول: الاسم الثنائي */
  }
          <div
    className="leading-tight"
    style={{
      whiteSpace: "nowrap",
      color: "rgba(0,0,0,0.16)",
      WebkitTextStroke: "1.3px rgba(0,0,0,0.5)",
      paintOrder: "stroke",
      unicodeBidi: "plaintext",
      textShadow: "0 0 16px rgba(255,255,255,0.2)"
    }}
  >
            {shortName}
          </div>
          {
    /* السطر التاني: رقم الطالب تحته مباشرة — واضح ومقروء */
  }
          {num && shortName !== num && <div
    style={{
      fontSize: "0.5em",
      direction: "ltr",
      unicodeBidi: "plaintext",
      marginTop: "0.12em",
      lineHeight: 1.15,
      whiteSpace: "nowrap",
      color: "rgba(0,0,0,0.16)",
      WebkitTextStroke: "1px rgba(0,0,0,0.48)",
      paintOrder: "stroke",
      textShadow: "0 0 12px rgba(255,255,255,0.2)"
    }}
  >
              {num}
            </div>}
        </div>
      </div>

      {
    /* ===== 4 ووترمارك ثابتة (طلب المستر الحرفي) ===== */
  }

      {
    /* 1) فوق في النص */
  }
      <div className="absolute z-[61]" style={{ top: "2.8%", left: "50%", transform: "translateX(-50%)" }}>
        <WmCard nm={nm} num={num} />
      </div>

      {
    /* 2) نص الفيديو على اليمين */
  }
      <div className="absolute z-[61]" style={{ top: "50%", right: "2.2%", transform: "translateY(-50%)" }}>
        <WmCard nm={nm} num={num} />
      </div>

      {
    /* 3) نص الفيديو على الشمال */
  }
      <div className="absolute z-[61]" style={{ top: "50%", left: "2.2%", transform: "translateY(-50%)" }}>
        <WmCard nm={nm} num={num} />
      </div>

      {
    /* 4) تحت خالص في النص — واقفة **بالظبط** على حد الشريط العلوي
       (الشريط بقى 60px في 2026-و23 — «واصل لأول الـ watermark ما يعديهاش») */
  }
      <div className="absolute z-[61]" style={{ bottom: 60, left: "50%", transform: "translateX(-50%)" }}>
        <WmCard nm={nm} num={num} />
      </div>
    </div>;
}
