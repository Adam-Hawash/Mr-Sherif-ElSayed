import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { RadixDirection } from "@/components/RadixDirection";
import { AIAssistant } from "@/components/student/AIAssistant";
import { RecordingGuard } from "@/components/RecordingGuard";
import { DevToolsGuard } from "@/components/DevToolsGuard";
import { FloatingInstallButton } from "@/components/InstallPwaButton";
import { DeviceMessages } from "@/components/DeviceMessages";
import { LangBoot } from "@/lib/i18n";

/* (2026-ر28) الصفحات كلها ديناميكية — الكونفج اللي بيتحقن في window.__INITIAL_CONFIG__
   بيتقرا من الداتابيز لحظة الطلب — نفس حل منصة مستر محمد صبري بالحرف (Z-30-f).
   علة ر27 المُتحققة لايف: صفحة الهبوط كانت استاتيكية (prerendered وقت البناء) فقيم
   الكونفج وقت البناء بتتحبس في HTML — حتى بعد ما ترحيل ر27 نضّف الداتابيز وسببت
   /api/config ترجع القيم النضيفة، الـ SSR شِل فضل يحقن القيم القديمة لحد بناء جديد.
   من أول ر28: أي تعديل من الأدمن على الكونفج بيظهر على الرئيسية فورًا من غير بناء. */
export const dynamic = 'force-dynamic';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export var metadata: Metadata = {
  title: "Math Station by Mr. Sherif El Sayed",
  applicationName: "Math with Mr. Sherif",
  description:
    "منصة مستر شريف السيد التعليمية — شرح رياضيات بيسهّلك الماث، واجبات أسبوعية، امتحانات دورية، ومتابعة مستمرة.",
  /* (2026-و106) PWA — المنصة تتنصّب كتطبيق من كروم على الموبايل */
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Math with Mr. Sherif",
  },
  icons: {
    icon: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  var initialConfig: Record<string, string> = {};
  try {
    // Use dynamic import with timeout to avoid blocking the page if DB is slow
    var dbPromise = import("@/lib/db").then(function(dbModule) {
      return dbModule.db.siteConfig.findMany();
    });
    var configs = await Promise.race([
      dbPromise,
      new Promise(function(resolve) { setTimeout(function() { resolve([]) }, 3000) })
    ]);
    for (var i = 0; i < (configs as any[]).length; i++) {
      initialConfig[(configs as any[])[i].key] = (configs as any[])[i].value;
    }
  } catch (e) {
    /* DB not available yet — client will fetch via /api/config */
  }

  // Favicon: صورة المستر (الافتراضي) أو صورة مخصصة من لوحة التحكم
  var faviconUrl = initialConfig.favicon_url || "/favicon.png";

  // (و98) صورة المستر في الهيرو — preload من الـ head نفسه عشان التحميل
  // يبدأ مع أول سطر HTML (المستر: الصور بتظهر متأخرة ~5 ثواني — لازم
  // تتحمل في الحتة الأولى مع شاشة التحميل مش بعد الهيدريشن)
  var heroPhotoUrl = String(initialConfig.instructor_photo || "");

  return (
    <html lang="en" dir="ltr" translate="no" suppressHydrationWarning>
      <head>
      <meta name="google" content="notranslate" />
        {/* سكريبت مبكر — الثيم (ليلي/نهاري) واللغة بيتريّكوا قبل أول رسم
            عشان مفيش وميض غلط: الثيم من مفتاح next-themes «theme» والافتراضي ليلي،
            واللغة من sh_lang — الافتراضي إنجليزي LTR، ولو مختار عربي الاتجاه بيتقلب RTL */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');var c=(t==='light'?'light':'dark');var el=document.documentElement;el.classList.remove('dark','light');el.classList.add(c);el.style.colorScheme=c;if(localStorage.getItem('sh_lang')==='ar'){el.lang='ar';el.dir='rtl'}else{el.lang='en';el.dir='ltr'}}catch(e){}",
          }}
        />
        {/* Cairo via Google Fonts CDN (avoids Turbopack build error) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />

        {/* Favicon — صورة المستر كافتراضي، وapple-touch-icon للموبايل */}
        <link rel="icon" href={faviconUrl} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="shortcut icon" href="/favicon.ico" sizes="16x16 32x32" />

        {/* (2026-و106) PWA — manifest + ثيم الموبايل + أيقونة الشاشة الرئيسية */}
        <meta name="theme-color" content="#2D2D2D" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/* (2026-و108) سبلاش فتح التطبيق — صورة المستر باسم المنصة على خلفية داكنة */}
        <link rel="apple-touch-startup-image" media="(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)" href="/splash-1290x2796.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)" href="/splash-1284x2778.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)" href="/splash-1179x2556.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)" href="/splash-1170x2532.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)" href="/splash-1125x2436.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)" href="/splash-828x1792.png" />
        <link rel="apple-touch-startup-image" media="(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)" href="/splash-750x1334.png" />

        {/* (و98) تحميل صورة المستر يبدأ فورًا مع الـ HTML (لو موجودة) */}
        {heroPhotoUrl ? <link rel="preload" as="image" href={heroPhotoUrl} fetchPriority="high" /> : null}

        {/* Inject config server-side for instant client access */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.__INITIAL_CONFIG__=" +
              JSON.stringify(initialConfig),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
        style={{ fontFamily: "Cairo, sans-serif" }}
      >
        <ThemeProvider><RadixDirection>{children}</RadixDirection></ThemeProvider>
        {/* قراءة اللغة المحفوظة وتطبيقها على <html> — الافتراضي إنجليزي LTR */}
        <LangBoot />
        {/* (و47) المساعد الذكي رجع زي ما كان — المستر طلبه بنفس المميزات (شيرين بس هي اللي اتشالت) */}
        <AIAssistant />
        {/* (2026-و109) طلب المستر: الزرار الثابت — زر عايم مثبت على الشاشة في كل الصفحات
            (الرئيسية + الطالب + الأدمن) بيختفي بس بعد التثبيت الفعلي */}
        <FloatingInstallButton />
        {/* (2026-و111) رسايل حل الشكاوى للجهاز — أول ما الطالب يفتح المنصة
            من الجهاز اللي بعت منه الشكوى تظهرله رسالة الأدمن بالحل */}
        <DeviceMessages />
        {/* حماية عامة من التسجيل/التصوير + أدوات المطوّر في كل الصفحات */}
        <RecordingGuard />
        {/* (وN20) الحارس الموحد — تنبيه الفيديو بمهلة الأدمن + سودة فورية عند فتح أدوات المطوّر + رفض نهائي يرجّعه الأدمن فقط (طلب المستر الحرفي) */}
        <DevToolsGuard />
        <Toaster />
        {/* Toaster بتاع sonner — كل رسائل التنبيه في المنصة بتستخدمه */}
        <SonnerToaster position="top-center" richColors closeButton expand={false} />
        {/* (2026-و106) تسجيل Service Worker — PWA + إشعارات أولياء الأمور (و89) */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}}catch(e){}",
          }}
        />
      </body>
    </html>
  );
}
