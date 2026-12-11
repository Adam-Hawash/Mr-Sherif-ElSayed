'use client'

import { useAppStore } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import {
  Video, ClipboardList, FileText, Megaphone, MessageSquare, Send,
  LogOut, Loader2, FileDown, Bell, PlayCircle, CheckCircle2,
  BookOpen, Target, TrendingUp, GraduationCap, ChevronLeft, ExternalLink,
  User, Phone, Award, Lock, X, ListTodo, Search,
  HelpCircle, ArrowLeft, Rocket, Flag, XCircle, Timer,
  Brain, MonitorPlay, Swords, Flame, BrainCircuit,
} from 'lucide-react'
import { useState, useEffect, useRef, useMemo } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import type { Video as VideoType, Homework, Exam, Announcement, Discussion, ExamResult } from '@/stores/app-store'
import { MathKeyboard } from '@/components/student/MathKeyboard'
import { chunkedUpload } from '@/lib/chunked-upload'
import { PlatformLoader } from '@/components/PlatformLoader'
import { SecurePlayerModal } from '@/components/student/SecurePlayerModal'
import { ExamResultViewer } from '@/components/student/ExamResultViewer'
import { StudentComplaints } from '@/components/student/StudentComplaints'
import { InstallPwaButton } from '@/components/InstallPwaButton'
/* (2026-وN8) كارت تفعيل إشعارات الموبايل للطالب — 200 جنيه كاش لأعلى نقاط */
import { StudentPushPrompt } from '@/components/student/StudentPushPrompt'
/* (2026-و66) نظام منع الغش والتشتت الذكي — مراقبة مغادرة الامتحان */
import { useAntiCheat, AntiCheatModal, AntiCheatBadge } from '@/components/student/useAntiCheat'
/* (2026-و66) الميزات الجديدة — ساحة التحدي + الخرائط الذهنية — منقولة من Maths-Genius (و106) */
import { BattleArena } from '@/components/student/BattleArena'
/* (2026-ز38) مركز الألعاب — الجيميفيكيشن الكامل (تحدي يومي + ستريك + صناديق + مراهنات + شارات + ترتيب XP) */
/* (2026-ز13) اتدرب أكتر — مولد التدريب الذكي (إنجليزي بطلب المستر) */
import { PracticeGenerator } from '@/components/student/PracticeGenerator'
import { MindMapView } from '@/components/student/MindMapView'
import type { MindMapData } from '@/lib/question-gen'
import { FractionText } from '@/components/FractionText'
import BidiText from '@/components/BidiText'
/* (2026-و44) جرس الإشعارات + بادج المجتمع — أي حاجة جديدة توصل للطالب */
import { NotificationsBell } from '@/components/student/NotificationsBell'
/* (2026-س1) دعم جوجل درايف — عرض ملفات درايف مدموجة جوه المنصة */
import { DriveViewerDialog } from '@/components/student/DriveViewerDialog'
import { isDriveUrl } from '@/lib/drive'
import { normalizeCorrectKey } from '@/lib/correct-key'
/* (و45) تصنيف موحّد: سؤال له اختيارات صور/رسومات = اختياري مش مقالي */
import { isWritingQuestion } from '@/lib/question-figures'
/* (2026-وN9) قسم «اسأل الـ AI» — الطالب يرفع السؤال والـ AI يحله ويشرحه */
import { AskAISolver } from '@/components/student/AskAISolver'
/* ============================================================
 * (و46) قايمة اختيارات موحّدة للعرض — طلب المستر:
 *   «عايز الرسمة تكون شكلها صغير عشان الطالب يقدر يختار — هي مش موجودة أصلًا»
 * 1) لو options فاضية (سؤال رسومات اتحول مقالي في بيانات قديمة) بنبني
 *    القايمة من optionFigures نفسها — الطالب يلاقي الاختيارات قدامه.
 * 2) لو الاختيار نصه فاضي/N/A ومعاه صورة → النص بيتخفى والرسمة الصغيرة هي الاختيار.
 * ============================================================ */
function mcqChoiceList(q: any): { text: string; figUrl: string }[] {
  var opts = q && Array.isArray(q.options) ? q.options : []
  var figs = q && Array.isArray(q.optionFigures) ? q.optionFigures : []
  var n = Math.max(opts.length, figs.length)
  var out: { text: string; figUrl: string }[] = []
  for (var i = 0; i < n; i++) {
    var t = String(opts[i] == null ? '' : opts[i])
    var f = figs[i] && figs[i].url ? String(figs[i].url) : ''
    var isPlaceholder = t.trim() === '' || t === 'N/A' || t === 'لا يوجد'
    out.push({ text: f && isPlaceholder ? '' : t, figUrl: f })
  }
  return out
}
import { BooksTab } from '@/components/student/BooksTab'
/* التحدي اليومي — شريط النقاط (النافبار) + غرفة المكافآت (التاب) — نظام الجيفاي */
import { GamifyNavbar } from '@/components/student/gamify/GamifyNavbar'
import { GamifyHub } from '@/components/student/gamify/GamifyHub'
/* (2026-ج2) سؤال اليوم بيجي زي إشعار أول ما الطالب يدخل صفحته — وتقدمه بيتحفظ */
import { DailyQuestionPopup } from '@/components/student/gamify/DailyQuestionPopup'
/* (وN11) معلومة/حكمة اليوم انتقلت لمستوى الصفحة (page.tsx) — مش محتاجينها هنا */
/* (2026-ت5) أزرار تصوير صفحات الواجب/الامتحان — صفحة كاملة بأسئلتها وأجوبتها */
import { PagePhotoCapture } from '@/components/student/PagePhotoCapture'


/* نظام الترجمة (عربي/إنجليزي) — التابات والواجهة */
import { useT } from '@/lib/i18n'
/* (2026-و40-w) ورقة العمل: جداول قابلة للكتابة + رسومات مقصوصة + تجميع صفحات المصدر */
import {
  WorksheetQuestionBadge, WorksheetPageChip, WorksheetTableEditable, WorksheetTableReadonly,
  WorksheetFigure, isWorksheetQuestionSet, groupWorksheetPages, emptyTableValues,
  tableValuesAreEmpty, buildAnswerWithTable, parseTableValuesFromText,
  type WorksheetPageGroup,
} from '@/components/worksheet/WorksheetParts'

/* ============================================================
 * (2026-ت5) أزرار تصوير صفحات الواجب/الامتحان — طلب المستر حرفيًا:
 *  «لو الواجب مثلا ثلاث صفح تجيب له ثلاث زراير — تصوير الصفحة الأولى
 *   من السؤال كذا للسؤال كذا — والطالب هو اللي يصور»
 * ============================================================ */
var PAGE_ORDINALS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة', 'الحادية عشرة', 'الثانية عشرة']
function pageOrdinal(i: number): string { return PAGE_ORDINALS[i] || ('رقم ' + (i + 1)) }
/** نص زرار صفحة: «تصوير الصفحة الأولى (من السؤال 1 للسؤال 5)» */
function pageButtonLabel(g: WorksheetPageGroup, gi: number): string {
  const from = g.items.length ? g.items[0].idx + 1 : 1
  const to = g.items.length ? g.items[g.items.length - 1].idx + 1 : 1
  return 'تصوير الصفحة ' + pageOrdinal(gi) + ' (من السؤال ' + from + ' للسؤال ' + to + ')'
}
/** هل فيه أكتر من صفحة فعلًا؟ — زرار الصفحات بيظهر بس لما الأسئلة موزعة على صفحات */
function hasMultiPages(groups: WorksheetPageGroup[]): boolean { return groups.length > 1 }

export function StudentPortal() {
  return <StudentPortalInner />
}

function StudentPortalInner() {
  const { currentStudent, logout } = useAppStore()
  const T = useT()
  const [dashboardData, setDashboardData] = useState<{
    videos: VideoType[]
    homework: Homework[]
    exams: Exam[]
    announcements: Announcement[]
    examResults: ExamResult[]
    watchedIds: Set<string>
    approvedVideoIds: Set<string>
    videoProgress: Record<string, number>
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [showFullPortal, setShowFullPortal] = useState(false)
  const [showGuide, setShowGuide] = useState(false)
  const [activeTab, setActiveTab] = useState('videos')
  /* (2026-و38) الرجوع التلقائي لشاشة الحل بعد أي reload — تكملة علاج
     «الورقة بتترفع والتات بيتقفل»: الجلسة بترجع (و37) + الإجابات محفوظة
     في مسودة (و37) + دلوقتي التاب نفسه بيرجع لشاشة الحل اللي الطالب كان فيها
     (المسMarker في sessionStorage — بيفضل مع التات لو حتى اتخفي ورجع) */
  useEffect(function() {
    try {
      var rawM = sessionStorage.getItem('mg_active_solve')
      if (!rawM) return
      var mM = JSON.parse(rawM)
      if (mM && mM.kind === 'hw' && mM.id) { setActiveTab('homework'); setShowFullPortal(true) }
      else if (mM && mM.kind === 'exam' && mM.id) { setActiveTab('exams'); setShowFullPortal(true) }
    } catch (eM) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [completedExamIds, setCompletedExamIds] = useState<Set<string>>(new Set())
  const [completedHwIds, setCompletedHwIds] = useState<Set<string>>(new Set())
  /* (2026-و40) نتايج الامتحانات وصلت **مؤكدة**؟ — القفل التسلسلي للامتحانات
     ممنوع يشتغل قبل تأكيد التحميل (نفس ضمانة الواجبات في HomeworkTab) */
  const [examResultsLoaded, setExamResultsLoaded] = useState(false)

  const grade = currentStudent?.grade || ''
  const studentId = currentStudent?.id || ''

  /* ===== (2026-و44) بادج «المجتمع» — طلب المستر: «لو جه أكتر كل رسالة
     يجيله إشعار فوق على القسم» — بنقارن آخر رسالة (id) بآخر واحد شافه
     (localStorage) — وبنفتح التاب بيسجل إنه شاف. بيدور كل 60 ثانية. */
  const [communityNewCount, setCommunityNewCount] = useState(0)
  const communitySeenKey = 'mg_lastSeenCommunity_' + (grade || 'all')
  useEffect(function () {
    if (!grade || !studentId) return
    var alive = true
    var check = async function () {
      try {
        var r = await fetch('/api/discussions?grade=' + encodeURIComponent(grade) + '&pageSize=1', { cache: 'no-store' })
        var j = await r.json()
        var latest = j && j.discussions && j.discussions[0] ? String(j.discussions[0].id) : ''
        if (!alive) return
        if (latest) {
          var seen = ''
          try { seen = localStorage.getItem(communitySeenKey) || '' } catch (e) {}
          if (seen && latest !== seen) {
            /* جاب رسايل جديدة بعد آخر زيارة */
            setCommunityNewCount(1)
          } else if (!seen) {
            /* أول مرة — مننبّهش بالغباء، بنسجل بس */
            try { localStorage.setItem(communitySeenKey, latest) } catch (e) {}
          }
        }
      } catch (e) {}
    }
    check()
    /* (توفير الباك إند — ص8) شارات الجديد مش بتتحدث وانتا في تاب مخفي —
       أول ما ترجع للتاب بنتحدّث فورًا */
    var t = setInterval(function () { if (!document.hidden) check() }, 60000)
    function onVis() { if (!document.hidden) check() }
    document.addEventListener('visibilitychange', onVis)
    return function () { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [grade, studentId, communitySeenKey])
  /* فتح تاب المجتمع = اتشاف */
  useEffect(function () {
    if (activeTab !== 'discussions' || !grade) return
    setCommunityNewCount(0)
    var markSeen = async function () {
      try {
        var r = await fetch('/api/discussions?grade=' + encodeURIComponent(grade) + '&pageSize=1', { cache: 'no-store' })
        var j = await r.json()
        var latest = j && j.discussions && j.discussions[0] ? String(j.discussions[0].id) : ''
        if (latest) { try { localStorage.setItem(communitySeenKey, latest) } catch (e) {} }
      } catch (e) {}
    }
    markSeen()
  }, [activeTab, grade, communitySeenKey])

  useEffect(() => {
    if (!grade || !studentId) return
    let cancelled = false
    /* (2026-و40) كل تحميل جديد = الحالة "مش عارفين" تاني لحد ما الرد يتأكد */
    setExamResultsLoaded(false)
    ;(async () => {
      try {
        const [videosRes, hwRes, examsRes, annRes, resultsRes, actRes, payRes, accessRes, progressRes, hwResultsRes] = await Promise.all([
          fetch(`/api/videos?grade=${encodeURIComponent(grade)}&pageSize=100`).then(r => r.json()),
          fetch(`/api/homework?grade=${encodeURIComponent(grade)}&pageSize=50&studentId=${encodeURIComponent(studentId)}`).then(r => r.json()),
          fetch(`/api/exams?grade=${encodeURIComponent(grade)}&pageSize=50&studentId=${encodeURIComponent(studentId)}`).then(r => r.json()),
          fetch(`/api/announcements?grade=${encodeURIComponent(grade)}&pageSize=10`).then(r => r.json()),
          fetch(`/api/exam-results?studentId=${studentId}`).then(function(r) { return r.ok ? r.json() : { results: [], _fetchFailed: true } }).catch(function() { return { results: [], _fetchFailed: true } }),
          fetch(`/api/activities?studentId=${studentId}&action=watched_video&pageSize=200`).then(r => r.json()),
          fetch(`/api/payments?studentId=${studentId}&status=approved&pageSize=200`).then(r => r.json()),
          fetch(`/api/video-access?studentId=${studentId}`).then(r => r.json()).catch(() => ({ accesses: [] })),
          fetch(`/api/video-progress?studentId=${studentId}`).then(r => r.json()).catch(() => ({ progress: [] })),
          fetch(`/api/homework-results?studentId=${studentId}`).then(r => r.json()).catch(() => ({ results: [] })),
        ])
        if (cancelled) return
        const videos = videosRes.videos || []
        const watchedIds = new Set<string>((actRes.activities || []).map((a: any) => a.details?.replace('Watched: ', '')))
        const approvedPayments = payRes.payments || []
        const paidVideoIds = approvedPayments.map((p: any) => p.videoId).filter(Boolean)
        const grantedVideoIds = (accessRes.accesses || []).map((a: any) => a.videoId).filter(Boolean)
        const approvedVideoIds = new Set<string>([...paidVideoIds, ...grantedVideoIds])
        // Build progress map: videoId -> percentage (0-100)
        const progressMap: Record<string, number> = {}
        ;(progressRes.progress || []).forEach((p: any) => {
          if (p.videoId && p.totalSeconds > 0) {
            var pct = Math.min(100, Math.round((p.watchedSeconds / p.totalSeconds) * 100))
            progressMap[p.videoId] = pct
            if (pct >= 90) watchedIds.add(p.videoId)
          }
        })
        setDashboardData({
          videos,
          homework: hwRes.homework || [],
          exams: examsRes.exams || [],
          announcements: annRes.announcements || [],
          examResults: resultsRes.results || [],
          watchedIds,
          approvedVideoIds,
          videoProgress: progressMap,
        })
        /* (2026-و40) نتايج الامتحانات اتأكدت سليمة — القفل التسلسلي مسموح يشتغل */
        if (resultsRes && Array.isArray(resultsRes.results) && !(resultsRes as any)._fetchFailed) {
          setExamResultsLoaded(true)
        }
        /* الواجبات اللي الطالب سلّمها بالفعل — عشان "اللي لازم تعمله دلوقتي"
           ميعرضهالوش تاني (طلب المستر): اللي خلص واجب أو امتحان مش هيتكرر */
        var doneHw: string[] = []
        ;(hwResultsRes.results || []).forEach(function (r: any) {
          if (r && r.homeworkId) doneHw.push(r.homeworkId)
        })
        if (doneHw.length > 0) {
          setCompletedHwIds(function (prev) { var n = new Set(prev); doneHw.forEach(function (id) { n.add(id) }); return n })
        }
      } catch { /* silent */ }
      if (!cancelled) setLoading(false)
    })()
    return () => { cancelled = true }
  }, [grade, studentId])

  // Dashboard overview before entering full portal
  if (!showFullPortal) {
    if (loading) {
      /* (2026-و95) لودر رموز الرياضيات الموحد في بوابة الطالب */
      return <PlatformLoader variant="inline" label="جاري تحميل بياناتك..." />
    }

    const initialData = dashboardData
    if (!initialData) return null

    // Calculate summary stats
    var totalVideos = initialData.videos.length
    var watchedCount = 0
    var avgProgress = 0
    var progressCount = 0
    initialData.videos.forEach(function(v) {
      var prog = initialData.videoProgress[v.id]
      if (prog !== undefined) {
        avgProgress += prog
        progressCount++
      }
      if (initialData.watchedIds.has(v.id)) watchedCount++
    })
    if (progressCount > 0) avgProgress = Math.round(avgProgress / progressCount)

    // المطلوب دلوقتي = الواجبات اللي لسه ماسلّمهاش + الامتحانات اللي ماعملهاش
    // (اللي خلصهم مش بيترجعلهم تاني — طلب المستر)
    var pendingHwList = initialData.homework.filter(function (h) { return !completedHwIds.has(h.id) })
    var pendingExamList = initialData.exams.filter(function (e) {
      /* (25-b2) المجدول مستقبليًا مينزلش للطالب من الـ API — لو شوفت scheduledAt
         مستقبلي في بيانات قديمة (كاش) نتجاهله بصمت من أي قايمة للطالب */
      if (isExamScheduledAhead(e)) return false
      /* (2026-و115) الامتحان اللي خلصت مدته مش بيتحسب في «المطلوب دلوقتي» */
      if ((e as any).ended) return false
      return !initialData.examResults.find(function (r) { return r.examId === e.id })
    })
    var pendingHomework = pendingHwList.length
    var pendingExams = pendingExamList.length

    return (
      <div className="flex-1 py-6 px-4 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {/* (2026-ج2) إشعار سؤال اليوم — أول حاجة الطالب يشوفها وهو داخل */}
          <DailyQuestionPopup studentId={studentId} grade={grade} />
          {/* (وN11) معلومة/حكمة اليوم انتقلت لمستوى الصفحة (page.tsx) — تفضل ثابتة جوه البورتال كمان */}

          {/* Welcome Card + Quick Actions on top */}
          <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-primary/20">
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <User className="h-6 w-6 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold truncate">{T('أهلاً يا', 'Welcome') + ' ' + (currentStudent?.name?.split(' ')[0] || '') + ' 👋'}</h1>
                    <p className="text-xs text-muted-foreground">{T('كل حاجتك هنا في مكان واحد', 'Everything you need in one place')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <InstallPwaButton variant="outline" size="sm" className="gap-1.5 h-11 sm:h-8 shrink-0" />
                  <Button variant="outline" size="sm" onClick={() => setShowGuide(true)} className="gap-1.5 h-11 sm:h-8">
                    <HelpCircle className="h-4 w-4" />
                    <span className="hidden sm:inline">{T('دليل التعامل', 'Guide')}</span>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={logout} className="text-destructive hover:text-destructive hover:bg-destructive/10 h-11 sm:h-8 shrink-0">
                    <LogOut className="h-4 w-4 ml-1" />
                    <span className="hidden sm:inline">{T('خروج', 'Logout')}</span>
                  </Button>
                </div>
              </div>
              {/* Big Enter Button */}
              <Button
                onClick={() => setShowFullPortal(true)}
                className="w-full mt-4 min-h-[48px] font-bold text-base gap-2"
              >
                <Rocket className="h-5 w-5" />
                {T('يلا ندخل صفحتنا', "Let's Go")}
              </Button>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Video, label: T('الدروس', 'Lessons'), value: totalVideos, sub: watchedCount + ' ' + T('اتفرجت', 'watched'), color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30' },
              { icon: ClipboardList, label: T('الواجبات', 'Homework'), value: pendingHomework, sub: pendingHomework > 0 ? T('محتاجة تتسلم', 'to submit') : T('كله تمام', 'All done'), color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30' },
              { icon: FileText, label: T('الامتحانات', 'Exams'), value: pendingExams, sub: pendingExams > 0 ? T('لسه متقدمتش', 'not taken yet') : T('خلصت كلها', 'All done'), color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30' },
              { icon: TrendingUp, label: T('المشاهدة', 'Watching'), value: avgProgress + '%', sub: progressCount + ' ' + T('فيديو', 'videos'), color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30' },
            ].map((s, i) => (
              <Card key={i} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-lg ${s.color} flex items-center justify-center shrink-0`}>
                      <s.icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-2xl font-bold leading-tight">{s.value}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{s.label}</p>
                      <p className="text-[10px] text-muted-foreground/70 truncate">{s.sub}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pending Tasks Section */}
          {(pendingHomework > 0 || pendingExams > 0) && (
            <Card className="border-amber-500/30 bg-amber-50/50 dark:bg-amber-900/10">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ListTodo className="h-5 w-5 text-amber-600" />
                  <h2 className="font-bold text-sm">{T('اللي لازم تعمله دلوقتي', 'To Do Now')}</h2>
                  <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 mr-auto">{pendingHomework + pendingExams} {T('حاجة', 'items')}</Badge>
                </div>
                <div className="space-y-2">
                  {pendingHwList.slice(0, 3).map(function(hw) {
                    var hasMCQ = false
                    try { if ((hw as any).questions) { var parsed = JSON.parse((hw as any).questions); hasMCQ = parsed.length > 0 } } catch {}
                    return (
                      <button
                        key={hw.id}
                        onClick={() => setShowFullPortal(true)}
                        className="w-full flex items-center gap-3 p-2 rounded-lg bg-white dark:bg-white/5 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors text-right"
                      >
                        <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                          <ClipboardList className="h-4 w-4 text-blue-500" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{hw.title}</p>
                          <p className="text-[10px] text-muted-foreground">{T('واجب', 'Homework')} {hasMCQ ? '· ' + JSON.parse((hw as any).questions || '[]').length + ' ' + T('أسئلة', 'questions') : ''}</p>
                        </div>
                        <Badge variant="outline" className="text-[9px] border-blue-500/30 text-blue-500">{T('واجب', 'Homework')}</Badge>
                        <ChevronLeft className="h-3 w-3 text-muted-foreground shrink-0" />
                      </button>
                    )
                  })}
                  {pendingExamList.slice(0, 2).map(function(exam) {
                    return (
                      <button
                        key={exam.id}
                        onClick={() => setShowFullPortal(true)}
                        className="w-full flex items-center gap-3 p-2 rounded-lg bg-white dark:bg-white/5 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors text-right"
                      >
                        <div className="h-8 w-8 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0">
                          <FileText className="h-4 w-4 text-orange-500" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{exam.title}</p>
                          <p className="text-[10px] text-muted-foreground">{T('امتحان', 'Exam')}</p>
                        </div>
                        <Badge variant="outline" className="text-[9px] border-orange-500/30 text-orange-500">{T('امتحان', 'Exam')}</Badge>
                        <ChevronLeft className="h-3 w-3 text-muted-foreground shrink-0" />
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Videos Preview with Progress */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <Video className="h-4 w-4 text-purple-600" />
                {T('الدروس', 'Lessons')} ({watchedCount}/{totalVideos} {T('اتفرجت', 'watched')})
              </h2>
              <Button variant="link" size="sm" className="text-xs p-0 h-auto" onClick={() => setShowFullPortal(true)}>
                {T('بص على الكل', 'See All')}
              </Button>
            </div>
            <VideosTab videos={initialData.videos} watchedIds={initialData.watchedIds} approvedVideoIds={initialData.approvedVideoIds} studentId={studentId} grade={grade} videoProgress={initialData.videoProgress} studentStatus={currentStudent?.status} isPaidAccess={currentStudent?.isPaidAccess} studentName={currentStudent?.name || ''} studentPhone={currentStudent?.phone || ''} />
          </div>

          {/* Guide modal */}
          {showGuide && <StudentGuide onClose={() => setShowGuide(false)} onEnterPortal={() => { setShowGuide(false); setShowFullPortal(true) }} />}
        </div>
      </div>
    )
  }

  // Full portal
  if (!dashboardData) return null

  const tabs = [
    { id: 'gamify', label: T('التحدي اليومي', 'Daily Challenge'), icon: Flame },
    { id: 'videos', label: T('الدروس', 'Lessons'), icon: Video },
    { id: 'homework', label: T('الواجبات', 'Homework'), icon: ClipboardList },
    { id: 'exams', label: T('الامتحانات', 'Exams'), icon: FileText },
    /* (2026-وN9) قسم «اسأل الـ AI» — الطالب بيرفع سؤال مش عارف يحله والـ AI يحله ويفهمه ويشرحه له */
    { id: 'ask-ai', label: T('اسأل الـ AI', 'Ask AI'), icon: BrainCircuit },
    /* (2026-و66) ساحة التحدي — جروبات + تحدي المستر + فلاش كاردز (ز13: التسمية إنجليزي بطلب المستر) */
    { id: 'arena', label: 'Arena', icon: Swords },
    /* (2026-ز38) مركز الألعاب — الجيميفيكيشن الكامل بطلب المستر */
    /* (2026-ز13) اتدرب أكتر — Practice */
    { id: 'practice', label: 'Practice', icon: Target },
    /* (2026-و40) الكتب والملازم — مكتبة PDF الطالب يفتحها/يحملها */
    { id: 'books', label: T('الكتب والملازم', 'Books'), icon: BookOpen },
    { id: 'announcements', label: T('التنبيهات', 'Alerts'), icon: Megaphone },
    { id: 'discussions', label: T('المجتمع', 'Community'), icon: MessageSquare },
    { id: 'complaints', label: T('الشكاوي', 'Complaints'), icon: Flag },
  ]

  return (
    <div className="flex-1 flex flex-col">
      {/* (2026-ج2) إشعار سؤال اليوم — بيجي زي الإشعارات، وبيختفي خالص بالـ X — مخفي لو الطالب واقف في تاب التحدي نفسه */}
      <DailyQuestionPopup studentId={studentId} grade={grade} suppressed={activeTab === 'gamify'} />
      {/* (وN11) معلومة/حكمة اليوم انتقلت لمستوى الصفحة (page.tsx) — للكل ومن غير مؤقت */}
      {/* (2026-وN11) كارت تفعيل إشعارات الموبايل — «أنت في التحدي واعلى نقاط تاخد 200 جنيه كاش» */}
      <StudentPushPrompt studentId={studentId} />


      {/* Top Bar */}
      <div className="border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowFullPortal(false)} className="gap-1 h-11 sm:h-8 shrink-0">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline text-xs">{T('رجوع', 'Back')}</span>
          </Button>
          <h1 className="font-bold text-sm sm:text-base truncate">{currentStudent?.name?.split(' ')[0]}</h1>
          <Badge variant="outline" className="text-[10px] hidden sm:inline-flex">{grade}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {/* (2026-و44) جرس الإشعارات — رد الشكوى/الكتب/الامتحانات/الواجبات/الإعلانات */}
          <NotificationsBell studentId={studentId} />
          <Button variant="ghost" size="sm" onClick={logout} className="text-destructive hover:text-destructive hover:bg-destructive/10">
            <LogOut className="h-4 w-4 ml-1" />
            <span className="hidden sm:inline">{T('خروج', 'Logout')}</span>
          </Button>
        </div>
      </div>

      {/* التحدي اليومي — شريط النقاط والسلسلة (ظاهر فوق في كل التابات، تحت الشريط العلوي) */}
      <GamifyNavbar studentId={studentId} grade={grade} onOpenHub={() => setActiveTab('gamify')} />

      {/* Tab Bar — (2026-و109) تحسين الموبايل: قص بتدرج عند الحافة + سحب ناعم snap + من غير سكرول بار */}
      <div className="border-b px-4 flex gap-1 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [m[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%_-_32px),transparent)]">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start ${
              activeTab === tab.id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {/* (2026-و44) بادج رسايل جديدة فوق على القسم — طلب المستر حرفيًا */}
            {tab.id === 'discussions' && communityNewCount > 0 && (
              <span className="ml-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold inline-flex items-center justify-center">{T('جديد', 'New')}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'gamify' && <GamifyHub studentId={studentId} grade={grade} />}
        {activeTab === 'videos' && <VideosTab videos={dashboardData.videos} watchedIds={dashboardData.watchedIds} approvedVideoIds={dashboardData.approvedVideoIds} studentId={studentId} grade={grade} videoProgress={dashboardData.videoProgress} studentStatus={currentStudent?.status} isPaidAccess={currentStudent?.isPaidAccess} studentName={currentStudent?.name || ''} studentPhone={currentStudent?.phone || ''} />}
        {activeTab === 'homework' && <HomeworkTab homework={dashboardData.homework} studentId={studentId} completedHwIds={completedHwIds} onHwSubmitted={(id) => setCompletedHwIds(prev => new Set([...prev, id]))} />}
        {activeTab === 'exams' && <ExamsTab exams={dashboardData.exams} results={dashboardData.examResults} completedExamIds={completedExamIds} onExamSubmitted={(id) => setCompletedExamIds(prev => new Set([...prev, id]))} studentId={studentId} resultsLoaded={examResultsLoaded} onGoHome={() => setActiveTab('videos')} />}
        {/* (2026-وN9) قسم «اسأل الـ AI» — حل وشرح فوري لأي سؤال بالصورة أو النص */}
        {activeTab === 'ask-ai' && <AskAISolver studentId={studentId} grade={grade} />}
        {/* (2026-و66) ساحة التحدي — جروبات + تحدي المستر + فلاش كاردز */}
        {activeTab === 'arena' && <BattleArena studentId={studentId} studentName={currentStudent?.name || ''} grade={grade} />}
        {/* (2026-ز38) مركز الألعاب — الجيميفيكيشن الكامل */}
        {activeTab === 'practice' && <PracticeGenerator grade={grade} />}
        {activeTab === 'books' && <BooksTab grade={grade} />}
        {activeTab === 'announcements' && <AnnouncementsTab announcements={dashboardData.announcements} />}
        {activeTab === 'discussions' && <DiscussionsTab grade={grade} studentId={studentId} studentName={currentStudent?.name || ''} />}
        {activeTab === 'complaints' && <StudentComplaints studentId={studentId} studentName={currentStudent?.name || ''} studentPhone={currentStudent?.phone || ''} grade={grade} />}
      </div>
    </div>
  )
}

// أدوات نوع الفيديو — على مستوى الملف عشان نقدر نستخدمها في الـ memo بشكل آمن
function ytIdOf(url: string) {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/))([\w-]{11})/)
  return match ? match[1] : null
}

// (و35) أي لينك فيديو من أي موقع بيتشغل في المشغل الآمن — الدالة القديمة
// اللي كانت بترفض اللينكات من غير امتداد (.mp4/.m3u8) اتنست لأن المشغل
// بقى بيشغل أي لينك (يوتيوب/Cloudinary/Drive/Dropbox/أي موقع)

/* (2026-د) تنسيق مدة الفيديو للبادج ⏱ — "لما يتجاب يعرفوا الفيديو قد إيه" */
function fmtDur(sec: number): string {
  var s = Math.round(Number(sec) || 0)
  if (s <= 0) return ''
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var ss = s % 60
  if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0')
  return m + ':' + String(ss).padStart(2, '0')
}
/* أيقونة الساعة الصغيرة للبادج */
function DurIcon() {
  return (
    <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" strokeLinecap="round" /></svg>
  )
}
function videoKindOf(v: any): 'youtube' | 'file' | 'link' | 'none' {
  if (v.kind) {
    // (2026-و3) فيديو مضاف من كود HTML embed — بيتشغل في المشغل الآمن
    // بتقدمة زي يوتيوب بالظبط (كنترولز الموقع الأصلي بجودة حقيقية جواه)
    if (v.kind === 'embed') return 'youtube'
    // (و35) أي لينك بيتشغل في المشغل الآمن — مش شرط امتداد مباشر
    return v.kind === 'link' && (v.url || '').trim() ? 'file' : v.kind
  }
  if (ytIdOf(v.url || '')) return 'youtube'
  if (v.filePath && /\.(mp4|webm|mov|avi)$/i.test(v.filePath)) return 'file'
  // (و35) أي لينك فيديو من أي موقع بيتشغل في المشغل العادي — يتعامل كملف
  if (v.url && String(v.url).trim()) return 'file'
  return 'none'
}

function VideosTab({ videos, watchedIds, approvedVideoIds, studentId, grade, videoProgress, studentStatus, isPaidAccess, studentName, studentPhone }: { videos: VideoType[]; watchedIds: Set<string>; approvedVideoIds: Set<string>; studentId: string; grade: string; videoProgress: Record<string, number>; studentStatus?: string; isPaidAccess?: boolean; studentName?: string; studentPhone?: string }) {
  const { setView, setPendingPaymentVideo } = useAppStore()
  const [localWatched, setLocalWatched] = useState(watchedIds)
  // (2026-ف — رجعة نظام الجدولة القديم زي ما كان بالظبط)
  const [videoSchedules, setVideoSchedules] = useState<Record<string, any>>({})
  const [hiddenVideoIds, setHiddenVideoIds] = useState<Set<string>>(new Set())
  const [hiddenGroupKeys, setHiddenGroupKeys] = useState<Set<string>>(new Set()) // (2026-ز13) الدروس المخفية كاملة عن الطالب
  const [activeLessonVideo, setActiveLessonVideo] = useState<VideoType | null>(null)
  /* (2026-و106) صفحة الدرس — مودال أجزاء الدرس المتعدد بالترتيب */
  const [activeLessonGroup, setActiveLessonGroup] = useState<{ title: string; parts: VideoType[] } | null>(null)

  /* ===== (2026-و66) الخرائط الذهنية التفاعلية للدروس — طلب المستر:
     الطالب يفتح خريطة الدرس يشوف الموضوع كله في لمحة ===== */
  const [lessonMindMaps, setLessonMindMaps] = useState<Record<string, { id: string; title: string }>>({})
  const [openMindMap, setOpenMindMap] = useState<{ title: string; mapData: MindMapData | null } | null>(null)
  const [mindMapLoading, setMindMapLoading] = useState(false)
  useEffect(function () {
    fetch('/api/mindmap')
      .then(function (r) { return r.json() })
      .then(function (d) {
        var map: Record<string, { id: string; title: string }> = {}
        ;(d.maps || []).forEach(function (m: any) {
          if (m.videoId) map[m.videoId] = { id: m.id, title: m.title }
        })
        setLessonMindMaps(map)
      })
      .catch(function () {})
  }, [])
  const openLessonMindMap = function (videoId: string) {
    var info = lessonMindMaps[videoId]
    if (!info) return
    setMindMapLoading(true)
    setOpenMindMap({ title: info.title, mapData: null })
    fetch('/api/mindmap?id=' + encodeURIComponent(info.id))
      .then(function (r) { return r.json() })
      .then(function (d) {
        setOpenMindMap({ title: (d.map && d.map.title) || info.title, mapData: (d.map && d.map.data) || null })
      })
      .catch(function () { toast.error('مشكلة في تحميل الخريطة') })
      .finally(function () { setMindMapLoading(false) })
  }

  // Load video schedules for this student
  useEffect(() => {
    if (!studentId) return
    fetch('/api/video-schedule?studentId=' + studentId)
      .then(function(r) { return r.json() })
      .then(function(data) {
        var map: Record<string, any> = {}
        ;(data.schedules || []).forEach(function(s: any) {
          map[s.videoId] = s
        })
        setVideoSchedules(map)
        setHiddenVideoIds(new Set(data.hiddenVideoIds || []))
      })
      .catch(function() {})
  }, [studentId])

  // (2026-ز13) الدروس المخفية كاملة عن الطالب ده
  useEffect(() => {
    if (!studentId) return
    fetch('/api/lesson-hide?studentId=' + studentId)
      .then(function (r) { return r.json() })
      .then(function (data) { setHiddenGroupKeys(new Set(data.hiddenGroupKeys || [])) })
      .catch(function () {})
  }, [studentId])

  // Check if video is locked for this student (scheduled but not yet unlocked)
  const isVideoLocked = (videoId: string): { locked: boolean; unlockAt?: Date; schedule?: any } => {
    var sched = videoSchedules[videoId]
    if (!sched || !sched.unlockAt) return { locked: false }
    var unlockDate = new Date(sched.unlockAt)
    if (unlockDate.getTime() > Date.now()) {
      return { locked: true, unlockAt: unlockDate, schedule: sched }
    }
    return { locked: false }
  }

  /* ===== (و117 — منصة وائل و116 بالحرف) إصلاح «القفل المتقطع» للفيديو اللي بفلوس =====
     حالة التسديد كانت بتتقري مرة واحدة مع فتح الفسحة — لو الأدمن اعتمد الدفع
     والطالب واقف في المنصة (أو طلب /api/video-access فشل لحظي) كان الفيديو
     المتسدد بيظهر «ادفع الآن» والطالب يعلق («ساعات بتشتغل وساعات لا» —
     شكوى المستر الحرفية). دلوقتي: تحديث حي لحالة التسديد أول ما تاب الفيديوهات
     يفتح + كل مرة المنصة ترجع ظاهرة — ولو القراية فشلت بقى «مش متأكدين»
     فمنعرضش جدار الدفع خالص ونسيب السيرفر هو اللي يقرر (402 يوديه شاشة الدفع). */
  const [purchasedLive, setPurchasedLive] = useState<Set<string> | null>(null)
  const [accessUncertain, setAccessUncertain] = useState(false)
  useEffect(function () {
    if (!studentId) return
    var alive = true
    var load = function () {
      Promise.all([
        fetch('/api/payments?studentId=' + studentId + '&status=approved&pageSize=200').then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null }),
        fetch('/api/video-access?studentId=' + studentId).then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null }),
      ]).then(function (res) {
        if (!alive) return
        if (!res[0] && !res[1]) { setAccessUncertain(true); return } // فشل الاتنين → مش متأكدين من حالة التسديد
        var ids = new Set<string>()
        ;(((res[0] && res[0].payments) || []) as any[]).forEach(function (p) { if (p && p.videoId) ids.add(String(p.videoId)) })
        ;(((res[1] && res[1].accesses) || []) as any[]).forEach(function (a) { if (a && a.videoId) ids.add(String(a.videoId)) })
        setAccessUncertain(false)
        setPurchasedLive(ids)
      })
    }
    load()
    var onVis = function () { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', onVis)
    return function () { alive = false; document.removeEventListener('visibilitychange', onVis) }
  }, [studentId])

  /* مجموعة «متسدد» الفعلية = بيانات الفسحة + آخر تحديث حي (الأحدث يكسب) */
  const effectiveApproved = useMemo(function () {
    var s = new Set<string>(approvedVideoIds)
    if (purchasedLive) purchasedLive.forEach(function (id) { s.add(id) })
    return s
  }, [approvedVideoIds, purchasedLive])

  // Only an explicitly approved, non-paid student gets free access. A paid account always pays for priced videos.
  const isFreeStudent = studentStatus === 'approved' && isPaidAccess !== true
  const isPaidStudent = studentStatus === 'paid' || isPaidAccess === true

  const trackVideoWatch = (videoId: string) => {
    if (!studentId || localWatched.has(videoId)) return
    setLocalWatched(prev => new Set([...prev, videoId]))
    fetch('/api/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, action: 'watched_video', details: `Watched: ${videoId}` }),
    }).catch(() => {})
  }

  // نسب المشاهدة المحلية — بتتحدث أول ما المشغل يقفل عشان الأقفال تتحدث لحظيًا
  const [progressOverrides, setProgressOverrides] = useState<Record<string, number>>({})
  const mergedProgress = useMemo(function () {
    return Object.assign({}, videoProgress, progressOverrides)
  }, [videoProgress, progressOverrides])

  /* (2026-ز19 — طلب المستر الحرفي): «اعكسها خليها بالعكس» — رجّعنا ز11:
     «اللي ينزل الجديد يبقى في الاول واللي في الاخر يكون الاقدم» — الفيديو
     الجديد فوق والقديم تحت. الترتيب اليدوي للمستر (▲▼) لسه بيتقدم على
     التاريخ، والفيديو الجديد بياخد أصغر رقم ترتيب من السيرفر فبيطلع فوق
     حتى في الصفوف المرتبة (من غير أي تصفير للسالب — زي ما كان بالظبط). */
  const orderedVideos = useMemo(function () {
    return videos.slice().sort(function (a, b) {
      var sa = Number((a as any).sortIndex) || 0
      var sb = Number((b as any).sortIndex) || 0
      if (sa !== sb) return sa - sb
      var ta = new Date((a as any).createdAt || 0).getTime()
      var tb = new Date((b as any).createdAt || 0).getTime()
      return tb - ta
    })
  }, [videos])

  /* (2026-و106) تجميع الدروس المتعددة — الدرس اللي فيه أكتر من فيديو
     بيظهر كارت واحد (أول لقطة من الجزء الأول) ومودال صفحة الدرس بيبيّن
     الأجزاء بالترتيب ١،٢،٣… وحالة كل جزء (مفتوح/مقفول بالتسلسل/محتاج تسديد) */
  type LessonItem = { type: 'single'; video: VideoType } | { type: 'group'; key: string; title: string; grade: string; price: number; parts: VideoType[] }
  const lessons = useMemo(function () {
    var byKey: Record<string, VideoType[]> = {}
    var items: LessonItem[] = []
    var groupInserted: Record<string, boolean> = {}
    orderedVideos.forEach(function (v) {
      // الجدولة القديمة — الإخفاء بيشتغل على مستوى الجزء زي ما هو
      if (hiddenVideoIds.has(v.id)) return
      var k = String((v as any).groupKey || '')
      if (!k) { items.push({ type: 'single', video: v }); return }
      // (2026-ز13) الدرس المخفي كامل — أجزاءه ما تتجمعش خالص
      if (hiddenGroupKeys.has(k)) return
      ;(byKey[k] = byKey[k] || []).push(v)
    })
    orderedVideos.forEach(function (v) {
      if (hiddenVideoIds.has(v.id)) return
      var k = String((v as any).groupKey || '')
      if (!k || hiddenGroupKeys.has(k) || groupInserted[k]) return
      groupInserted[k] = true
      var parts = (byKey[k] || []).slice().sort(function (a, b) { return (Number((a as any).orderIndex) || 0) - (Number((b as any).orderIndex) || 0) })
      items.push({ type: 'group', key: k, title: parts[0] ? parts[0].title : k, grade: parts[0] ? parts[0].grade : '', price: parts[0] ? Number(parts[0].price || 0) : 0, parts: parts })
    })
    return items
  }, [orderedVideos, hiddenVideoIds, hiddenGroupKeys])

  // قفل التسلسل (طلب المستر): الفيديو ميفتحش غير لما اللي قبله يتشاف كامل 100%
  // (2026-و106) واعي بالدروس المتعددة: أجزاء الدرس بتكمل السلسلة فيما بينها
  const lockedMap = useMemo(function () {
    var map: Record<string, boolean> = {}
    var prevTrackable: string | null = null
    lessons.forEach(function (item) {
      var arr: VideoType[] = item.type === 'group' ? item.parts : [item.video]
      arr.forEach(function (v) {
        var k = videoKindOf(v)
        var trackable = k === 'youtube' || k === 'file'
        if (trackable && prevTrackable) {
          var pct = mergedProgress[prevTrackable] || 0
          /* اللي الطالب شافه أو بدأه قبل كده (أي نسبة > 0) عمره ما يتقفل تاني
             — حتى لو المستر نزل فيديو جديد فوقه في الترتيب (نفس قاعدة السيرفر
             بالحرف عشان مفيش «فيديو شفته 16% ومش راضي يفتح») */
          var myPct = mergedProgress[v.id] || 0
          map[v.id] = myPct <= 0 && pct < 99
        } else {
          map[v.id] = false
        }
        var paidNoAccess = (Number(v.price) || 0) > 0 && !effectiveApproved.has(v.id) && !accessUncertain
        if (trackable && !paidNoAccess) prevTrackable = v.id
      })
    })
    return map
  }, [lessons, mergedProgress, effectiveApproved, accessUncertain])

  // الفيديو اللي قبل كل فيديو (عشان نعرض نسبته على كارت المقفول)
  // (2026-و106) واعي بالدروس المتعددة — داخل الدرس: الجزء اللي قبله
  const prevVideoMap = useMemo(function () {
    var map: Record<string, string> = {}
    var prevTrackable: string | null = null
    lessons.forEach(function (item) {
      var arr: VideoType[] = item.type === 'group' ? item.parts : [item.video]
      arr.forEach(function (v) {
        var k = videoKindOf(v)
        var trackable = k === 'youtube' || k === 'file'
        if (trackable && prevTrackable) map[v.id] = prevTrackable
        var paidNoAccess = (Number(v.price) || 0) > 0 && !effectiveApproved.has(v.id) && !accessUncertain
        if (trackable && !paidNoAccess) prevTrackable = v.id
      })
    })
    return map
  }, [lessons, effectiveApproved, accessUncertain])

  // فتح أي درس (يوتيوب أو ملف مرفوع): بنطلب تذكرة تشغيل واحدة الاستخدام
  // من /api/video-ticket — مفيش أي YouTube ID أو رابط ملف بيرجع للصفحة.
  // المشغل نفسه بيتفتح من /api/player/[ticket] على السيرفر.
  /* (2026-ص2) ملاحظة المستر على الدرس — بتظهر للطالب أول ما يفتح الدرس
     في مودال «ملاحظة خد بالك» وزرار تمام أزرق (طلب المستر الحرفي).
     بعد تمام مش بتظهر تاني — ولو المستر عدل الملاحظة بتظهر مرة جديدة.
     للدرس المتعدد (groupKey): المفتاح على الدرس كله مش على كل جزء */
  const [pendingNote, setPendingNote] = useState<{ video: VideoType; text: string; key: string; stamp: string } | null>(null)
  const noteStampOf = function (text: string) {
    var h = 0
    for (var i = 0; i < text.length; i++) { h = ((h * 31) + text.charCodeAt(i)) | 0 }
    return String(h) + ':' + text.length
  }
  const requestTicket = (video: VideoType) => {
    fetch('/api/video-ticket?videoId=' + video.id + '&studentId=' + encodeURIComponent(studentId || ''))
      .then(function (r) {
        return r.json().then(function (d) { return { status: r.status, ok: r.ok, d: d } })
      })
      .then(function (res) {
        if (res.ok && res.d.ok && res.d.ticket) {
          setActiveLessonGroup(null)
          setActiveLessonVideo({ ...video, playTicket: res.d.ticket } as any)
        } else if (res.status === 402) {
          /* (و117) السيرفر قال «محتاج تسديد» → شاشة الدفع على طول — الطالب ما يعلقش أبدًا */
          setPendingPaymentVideo({ id: video.id, title: video.title, price: (video as any).price || 0, grade: grade })
          setView('student-payment')
        } else {
          toast.error(res.d.error || 'الفيديو مش متاح — لو دفعت تواصل مع الإدارة', { duration: 6000 })
        }
      })
      .catch(function () { toast.error('حصل خطأ في تشغيل الفيديو') })
  }

  const openPlayModal = (video: VideoType) => {
    // قفل التسلسل: اللي قبله لسه متشافش كامل → منع + رسالة (طلب المستر)
    if (lockedMap[video.id]) {
      toast.error('الفيديو ده هيتفتح أول ما تشوف الفيديو اللي قبله كامل (100%) — كمّل مشاهدة الفيديو اللي قبله الأول', { duration: 6000 })
      return
    }
    /* (2026-ص2) ملاحظة المستر الأول — لو الدرس عليه ملاحظة والطالب مش
       شافها (أو المستر عدلها) → مودال الملاحظة الأول وبعد تمام يفتح الفيديو */
    var noteVal = String((video as any).note || '').trim()
    if (noteVal) {
      var nk = 'mg_note_seen__' + String((video as any).groupKey || video.id)
      var nstamp = noteStampOf(noteVal)
      var seen = ''
      try { seen = window.localStorage.getItem(nk) || '' } catch (e) {}
      if (seen !== nstamp) {
        setPendingNote({ video: video, text: noteVal, key: nk, stamp: nstamp })
        return
      }
    }
    requestTicket(video)
  }

  /* (2026-ص2) زرار تمام في مودال الملاحظة — بيسجل إنها اتشافت ويفتح الدرس */
  const confirmNote = () => {
    if (!pendingNote) return
    try { window.localStorage.setItem(pendingNote.key, pendingNote.stamp) } catch (e) {}
    var v = pendingNote.video
    setPendingNote(null)
    requestTicket(v)
  }

  if (videos.length === 0) return <EmptyState message="لا توجد دروس حالياً" />

  /* (2026-و106) كارت الفيديو الفرد — نفس الكارت الأصلي زي ما هو */
  const renderSingleVideo = (video: VideoType) => {
        const kind = videoKindOf(video)
        const isVideoFile = kind === 'file'
        const isWatched = localWatched.has(video.id)
        const thumbSrc = video.thumbnail || (video as any).thumb || null
        const hasPrice = (video.price || 0) > 0
        const hasApprovedPayment = effectiveApproved.has(video.id)
        // A paid account is not a purchase grant. Every priced video stays locked
        // until this specific video has an approved payment/access record.
        // (و117) لو حالة التسديد مش متأكدة (فشل شبكة) → منعرضش جدار الدفع
        // والسيرفر هو اللي يفصل: 402 بيودي الطالب لشاشة الدفع تلقائيًا من openPlayModal
        const needsPay = hasPrice && !hasApprovedPayment && !accessUncertain
        const progress = mergedProgress[video.id] || 0
        // مقفول بالتسلسل؟ الفيديو اللي قبله لسه نسبته أقل من 99%
        const isSeqLocked = lockedMap[video.id] === true
        const prevVideoId = prevVideoMap[video.id]
        const prevPct = prevVideoId ? (mergedProgress[prevVideoId] || 0) : 0
        const scheduleInfo = isVideoLocked(video.id)

        // If video is scheduled and locked, show countdown instead (الجدولة القديمة)
        if (scheduleInfo.locked && scheduleInfo.unlockAt) {
          return (
            <Card key={video.id} className="overflow-hidden border-amber-500/30">
              <div className="relative aspect-video bg-gradient-to-br from-amber-900/50 to-black flex flex-col items-center justify-center gap-3 p-4">
                <div className="h-14 w-14 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <Lock className="h-7 w-7 text-amber-400" />
                </div>
                <div className="text-center">
                  <p className="text-white font-bold text-sm mb-1">الفيديو هيفتح بعد ما تحضر الحصة بتاعتك</p>
                  <CountdownTimer unlockAt={scheduleInfo.unlockAt} />
                </div>
              </div>
              <CardContent className="p-3">
                <h3 className="font-semibold text-sm">{video.title}</h3>
              </CardContent>
            </Card>
          )
        }

        return (
          <Card key={video.id} className={`overflow-hidden transition-all ${isWatched ? 'border-emerald-500/30' : ''}`}>
            <div className="relative aspect-video bg-black">
              {needsPay ? (
                <div className="w-full h-full relative">
                  {thumbSrc ? (
                    <Image src={thumbSrc} alt={video.title} fill className="object-cover blur-sm" sizes="(max-width: 640px) 100vw, 50vw" unoptimized loading="eager" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-black/80 to-black" />
                  )}
                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-3 z-20">
                    <div className="h-14 w-14 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
                      <Lock className="h-7 w-7 text-white" />
                    </div>
                    <Badge className="text-lg px-4 py-1.5 bg-amber-500 text-white">
                      {video.price} ج.م
                    </Badge>
                    <Button
                      className="mt-1"
                      onClick={() => {
                        setPendingPaymentVideo({
                          id: video.id,
                          title: video.title,
                          price: video.price || 0,
                          grade: grade,
                        })
                        setView('student-payment')
                      }}
                    >
                      ادفع الآن
                    </Button>
                  </div>
                </div>
              ) : isSeqLocked ? (
                // مقفول بالتسلسل — قفل + رسالة (طلب المستر: هيتفتح أول ما تشوف اللي قبله كامل)
                <div
                  className="w-full h-full relative cursor-not-allowed select-none"
                  onClick={function () { toast.error('الفيديو ده هيتفتح أول ما تشوف الفيديو اللي قبله كامل (100%) — كمّل مشاهدة الفيديو اللي قبله الأول', { duration: 6000 }) }}
                  role="button"
                  aria-label="الفيديو مقفول — هيتفتح أول ما تشوف الفيديو اللي قبله كامل"
                >
                  {thumbSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbSrc} alt={video.title} className="w-full h-full object-cover opacity-25 grayscale" draggable={false} />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-black/80 to-black" />
                  )}
                  <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 z-20 px-4 text-center">
                    <div className="h-12 w-12 rounded-full bg-red-500/20 border border-red-400/40 flex items-center justify-center shrink-0">
                      <Lock className="h-6 w-6 text-red-400" />
                    </div>
                    <p className="text-white text-xs sm:text-sm font-bold leading-relaxed">
                      الفيديو ده هيتفتح أول ما تشوف الفيديو اللي قبله كامل
                    </p>
                    {prevPct > 0 && (
                      <p className="text-white/60 text-[10px]">نسبة الفيديو اللي قبله دلوقتي: {prevPct}%</p>
                    )}
                  </div>
                </div>
              ) : kind === 'youtube' || isVideoFile ? (
                // كارت الدرس المحمي — صورة مصغرة بس (من غير أي براندينج ولا لينكات)
                // الفيديو نفسه بيتفتح في المشغل الآمن عن طريق تذكرة واحدة الاستخدام
                <div
                  className="w-full h-full relative cursor-pointer group/vid"
                  onClick={function () { openPlayModal(video) }}
                  role="button"
                  aria-label={'تشغيل ' + video.title}
                >
                  {thumbSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbSrc} alt={video.title} className="w-full h-full object-cover transition-transform duration-500 group-hover/vid:scale-105" draggable={false} />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-black/80 to-black" />
                  )}
                  <div className="absolute inset-0 bg-black/25 group-hover/vid:bg-black/40 transition-colors" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-2xl transition-transform group-hover/vid:scale-110">
                      <PlayCircle className="h-8 w-8 text-primary ml-0.5" />
                    </div>
                  </div>
                </div>
              ) : thumbSrc ? (
                <div className="w-full h-full relative">
                  <Image src={thumbSrc} alt={video.title} fill className="object-cover" sizes="(max-width: 640px) 100vw, 50vw" unoptimized loading="eager" fetchPriority="high" />
                </div>
              ) : video.url ? (
                <a href={video.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full h-full text-white/70 hover:text-white transition-colors">
                  <ExternalLink className="h-6 w-6" />
                  <span className="text-sm">فتح الرابط</span>
                </a>
              ) : (
                <div className="flex items-center justify-center w-full h-full">
                  <Video className="h-10 w-10 text-white/30" />
                </div>
              )}
              {/* (2026-د) بادج مدة الفيديو ⏱ — "لما يتجاب يعرفوا الفيديو قد إيه" */}
              {!needsPay && (video as any).durationSec > 0 && (
                <div className="absolute bottom-2 left-2 z-30 flex items-center gap-1 rounded-md bg-black/80 border border-white/15 px-1.5 py-0.5 text-white text-[10px] font-bold" dir="ltr">
                  <DurIcon />
                  {fmtDur((video as any).durationSec)}
                </div>
              )}
              {/* Progress Bar Overlay */}
              {progress > 0 && !needsPay && (
                <div className="absolute bottom-0 left-0 right-0 z-30">
                  <div className="w-full h-1.5 bg-black/30">
                    <div
                      className={`h-full transition-all ${progress >= 90 ? 'bg-emerald-500' : progress >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: progress + '%' }}
                    />
                  </div>
                </div>
              )}
              {isWatched && (
                <div className="absolute top-2 right-2 z-30">
                  <Badge className="bg-emerald-500 text-white text-[10px] gap-1">
                    <CheckCircle2 className="h-3 w-3" /> تمت المشاهدة
                  </Badge>
                </div>
              )}
            </div>
            <CardContent className="p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-sm truncate flex-1">{video.title}</h3>
                {progress > 0 && !needsPay && (
                  <span className={`text-[11px] font-bold shrink-0 ${
                    progress >= 90 ? 'text-emerald-600' : progress >= 50 ? 'text-amber-600' : 'text-red-500'
                  }`}>
                    {progress}%
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{new Date(video.createdAt).toLocaleDateString('ar-EG')}</p>
              {/* (2026-و66) زرار الخريطة الذهنية — للدروس اللي ليها خريطة */}
              {lessonMindMaps[video.id] && (
                <button
                  onClick={function (e) { e.stopPropagation(); openLessonMindMap(video.id) }}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 h-9 rounded-lg border border-violet-400/40 bg-violet-500/10 text-violet-600 dark:text-violet-400 text-xs font-bold hover:bg-violet-500/20 transition-colors"
                >
                  <Brain className="h-4 w-4" />
                  خريطة الدرس الذهنية
                </button>
              )}
            </CardContent>
          </Card>
        )
  }

  /* (2026-و106) كارت الدرس المتعدد — الطالب يشوف الدرس كوحدة واحدة
     والأجزاء بالترتيب جوّه صفحة الدرس (مودال) */
  const renderLessonGroup = (g: { type: 'group'; key: string; title: string; grade: string; price: number; parts: VideoType[] }) => {
    const first = g.parts[0]
    const firstThumb = (first && (first.thumbnail || (first as any).thumb)) || null
    const allWatched = g.parts.every(function (p) { return localWatched.has(p.id) })
    const anyNeedPay = g.parts.some(function (p) { return (p.price || 0) > 0 && !effectiveApproved.has(p.id) })
    /* (ز18) سعر الدرس كله — أول تسديد بيفتح كل الأجزاء، والسعر ظاهر لطلاب المجانية */
    const groupPaidZ18 = g.parts.some(function (p) { return effectiveApproved.has(p.id) })
    const lessonLockedZ18 = anyNeedPay && !groupPaidZ18
    const pricedPartZ18 = g.parts.find(function (p) { return (p.price || 0) > 0 })
    const avg = Math.round(g.parts.reduce(function (acc, p) { return acc + (mergedProgress[p.id] || 0) }, 0) / Math.max(1, g.parts.length))
    return (
      <Card key={'lesson-' + g.key} className={'overflow-hidden transition-all ' + (allWatched ? 'border-emerald-500/30' : '')}>
        <div className="relative aspect-video bg-black cursor-pointer group/vid" onClick={function () { setActiveLessonGroup({ title: g.title, parts: g.parts }) }} role="button" aria-label={'فتح صفحة الدرس: ' + g.title}>
          {firstThumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={firstThumb} alt={g.title} className={'w-full h-full object-cover transition-transform duration-500 group-hover/vid:scale-105 ' + (lessonLockedZ18 ? 'opacity-40 blur-sm' : '')} draggable={false} />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-black/80 to-black" />
          )}
          <div className="absolute inset-0 bg-black/30 group-hover/vid:bg-black/40 transition-colors" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-2xl transition-transform group-hover/vid:scale-110">
              <PlayCircle className="h-8 w-8 text-primary ml-0.5" />
            </div>
          </div>
          <div className="absolute top-2 right-2 z-30 flex flex-col gap-1 items-end">
            <Badge className="bg-primary text-white text-[10px] gap-1">
              <MonitorPlay className="h-3 w-3" /> {g.parts.length} فيديوهات
            </Badge>
            {/* (ز18) سعر الدرس كله يظهر لطلاب المجانية */}
            {lessonLockedZ18 && pricedPartZ18 && (
              <Badge className="bg-amber-500 text-white text-[10px] gap-1 font-bold">💰 الدرس كامل {pricedPartZ18.price} ج.م</Badge>
            )}
            {/* (2026-د) إجمالي مدة الدرس ⏱ */}
            {g.parts.reduce(function (acc: number, p: any) { return acc + (Number(p.durationSec) || 0) }, 0) > 0 && !anyNeedPay && (
              <div className="flex items-center gap-1 rounded-md bg-black/80 border border-white/15 px-1.5 py-0.5 text-white text-[10px] font-bold" dir="ltr">
                <DurIcon />
                {fmtDur(g.parts.reduce(function (acc: number, p: any) { return acc + (Number(p.durationSec) || 0) }, 0))}
              </div>
            )}
            {allWatched && (
              <Badge className="bg-emerald-500 text-white text-[10px] gap-1"><CheckCircle2 className="h-3 w-3" /> اكتمل الدرس</Badge>
            )}
          </div>
          {avg > 0 && !anyNeedPay && (
            <div className="absolute bottom-0 left-0 right-0 z-30">
              <div className="w-full h-1.5 bg-black/30">
                <div className={'h-full transition-all ' + (avg >= 90 ? 'bg-emerald-500' : avg >= 50 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: avg + '%' }} />
              </div>
            </div>
          )}
        </div>
        <CardContent className="p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-sm truncate flex-1">{g.title}</h3>
            {avg > 0 && !anyNeedPay && (
              <span className={'text-[11px] font-bold shrink-0 ' + (avg >= 90 ? 'text-emerald-600' : avg >= 50 ? 'text-amber-600' : 'text-red-500')}>{avg}%</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">{g.parts.length} جزء — بيتشافوا بالترتيب من صفحة الدرس</p>
          {lessonLockedZ18 && pricedPartZ18 ? (
            /* (ز18) الدفع للدرس كله — مرة واحدة بتفتح كل الأجزاء */
            <Button size="sm" className="mt-2 w-full h-9 text-xs bg-amber-500 hover:bg-amber-600 text-white font-bold" onClick={function () { setPendingPaymentVideo({ id: pricedPartZ18.id, title: 'الدرس كامل: ' + g.title, price: Number(pricedPartZ18.price) || 0, grade: g.grade || grade }); setView('student-payment') }}>
              💰 ادفع الآن وافتح الدرس كله ({pricedPartZ18.price} ج.م)
            </Button>
          ) : (
            <Button size="sm" className="mt-2 w-full h-9 text-xs" onClick={function () { setActiveLessonGroup({ title: g.title, parts: g.parts }) }}>
              فتح صفحة الدرس ({g.parts.length} أجزاء)
            </Button>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
      {lessons.map(function (item) {
        if (item.type === 'single') return renderSingleVideo(item.video)
        return renderLessonGroup(item)
      })}
      </div>

      {/* المشغل الآمن — تذكرة واحدة الاستخدام، مفيش أي لينك في الصفحة */}
      {/* (2026-ص2) مودال ملاحظة المستر — أول ما الطالب يفتح الدرس: «ملاحظة
          خد بالك...» + زرار تمام أزرق تحت (طلب المستر الحرفي). بعد تمام
          مش بتظهر تاني ولو المستر عدل الملاحظة بتظهر مرة جديدة */}
      {pendingNote && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/85" dir="rtl">
          <div className="w-full max-w-md rounded-2xl bg-white text-gray-900 shadow-2xl overflow-hidden border border-white/20">
            <div className="px-5 pt-5 pb-3 text-center bg-sky-50 border-b border-sky-100">
              <div className="text-3xl mb-1" aria-hidden="true">📝</div>
              <h3 className="text-lg font-extrabold text-sky-800">ملاحظة من المستر</h3>
              <p className="text-[11px] text-sky-700/80 mt-0.5 font-bold">ملاحظة خد بالك — دي ملاحظة مهمة على الدرس ده</p>
            </div>
            <div className="px-5 py-4 max-h-[45vh] overflow-y-auto custom-scrollbar">
              <p className="text-sm leading-8 whitespace-pre-wrap text-center font-bold text-gray-800">{pendingNote.text}</p>
            </div>
            <div className="px-5 pb-5 pt-1">
              <button
                type="button"
                className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-extrabold text-base transition-colors shadow-lg"
                onClick={confirmNote}
                onTouchEnd={function (e) { e.preventDefault(); confirmNote() }}
              >
                تمام
              </button>
            </div>
          </div>
        </div>
      )}
      {activeLessonVideo && (activeLessonVideo as any).playTicket && (
        <SecurePlayerModal
          ticket={(activeLessonVideo as any).playTicket}
          title={activeLessonVideo.title}
          poster={activeLessonVideo.thumbnail || (activeLessonVideo as any).thumb || undefined}
          videoId={activeLessonVideo.id}
          studentId={studentId}
          onWatch={function () {
            trackVideoWatch(activeLessonVideo.id)
            setLocalWatched(function (prev) { return new Set([...prev, activeLessonVideo.id]) })
          }}
          onClose={function () {
            var vid = activeLessonVideo.id
            setActiveLessonVideo(null)
            // نجيب نسبة المشاهدة الأخيرة للفيديو — عشان قفل الفيديو اللي بعده يتحدّث فورًا
            if (!studentId) return
            fetch('/api/video-progress?studentId=' + studentId + '&videoId=' + vid)
              .then(function (r) { return r.json() })
              .then(function (d) {
                var row = (d.progress || [])[0]
                if (row && row.totalSeconds > 0) {
                  /* نفس تسنية GET /api/video-progress بالحرف: 97%+ بتتحسب 100%
                     — عشان القفل يتحدّث فورًا بنفس حكم السيرفر (مفيش قفل كاذب
                     بعد قفل المشغل لو الطالب خلص 97%+) */
                  var ratio = row.watchedSeconds / row.totalSeconds
                  var pct = ratio >= 0.97 ? 100 : Math.min(100, Math.round(ratio * 100))
                  setProgressOverrides(function (prev) {
                    var n = Object.assign({}, prev)
                    n[vid] = pct
                    return n
                  })
                }
              })
              .catch(function () {})
          }}
        />
      )}

      {/* (2026-و106) صفحة الدرس — أجزاء الدرس المتعدد بالترتيب ١،٢،٣ مع حالة كل جزء */}
      {activeLessonGroup && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6" dir="rtl" onClick={function () { setActiveLessonGroup(null) }}>
          <div className="bg-card w-full max-w-2xl max-h-[85vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col" onClick={function (e) { e.stopPropagation() }}>
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b bg-primary/5">
              <div className="flex items-center gap-2 min-w-0">
                <MonitorPlay className="h-5 w-5 text-primary shrink-0" />
                <h3 className="font-bold truncate">{activeLessonGroup.title}</h3>
                <Badge variant="outline" className="shrink-0 text-[10px]">{activeLessonGroup.parts.length} فيديوهات</Badge>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={function () { setActiveLessonGroup(null) }} aria-label="إغلاق"><X className="h-4 w-4" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2" style={{ maxHeight: '70vh' }}>
              {activeLessonGroup.parts.map(function (p, i) {
                const pctP = mergedProgress[p.id] || 0
                const seqLockedP = lockedMap[p.id] === true
                /* (ز18) الدرس اتسدد جزء منه؟ الكل بيفتح — الدفع بيتم للدرس كله */
                const groupAnyApprovedZ18 = activeLessonGroup.parts.some(function (pp: any) { return effectiveApproved.has(pp.id) })
                const payLockedP = !accessUncertain && !groupAnyApprovedZ18 && (p.price || 0) > 0 && !effectiveApproved.has(p.id)
                const watchedP = localWatched.has(p.id)
                const thumbP = p.thumbnail || (p as any).thumb || null
                const prevIdP = prevVideoMap[p.id]
                const prevPctP = prevIdP ? (mergedProgress[prevIdP] || 0) : 0
                return (
                  <div key={p.id} className="rounded-xl border overflow-hidden bg-card">
                    <div className="flex items-center gap-3 p-2.5">
                      <div className="w-24 h-16 rounded-lg overflow-hidden bg-black/80 relative shrink-0">
                        {thumbP ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbP} alt={p.title} className="w-full h-full object-cover" draggable={false} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Video className="h-5 w-5 text-white/40" /></div>
                        )}
                        <span className="absolute bottom-1 left-1 rounded bg-black/70 text-white text-[10px] font-bold px-1.5">{i + 1}</span>
                        {pctP > 0 && (
                          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40"><div className={'h-full ' + (pctP >= 90 ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: pctP + '%' }} /></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{p.title}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {watchedP && <Badge variant="secondary" className="text-[10px] text-emerald-600">تمت المشاهدة</Badge>}
                          {pctP > 0 && !watchedP && <span className="text-[10px] font-bold text-muted-foreground">{pctP}%</span>}
                          {seqLockedP && <Badge variant="outline" className="text-[10px] text-red-500">مقفول — كمّل الجزء اللي قبله ({prevPctP}%)</Badge>}
                          {!seqLockedP && payLockedP && <Badge variant="outline" className="text-[10px] text-amber-600">محتاج تسديد {p.price} ج.م</Badge>}
                          {!seqLockedP && !payLockedP && !watchedP && <Badge variant="outline" className="text-[10px] text-emerald-600">جاهز للمشاهدة</Badge>}
                        </div>
                      </div>
                      {payLockedP ? (
                        <Button size="sm" className="shrink-0 bg-amber-500 hover:bg-amber-600 text-white" onClick={function () { setPendingPaymentVideo({ id: p.id, title: 'الدرس كامل: ' + (activeLessonGroup.title || p.title), price: p.price || 0, grade: p.grade || grade }); setView('student-payment') }}>ادفع وافتح الدرس كله</Button>
                      ) : seqLockedP ? (
                        <Button size="sm" variant="secondary" className="shrink-0" disabled>مقفول</Button>
                      ) : (
                        <Button size="sm" className="shrink-0" onClick={function () { openPlayModal(p) }}>شغّل</Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* (2026-و66) عارض الخريطة الذهنية — مودال كامل الشاشة */}
      {openMindMap && (
        <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6" dir="rtl" onClick={function () { setOpenMindMap(null) }}>
          <div className="bg-card w-full max-w-5xl h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col" onClick={function (e) { e.stopPropagation() }}>
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b bg-violet-500/10">
              <div className="flex items-center gap-2 min-w-0">
                <Brain className="h-5 w-5 text-violet-500 shrink-0" />
                <h3 className="font-bold truncate">{openMindMap.title}</h3>
                <Badge variant="outline" className="shrink-0 text-[10px]">خريطة ذهنية تفاعلية</Badge>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={function () { setOpenMindMap(null) }}><X className="h-4 w-4" /></Button>
            </div>
            <div className="flex-1 min-h-0">
              {mindMapLoading || !openMindMap.mapData ? (
                <div className="h-full flex flex-col items-center justify-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
                  <p className="text-sm text-muted-foreground">بنحمل الخريطة…</p>
                </div>
              ) : (
                <MindMapView mapData={openMindMap.mapData} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/* ========== HOMEWORK TAB ========== */
/* ===== (2026-و115) «التصحيح بالصفحات» — ضغط صورة صفحة كاملة قبل الرفع =====
   نفس ضغط MathKeyboard بالظبط (أكبر ضلع 1600px + JPEG 75%) — صورة الصفحة فيها
   أسئلة كتير فبتيجي أكبر، والضغط بيخليها تترفع في ثواني على النت الضعيف.
   لو الضغط فشل لأي سبب بنرفع الأصل زي ما هو — مفيش خسارة */
async function compressHwPageImage(file: File): Promise<File> {
  try {
    if (!file.type || file.type.indexOf('image/') !== 0 || file.type === 'image/gif') return file
    if (file.size <= 400 * 1024) return file
    var imgUrl = URL.createObjectURL(file)
    try {
      var img = await new Promise<HTMLImageElement>(function (resolve, reject) {
        /* document.createElement بدل new Image — Image هنا مستورد كمكوّن أيقونة */
        var image = document.createElement('img') as HTMLImageElement
        image.onload = function () { resolve(image) }
        image.onerror = function () { reject(new Error('decode failed')) }
        image.src = imgUrl
      })
      var maxSide = 1600
      var w = img.naturalWidth || img.width
      var h = img.naturalHeight || img.height
      if (!w || !h) return file
      var scale = Math.min(1, maxSide / Math.max(w, h))
      if (scale >= 1 && file.size <= 1.5 * 1024 * 1024) return file
      var canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      var ctx = canvas.getContext('2d')
      if (!ctx) return file
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      var blob = await new Promise<Blob | null>(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', 0.75) })
      if (!blob || blob.size <= 0) return file
      // لو الضغط طلع أكبر من الأصل (نادر) نرجّع للأصل
      if (blob.size >= file.size) return file
      var baseName = String(file.name || 'paper.jpg').replace(/\.[^.]+$/, '')
      return new File([blob], baseName + '.jpg', { type: 'image/jpeg' })
    } finally {
      try { URL.revokeObjectURL(imgUrl) } catch (e2) {}
    }
  } catch (e) {
    return file
  }
}

/* (2026-و115) تجميع أسئلة متتالية حسب sourcePage — مجموعة جديدة أول ما
   رقم الصفحة يتبدل عن السؤال اللي قبله (نفس منطق groupWorksheetPages)
   — الصفحات اللي مالهاش sourcePage حقيقي بتتجمع في مجموعة real=false */
function groupHwWritingByPage(items: { q: any; displayIdx: number }[]): { key: string; page: number; real: boolean; items: { q: any; displayIdx: number }[] }[] {
  var groups: { key: string; page: number; real: boolean; items: { q: any; displayIdx: number }[] }[] = []
  if (!Array.isArray(items)) return groups
  var lastKey: string | null = null
  var cur: { key: string; page: number; real: boolean; items: { q: any; displayIdx: number }[] } | null = null
  items.forEach(function (it) {
    var q = (it && it.q) || {}
    var sp = parseInt(String(q.sourcePage), 10)
    var real = isFinite(sp) && sp > 0
    var k = real ? String(sp) : 'x'
    if (k !== lastKey || !cur) {
      cur = { key: k, page: real ? sp : 0, real: real, items: [] }
      groups.push(cur)
      lastKey = k
    }
    cur.items.push(it)
  })
  return groups
}

function HomeworkTab({ homework, studentId, completedHwIds, onHwSubmitted }: { homework: Homework[]; studentId: string; completedHwIds: Set<string>; onHwSubmitted: (hwId: string) => void }) {
  const [expandedHw, setExpandedHw] = useState<string | null>(null)

  /* ===== (2026-و66) منع الغش في الواجبات — نفس نظام الامتحانات:
     تحذير لطيف 1-2 → خصم من 3 → تسليم تلقائي عند الرابعة ===== */
  const hwCheatStrikesRef = useRef(0)
  const hwActiveRef = useRef<string | null>(null)
  const hwAntiCheat = useAntiCheat({
    active: !!expandedHw,
    /* (2026-و76) نوع الشاشة واجب — رسايل التحذير تقول «كمّل واجبك» */
    kind: 'hw',
    onGiveUp: function () {
      try { toast.error('⛔ عدّيت الحد المسموح من المغادرات — الواجب هيتسلم تلقائيًا', { duration: 8000 }) } catch (e) {}
      /* (2026-و92) إعادة محاولة بدل الصمت: لو صورة ورقة الحل لسه بتترفع
         أو الزرار مش جاهز — نفحص كل ثانيتين (حتى 40 محاولة ≈ دقيقة و20 ثانية)
         وبنسلّم أول ما تجهز — التسليم التلقائي ممنوع يضيع */
      var tries = 0
      var attempt = function () {
        try {
          var hwId = hwActiveRef.current
          if (!hwId) return
          var btn = document.getElementById('hw-submit-' + hwId) as HTMLButtonElement | null
          if (!btn || btn.getAttribute('data-photo-busy') === '1') {
            if (++tries <= 40) setTimeout(attempt, 2000)
            return
          }
          if (btn.disabled) btn.disabled = false
          btn.click()
        } catch (e) {}
      }
      attempt()
    },
    onStrike: function (s: number) { hwCheatStrikesRef.current = s },
  })
  useEffect(function () {
    if (expandedHw) {
      hwActiveRef.current = expandedHw
      hwCheatStrikesRef.current = 0
      hwAntiCheat.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedHw])
  const [hwAnswers, setHwAnswers] = useState<Record<string, Record<number, number | string>>>({})
  const [hwSubmitting, setHwSubmitting] = useState<string | null>(null)
  /* 2026-و20 — ممنوع تسليم الواجب لحد ما صور ورقة الحل توصل كاملة */
  const [hwPhotoBusy, setHwPhotoBusy] = useState<Record<string, boolean>>({})
  /* (2026-ت5) صور صفحات ورقة الحل — hwId ← مفتاح الصفحة ← مسار الصورة المرفوعة */
  const [hwPagePhotos, setHwPagePhotos] = useState<Record<string, Record<string, string>>>({})
  /* (2026-و114) نظام المحاولات السبع — معلومات محاولة كل واجب من السيرفر:
     attemptNo رقم المحاولة، attemptPenalty خصمها، autoSubmitted تسليم تلقائي (المحاولة السابعة) */
  const [hwAttemptInfo, setHwAttemptInfo] = useState<Record<string, { attemptNo: number; attemptPenalty: number; autoSubmitted: number }>>({})
  const [hwAutoFinalBusy, setHwAutoFinalBusy] = useState(false)
  /* (2026-و115) «التصحيح بالصفحات» — إنبوت مخفي لصورة صفحة كاملة: الصورة
     تترفع مرة واحدة والماركر يتوزع على كل أسئلة المقالي في الصفحة دي */
  const hwPagePhotoInputRef = useRef<HTMLInputElement | null>(null)
  const hwPagePhotoPending = useRef<{ hwId: string; displayIdxs: number[] } | null>(null)
  const [hwSubmitted, setHwSubmitted] = useState(false)
  const [submittedHwId, setSubmittedHwId] = useState<string | null>(null)
  const [blockedHwId, setBlockedHwId] = useState<string | null>(null)
  /* (2026-و25) resultId مع النتيجة عشان شاشة المراجعة تعرف تجيب
     writingResults المخزنة من /api/homework/result/[id] عند إعادة الفتح */
  const [hwResults, setHwResults] = useState<Record<string, { score: number; maxScore: number; resultId?: string }>>({})
  const [hwWrongQuestions, setHwWrongQuestions] = useState<Record<string, { question: string; studentAnswer: string; correctAnswer: string; origIdx?: number }[]>>({})
  const [hwAllQuestions, setHwAllQuestions] = useState<Record<string, any[]>>({})
  const [hwWritingAnswers, setHwWritingAnswers] = useState<Record<string, any[]>>({})
  const [hwDisplayQuestions, setHwDisplayQuestions] = useState<Record<string, any[]>>({})
  const [hwDisplayMap, setHwDisplayMap] = useState<Record<string, number[]>>({})
  const hwShuffleMaps = useRef<Record<string, number[]>>({})

  /* ===== (2026-و37) مسودة الواجب المحفوظة تلقائيًا — زي الامتحان بالظبط:
     أي reload أثناء كتابة الحل (أو رفع الورقة) ما يضيعش إجابات الطالب */
  /* (2026-و40-w) جداول ورقة العمل: قيم الطالب في الخانات — مفتاحها displayIdx
     (وضع ورقة العمل بيتعرض بالترتيب الأصلي — displayIdx = origIdx) */
  const [hwTableAnswers, setHwTableAnswers] = useState<Record<string, Record<number, string[][]>>>({})
  const [hwDrafts, setHwDrafts] = useState<Record<string, any>>({})
  const hwDraftKey = function (hwId: string) { return 'mg_hw_draft_' + hwId + '_' + studentId }
  const refreshHwDrafts = function () {
    var map: Record<string, any> = {}
    try {
      homework.forEach(function (hw) {
        if (completedHwIds.has(hw.id)) return
        var raw = localStorage.getItem(hwDraftKey(hw.id))
        if (raw) {
          var d = JSON.parse(raw)
          /* (2026-و40-w) مسودة ورقة العمل ممكن تكون قيم جداول بس */
          if (d && ((d.answers && Object.keys(d.answers).length > 0) || (d.tableAnswers && Object.keys(d.tableAnswers).length > 0))) map[hw.id] = d
        }
      })
    } catch (e) {}
    setHwDrafts(map)
  }
  useEffect(function () { refreshHwDrafts() }, [homework, completedHwIds, expandedHw, submittedHwId])
  const clearHwDraft = function (hwId: string) {
    try { localStorage.removeItem(hwDraftKey(hwId)) } catch (e) {}
  }
  /* ===== (2026-و38) تتبع شاشة حل الواجب النشطة + الرجوع التلقائي ليها =====
     الطالب كان بيخرج من شاشة الحل نفسها بعد الـ reload (بيرجع لقايمة
     الواجبات يدور على الواجب بنفسه) — دلوقتي بيرجع للشاشة والإجابات
     أوتوماتيك من غير ما يلمس حاجة. المسح بس عند الخروج العمدي. */
  const hwMarkerInit = useRef(false)
  useEffect(function () {
    if (!hwMarkerInit.current) { hwMarkerInit.current = true; return }
    try {
      if (expandedHw) {
        sessionStorage.setItem('mg_active_solve', JSON.stringify({ kind: 'hw', id: expandedHw, savedAt: Date.now() }))
      } else {
        var rawW = sessionStorage.getItem('mg_active_solve')
        if (rawW) { var mW = JSON.parse(rawW); if (mW && mW.kind === 'hw') sessionStorage.removeItem('mg_active_solve') }
      }
    } catch (e) {}
  }, [expandedHw])
  const hwAutoRestoreDone = useRef(false)
  useEffect(function () {
    if (hwAutoRestoreDone.current) return
    if (!homework.length) return
    hwAutoRestoreDone.current = true
    try {
      var rawA = sessionStorage.getItem('mg_active_solve')
      if (!rawA) return
      var mA = JSON.parse(rawA)
      if (!mA || mA.kind !== 'hw' || !mA.id) return
      var hwA: any = null
      for (var iA = 0; iA < homework.length; iA++) { if (homework[iA].id === mA.id) { hwA = homework[iA]; break } }
      if (!hwA || completedHwIds.has(hwA.id)) return
      var dA: any = null
      try { var rA = localStorage.getItem(hwDraftKey(hwA.id)); if (rA) dA = JSON.parse(rA) } catch (eA) {}
      if (dA && dA.answers && Object.keys(dA.answers).length > 0) {
        ;(hwShuffleMaps.current as Record<string, number[]>)[hwA.id] = Array.isArray(dA.shuffleMap) && dA.shuffleMap.length > 0 ? dA.shuffleMap : []
        setHwAnswers(function (prev) { var n = { ...prev }; n[hwA.id] = dA.answers || {}; return n })
        /* (2026-و40-w) استرجاع قيم جداول ورقة العمل كمان */
        if (dA.tableAnswers && Object.keys(dA.tableAnswers).length > 0) {
          setHwTableAnswers(function (prev) { var n = { ...prev }; n[hwA.id] = dA.tableAnswers; return n })
        }
        setExpandedHw(hwA.id)
        toast.success('رجّعناك لشاشة الحل وإجاباتك كلها معاك — كمّل من نفس النقطة')
      } else {
        setExpandedHw(hwA.id)
      }
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homework, completedHwIds])
  // الحفظ الفوري مع كل تعديل إجابة (بيشيل المسودة لو الواجب اتسلم)
  useEffect(function () {
    try {
      Object.keys(hwAnswers).forEach(function (hwId) {
        var a = hwAnswers[hwId]
        if (!a || Object.keys(a).length === 0) return
        if (completedHwIds.has(hwId)) {
          try { localStorage.removeItem(hwDraftKey(hwId)) } catch (e) {}
          return
        }
        localStorage.setItem(hwDraftKey(hwId), JSON.stringify({
          answers: a,
          shuffleMap: (hwShuffleMaps.current as Record<string, number[]>)[hwId] || [],
          /* (2026-و40-w) قيم جداول ورقة العمل جزء من المسودة */
          tableAnswers: hwTableAnswers[hwId] || {},
          savedAt: Date.now(),
        }))
      })
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hwAnswers, hwTableAnswers, completedHwIds])
  // استرجاع المسودة: نفس ترتيب الأسئلة (خريطة الخلط المحفوظة) + نفس الإجابات
  const restoreHwDraft = function (hw: any) {
    var d = hwDrafts[hw.id]
    if (!d) return
    ;(hwShuffleMaps.current as Record<string, number[]>)[hw.id] = Array.isArray(d.shuffleMap) && d.shuffleMap.length > 0 ? d.shuffleMap : []
    setHwAnswers(function (prev) { return { ...prev, [hw.id]: d.answers || {} } })
    /* (2026-و40-w) استرجاع قيم الجداول كمان */
    setHwTableAnswers(function (prev) { return { ...prev, [hw.id]: (d && d.tableAnswers) || {} } })
    setExpandedHw(hw.id)
    toast.success('رجّعنا إجاباتك المحفوظة — كمّل من نفس النقطة')
  }
  const hwPollTimers = useRef<Record<string, any>>({})
  /* (2026-و33) ملاحظات المصحح الذكي لأسئلة الاختيارات (الشوز) الغلط — طلب المستر:
     «ملاحظات بالذكاء الاصطناعي عشان الطالب يفهم الاجابه دي ليه جت كده» */
  const [hwMcqNotes, setHwMcqNotes] = useState<Record<string, string>>({})
  const [hwMcqNotesLoading, setHwMcqNotesLoading] = useState(false)

  /* ===== (2026-و33) ملاحظات المصحح الذكي لأسئلة الاختيارات الغلط — الواجب =====
     لما شاشة المراجعة تفتح والأسئلة الغلط موجودة: نداء واحد مجمّع بيجيب
     ملاحظة لكل سؤال (والكاش في الداتابيز بيمنع تكرار النداء) */
  useEffect(function() {
    if (!submittedHwId) return
    var wrongs = hwWrongQuestions[submittedHwId] || []
    if (wrongs.length === 0) return
    var prefix = submittedHwId + '|'
    var items: any[] = []
    var keys: string[] = []
    wrongs.forEach(function(w: any) {
      var k = prefix + (typeof w.origIdx === 'number' ? 'i' + w.origIdx : 'q' + String(w.question || '').slice(0, 80))
      if (hwMcqNotes[k]) return
      items.push({ question: w.question, options: [], studentAnswerText: w.studentAnswer, correctAnswerText: w.correctAnswer })
      keys.push(k)
    })
    if (items.length === 0 || hwMcqNotesLoading) return
    setHwMcqNotesLoading(true)
    var ctrl = new AbortController()
    var to = setTimeout(function() { ctrl.abort() }, 65000)
    var resultId = (hwResults[submittedHwId] && hwResults[submittedHwId].resultId) || ''
    fetch('/api/homework/mcq-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resultId: resultId, items: items }),
      signal: ctrl.signal,
    })
      .then(function(r) { return r.ok ? r.json() : { notes: [] } })
      .then(function(d) {
        var notes = (d && d.notes) || []
        var patch: Record<string, string> = {}
        keys.forEach(function(k, i) { if (notes[i]) patch[k] = notes[i] })
        if (Object.keys(patch).length > 0) setHwMcqNotes(function(prev) { return Object.assign({}, prev, patch) })
      })
      .catch(function() {})
      .finally(function() { clearTimeout(to); setHwMcqNotesLoading(false) })
  }, [submittedHwId, hwWrongQuestions, hwMcqNotes, hwMcqNotesLoading])

  // ===== الترتيب التسلسلي للواجبات (زي الفيديوهات بالظبط — طلب المستر) =====
  // الواجب ميفتحش غير لما الواجب اللي قبله يتسلّم. الترتيب: من الأقدم للأحدث
  // (ترتيب نزول الواجبات نفسه). الواجبات اللي ملهاش أسئلة (ملف بس) بتتخطى
  // عشان التسلسل ميقلعش على حاجة مش قابلة للتسليم.
  /* (2026-و40) نتايج الواجب وصلت مؤكدة؟ — القفل التسلسلي ممنوع يشتغل قبلها
     (الـ effect اللي بيجيبها تحت — والحالة معرّفة هنا فوق الـ memo اللي بيقراها) */
  const [hwResultsLoaded, setHwResultsLoaded] = useState(false)
  var orderedHw = useMemo(function() {
    return homework.slice().sort(function(a, b) {
      var ta = new Date((a as any).createdAt || 0).getTime()
      var tb = new Date((b as any).createdAt || 0).getTime()
      return ta - tb
    })
  }, [homework])

  var hwTrackable = function(h: any) {
    try {
      var qs = JSON.parse((h as any).questions || '[]')
      return Array.isArray(qs) && qs.length > 0
    } catch (e) { return false }
  }

  var hwLockMap = useMemo(function() {
    var map: Record<string, boolean> = {}
    /* (2026-و40) قبل تأكيد تحميل نتايج التسليم — مفيش 🔒 ومفيش منع فتح
       (الخريطة فاضية = مفيش حاجة مقفولة) عشان سباق التحميل ما يقفلش
       واجب على طالب سلّمه */
    if (!hwResultsLoaded) return map
    var prevTrackable: string | null = null
    orderedHw.forEach(function(h) {
      var track = hwTrackable(h)
      if (track && prevTrackable) {
        map[h.id] = !completedHwIds.has(prevTrackable)
      } else {
        map[h.id] = false
      }
      if (track) prevTrackable = h.id
    })
    return map
  }, [orderedHw, completedHwIds, hwResultsLoaded])

  // الواجب اللي قبل كل واجب (عشان نعرض اسمه على كارت المقفول)
  var hwPrevMap = useMemo(function() {
    var map: Record<string, string> = {}
    var prevTrackable: string | null = null
    orderedHw.forEach(function(h) {
      var track = hwTrackable(h)
      if (track && prevTrackable) map[h.id] = prevTrackable
      if (track) prevTrackable = h.id
    })
    return map
  }, [orderedHw])

  /* Poll the background AI grading until it finishes — then update score + verdicts live */
  const startGradingPoll = (resultId: string, hwId: string) => {
    if (hwPollTimers.current[hwId]) clearInterval(hwPollTimers.current[hwId])
    var tries = 0
    hwPollTimers.current[hwId] = setInterval(async function() {
      if (document.hidden) return /* (توفير الباك إند — ص8) مفيش نداءات وانتا في تاب مخفي — التقييم بيكمل أول ما ترجع */
      tries++
      if (tries > 45) { clearInterval(hwPollTimers.current[hwId]); delete hwPollTimers.current[hwId]; return }
      try {
        var r = await fetch('/api/homework/result/' + resultId)
        var d = await r.json()
        if (d && d.ok && d.result && d.result.gradingDone) {
          clearInterval(hwPollTimers.current[hwId])
          delete hwPollTimers.current[hwId]
          setHwResults(function(prev) { return { ...prev, [hwId]: { score: d.result.score, maxScore: d.result.maxScore, resultId: resultId } } })
          if (d.result.writingAnswers && d.result.writingAnswers.length > 0) {
            setHwWritingAnswers(function(prev) { return { ...prev, [hwId]: d.result.writingAnswers } })
          }
          toast.success('خلص تصحيح الأسئلة المقالية بالذكاء الاصطناعي ✅')
        }
      } catch (e) {}
    }, 4000)
  }

  useEffect(function() {
    return function cleanup() {
      Object.keys(hwPollTimers.current).forEach(function(k) {
        clearInterval(hwPollTimers.current[k])
        delete hwPollTimers.current[k]
      })
    }
  }, [])

  /* (2026-و40) حارس نتايج الواجب على العميل: القفل التسلسلي ممنوع يشتغل
     غير بعد ما نتايج التسليم توصل **مؤكدة** — أي فشل/رد error:'retry'
     = "مش عارفين" = كله مفتوح (نفس fail-open بتاع السيرفر). ده بيقتل
     سباق التحميل اللي كان بيقفل واجب على طالب سلّمه (شكوى المستر:
     «سلّم الواجب الأول وبيتقاله سلّمه»)
     (الحالة نفسها hwResultsLoaded معرّفة فوق قبل hwLockMap) */
  useEffect(function() {
    if (!studentId) return
    var cancelled = false
    var retryTimer: any = null
    setHwResultsLoaded(false)
    var loadOnce = function(isRetry: boolean) {
      fetch('/api/homework-results?studentId=' + studentId)
        .then(function(r) { return r.json() })
        .then(function(data) {
          if (cancelled) return
          /* رد {results:[], error:'retry'} = السيرفر نفسه مش متأكد (خطأ DB حقيقي) — نفضل "مش عارفين" + معاودة واحدة */
          if (data && data.error === 'retry') {
            if (!isRetry) retryTimer = setTimeout(function() { loadOnce(true) }, 2500)
            return
          }
          var map: Record<string, { score: number; maxScore: number; resultId?: string }> = {}
          /* (2026-و114) من نفس الرد: معلومات المحاولة لكل نتيجة (السيرفر بيرجع
             attemptNo=1 وautoSubmitted=0 للنتايج القديمة اللي من غير أعمدة محاولات) */
          var attMap: Record<string, { attemptNo: number; attemptPenalty: number; autoSubmitted: number }> = {}
          ;(data.results || []).forEach(function(r: any) {
            map[r.homeworkId] = { score: r.score, maxScore: r.maxScore, resultId: r.id }
            attMap[r.homeworkId] = { attemptNo: Number(r.attemptNo || 1), attemptPenalty: Number(r.attemptPenalty || 0), autoSubmitted: Number(r.autoSubmitted || 0) }
            onHwSubmitted(r.homeworkId)
          })
          setHwResults(map)
          setHwAttemptInfo(attMap)
          /* بس بعد رد ناجح مؤكد — القفل التسلسلي مسموح يشتغل */
          setHwResultsLoaded(true)
        })
        .catch(function() {
          if (cancelled) return
          if (!isRetry) retryTimer = setTimeout(function() { loadOnce(true) }, 2500)
        })
    }
    loadOnce(false)
    return function() { cancelled = true; if (retryTimer) clearTimeout(retryTimer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId])

  /* (2026-و25) — كتابة التصحيح الخلفي (writingResults) توصل للطالب هنا:
     لما يفتح واجب متسلّم من القايمة بنجيب الحكم المخزنة مرة واحدة، ولو
     لسه pending — تحديث تلقائي واحد بعد ~12 ثانية + زرار تحديث خفيف.
     ممنوع polling دائم (طلب المهمة) — الفتح مرة + تحديث واحد كفاية. */
  const [hwReviewRefreshing, setHwReviewRefreshing] = useState(false)
  const fetchHwReviewOnce = async (hwId: string): Promise<boolean> => {
    var res = hwResults[hwId]
    var resultId = res && res.resultId
    if (!resultId) return true
    try {
      var r = await fetch('/api/homework/result/' + resultId)
      var d = await r.json()
      if (d && d.ok && d.result) {
        if (d.result.writingAnswers && d.result.writingAnswers.length > 0) {
          setHwWritingAnswers(function(prev) { return { ...prev, [hwId]: d.result.writingAnswers } })
        }
        if (typeof d.result.score === 'number') {
          setHwResults(function(prev) { return { ...prev, [hwId]: { score: d.result.score, maxScore: d.result.maxScore, resultId: resultId } } })
        }
        return !!d.result.gradingDone
      }
    } catch (e) {}
    return true
  }
  const openHwReview = (hwId: string) => {
    setBlockedHwId(hwId)
    var cached = hwWritingAnswers[hwId]
    if (cached && cached.length > 0) return
    ;(async function() {
      var done = await fetchHwReviewOnce(hwId)
      /* تحديث تلقائي واحد بس بعد ~12 ثانية لو التصحيح لسه شغال */
      if (!done) setTimeout(async function() { await fetchHwReviewOnce(hwId) }, 12000)
    })()
  }
  const refreshHwReview = async (hwId: string) => {
    if (hwReviewRefreshing) return
    setHwReviewRefreshing(true)
    try { await fetchHwReviewOnce(hwId) } finally { setHwReviewRefreshing(false) }
  }

  /* ===== (2026-و114) المحاولة السابعة — تسليم تلقائي بزرار واحد (autoFinal) =====
     نفس شكل الطلب بتاع التسليم العادي (نفس الهيدرز + studentId/homeworkId) + autoFinal:
     السيرفر بيسجل المحاولة السابعة من غير إعادة تصحيح وبرجع result/attemptNo/autoSubmitted.
     بنطبّق نفس منطق نجاح التسليم العادي: النتيجة/الغلط/المقالي + onHwSubmitted + مسح المسودة */
  const submitHwAutoFinal = async function (hwId: string) {
    if (hwAutoFinalBusy) return
    setHwAutoFinalBusy(true)
    try {
      var res = await fetch('/api/homework/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, homeworkId: hwId, autoFinal: true }),
      })
      var data = await res.json()
      if (res.ok || data.alreadySubmitted) {
        toast.success('تم تسليم واجبك تلقائي — المحاولة السابعة')
        setHwAttemptInfo(function (prev) { return { ...prev, [hwId]: { attemptNo: Number(data.attemptNo || 7), attemptPenalty: Number(data.attemptPenalty || 0), autoSubmitted: Number(data.autoSubmitted || 1) } } })
        if (data.result) {
          setHwResults(function (prev) { return { ...prev, [hwId]: { score: data.result.score, maxScore: data.result.maxScore, resultId: data.result.id } } })
          if (data.result.wrongQuestions && data.result.wrongQuestions.length > 0) {
            setHwWrongQuestions(function (prev) { return { ...prev, [hwId]: data.result.wrongQuestions } })
          }
          if (data.result.writingAnswers && data.result.writingAnswers.length > 0) {
            setHwWritingAnswers(function (prev) { return { ...prev, [hwId]: data.result.writingAnswers } })
          }
          /* أسئلة الواجب كاملة — عشان شاشة المراجعة تعرض الجداول/الرسمات بعد التسليم */
          setHwAllQuestions(function (prev) { var n = { ...prev }; if (!n[hwId] || n[hwId].length === 0) n[hwId] = hwQuestionsById(hwId); return n })
          if (data.pendingGrading && data.result.id) startGradingPoll(data.result.id, hwId)
        }
        onHwSubmitted(hwId)
        clearHwDraft(hwId)
        setBlockedHwId(function (cur) { return cur === hwId ? null : cur })
      } else {
        toast.error(data.error || 'خطأ')
      }
    } catch (e) { toast.error('خطأ في الاتصال') }
    setHwAutoFinalBusy(false)
  }

  /* ===== (2026-و115) «التصحيح بالصفحات» — صورة واحدة لصفحة كاملة =====
     الطالب بيكتب حل أسئلة الصفحة في كشكوله وبيصوّر الصورة مرة واحدة —
     الصورة بتترفع (chunked) وماركر بيفتح بيها بيتضاف لكل أسئلة المقالي
     في الصفحة دي، والمصحح الذكي بيقرا الماركر من كل سؤال على حدة.
     الرفع في السكة بيقفل زرار التسليم (hwPhotoBusy) زي صورة السؤال الواحد */
  const openHwPagePhoto = function (hwId: string, displayIdxs: number[]) {
    if (hwPhotoBusy[hwId]) return
    if (!displayIdxs || displayIdxs.length === 0) return
    hwPagePhotoPending.current = { hwId: hwId, displayIdxs: displayIdxs }
    if (hwPagePhotoInputRef.current) hwPagePhotoInputRef.current.click()
  }
  const handleHwPagePhotoFile = async function (file: File | null) {
    const pending = hwPagePhotoPending.current
    if (!pending || !file) return
    var hwId = pending.hwId
    var count = pending.displayIdxs.length
    setHwPhotoBusy(function (prev) { return { ...prev, [hwId]: true } })
    try {
      var compressed = await compressHwPageImage(file)
      var data = await chunkedUpload(compressed, 'homework-answers')
      var filePath = String((data && data.filePath) || '')
      if (!filePath) throw new Error('no filePath')
      var probe = '[📷 صورة مرفقة: ' + filePath + ']'
      var marker = '\n' + probe + '\n'
      setHwAnswers(function (prev) {
        var a = { ...prev }
        var perHw = { ...(a[hwId] || {}) }
        pending.displayIdxs.forEach(function (didx: number) {
          var cur = perHw[didx]
          /* dedup — نفس الماركر ممنوع يتضاف لنفس السؤال مرتين */
          if (typeof cur === 'string' && cur.indexOf(probe) !== -1) return
          perHw[didx] = (typeof cur === 'string' ? cur : '') + marker
        })
        a[hwId] = perHw
        return a
      })
      toast.success('صورة الصفحة اترفعت ✅ اتضافت لـ ' + count + ' سؤال في الصفحة دي — كمّل وسلّم عادي')
    } catch (e) {
      toast.error('فشل رفع صورة الصفحة — حاول تاني')
    } finally {
      hwPagePhotoPending.current = null
      if (hwPagePhotoInputRef.current) hwPagePhotoInputRef.current.value = ''
      setHwPhotoBusy(function (prev) { return { ...prev, [hwId]: false } })
    }
  }

  /* ===== (2026-و40-w) أدوات عرض ورقة العمل في شاشات المراجعة =====
     - hwQuestionsById: أسئلة الواجب الكاملة (من الكاش أو من الـ JSON) — فيها table/figure
     - reviewTableVals: قيم الجدول من tableAnswers المحفوظة أو من نص الإجابة (fallback) */
  var hwQuestionsById = function(hwId: string): any[] {
    var cached = hwAllQuestions[hwId]
    if (Array.isArray(cached) && cached.length > 0) return cached
    var hwX = homework.find(function(h) { return h.id === hwId })
    if (!hwX) return []
    try {
      var pX = JSON.parse((hwX as any).questions || '[]')
      return Array.isArray(pX) ? pX : []
    } catch (e) { return [] }
  }
  var reviewTableVals = function(hwId: string, q: any, origIdx: number | undefined, answerText: string): string[][] | null {
    var t = q && q.table
    if (!t) return null
    if (typeof origIdx === 'number') {
      var stored = (hwTableAnswers[hwId] || {})[origIdx]
      if (stored && !tableValuesAreEmpty(stored)) return stored
    }
    return parseTableValuesFromText(String(answerText || ''), t)
  }

  if (homework.length === 0) return <EmptyState message="لا توجد واجبات حالياً" />

  // BLOCK SCREEN — homework already submitted, cannot re-enter, but show score + wrong answers
  if (blockedHwId) {
    var blockedHw = homework.find(function(h) { return h.id === blockedHwId })
    /* (2026-و40-w) أسئلة الواجب كاملة — عشان نجيب الجدول/الرسمة لكل سؤال */
    var bAllQs = hwQuestionsById(blockedHwId)
    var bScore = hwResults[blockedHwId]
    var bWrong = hwWrongQuestions[blockedHwId] || []
    /* (2026-و114) حالة المحاولات للواجب المفتوح — n=رقم المحاولة، autoSubmitted=التسليم التلقائي حصل */
    var bAtt = hwAttemptInfo[blockedHwId]
    var bAttNo = (bAtt && bAtt.attemptNo) || 1
    var bAutoDone = !!(bAtt && bAtt.autoSubmitted) || bAttNo >= 7
    // remaining homeworks: not yet submitted (excluding the blocked one)
    var bRemaining = homework.filter(function(h) { return h.id !== blockedHwId && !completedHwIds.has(h.id) })
    var bDone = homework.filter(function(h) { return h.id !== blockedHwId && completedHwIds.has(h.id) })
    return (
      <div className="space-y-4">
        {/* (2026-و114) شاشة المحاولات — بدل رسالة «ممنوع الإعادة» الصارمة:
            السابع/التلقائي = نتيجة نهائية، السادسة = زرار التسليم التلقائي،
            قبل السادسة = زرار حل المحاولة الجاية — وعرض النتيجة زي ما هو تحت */}
        <div className="flex flex-col items-center justify-center py-10 px-6 space-y-4">
          <div className={"h-20 w-20 rounded-full flex items-center justify-center " + (bAutoDone ? 'bg-emerald-500/10' : 'bg-red-500/10')}>
            {bAutoDone ? <CheckCircle2 className="h-12 w-12 text-emerald-500" /> : <X className="h-12 w-12 text-red-500" />}
          </div>
          <div className="text-center space-y-2">
            {bAutoDone ? (
              <>
                <h2 className="text-lg font-bold text-emerald-600">تم التسليم التلقائي ✅</h2>
                <p className="text-sm text-muted-foreground">خلصت المحاولات السبعة — دي نتيجتك النهائية</p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-red-600">تم تقديم هذا الواجب — المحاولة {bAttNo} من 7</h2>
                <p className="text-sm text-muted-foreground">{bAttNo === 6 ? 'فاضل محاولة واحدة بس — دي هتتسلم تلقائي من غير إعادة حل' : 'تقدر تعيد الحل — النتيجة النهائية أعلى محاولة بعد الخصم'}</p>
              </>
            )}
            {blockedHw && <p className="text-sm text-muted-foreground">{blockedHw.title}</p>}
          </div>
          {bAutoDone ? (
            <Button onClick={function() { onHwSubmitted(blockedHwId); setBlockedHwId(null) }} variant="outline">العودة إلى قائمة الواجبات</Button>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
              {bAttNo === 6 && (
                <Button onClick={function() { if (blockedHwId) submitHwAutoFinal(blockedHwId) }} disabled={hwAutoFinalBusy} className="bg-emerald-600 hover:bg-emerald-700 text-white h-11">
                  {hwAutoFinalBusy ? <span className="flex items-center gap-1.5"><Loader2 className="h-4 w-4 animate-spin" /> جاري التسليم التلقائي...</span> : 'المحاولة السابعة — هتتسلم تلقائي'}
                </Button>
              )}
              {bAttNo < 6 && (
                <Button onClick={function() { var id = blockedHwId; setBlockedHwId(null); if (id) setTimeout(function() { setExpandedHw(id) }, 50) }} variant="secondary" className="h-11">حل المحاولة الجاية</Button>
              )}
              <Button onClick={function() { onHwSubmitted(blockedHwId); setBlockedHwId(null) }} variant="outline">العودة إلى قائمة الواجبات</Button>
            </div>
          )}
          {!bAutoDone && bAttNo < 6 && (
            <p className="text-[11px] leading-relaxed text-muted-foreground bg-muted/50 border border-border/60 rounded-lg px-3 py-2 max-w-md text-center">
              النتيجة النهائية = أعلى محاولة بعد الخصم — المحاولتين الأولانيين من غير خصم، من التالتة خصم ٢ درجة، من الخامسة خصم ٤ درجات
            </p>
          )}
        </div>
        {/* Score + wrong answers */}
        {bScore && (
          <div className="mx-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              <div>
                <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400">تم تقديم الواجب بنجاح</p>
                <p className="text-xs text-muted-foreground">النتيجة: {bScore.score}/{bScore.maxScore}</p>
              </div>
            </div>
            {bWrong.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-sm font-semibold text-red-600">الإجابات الخاطئة ({bWrong.length}):</p>
                {bWrong.map(function(wq, wi) {
                  /* (2026-و40-w) الجدول/الرسمة بتاعة السؤال — مطابقة بالنص */
                  var bQMatch = bAllQs.find(function(qq: any) { return String(qq.question || qq.q || '') === String(wq.question || '') })
                  return (
                    <Card key={wi} className="border-red-200 dark:border-red-900/40">
                      <CardContent className="p-3 space-y-2">
                        <p className="text-sm font-medium whitespace-pre-wrap break-words" dir="ltr" style={{ textAlign: 'left' }}>{wi + 1}. <FractionText text={wq.question} /></p>
                        {bQMatch && bQMatch.table && (
                          <WorksheetTableReadonly table={bQMatch.table} values={reviewTableVals(blockedHwId, bQMatch, undefined, wq.studentAnswer)} />
                        )}
                        {bQMatch && bQMatch.figure && <WorksheetFigure figure={bQMatch.figure} />}
                        <div className="space-y-1">
                          <p className="text-xs text-red-600">إجابتك: <span dir="ltr"><FractionText text={wq.studentAnswer} /></span></p>
                          <p className="text-xs text-emerald-600">الإجابة الصحيحة: <span dir="ltr"><FractionText text={wq.correctAnswer} /></span></p>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
            {/* (2026-و25) مراجعة الأسئلة المقالية عند إعادة الفتح — كتابة التصحيح
                الخلفي (writingResults) بتوصل للطالب هنا: الدرجة + ملاحظة المصحح
                تحت كل سؤال، ولو لسه pending «بيتصحح دلوقتي…» مع تحديث خفيف */}
            {(function() {
              var bWriting = hwWritingAnswers[blockedHwId] || []
              var bPendingW = bWriting.some(function(wa) { return wa.gradingStatus === 'pending' })
              var showRefresh = bWriting.length === 0 || bPendingW
              return (
                <div className="mt-3 space-y-2">
                  {bWriting.length > 0 && (
                    <p className="text-sm font-semibold text-foreground">مراجعة الأسئلة المقالية:</p>
                  )}
                  {bWriting.map(function(wa: any, wi: number) {
                    var waPending = wa.gradingStatus === 'pending' || wa.needsGrading === true
                    return (
                      <Card key={'w' + wi} className={waPending ? 'border-amber-200 dark:border-amber-900/40' : wa.isCorrect ? 'border-emerald-200 dark:border-emerald-900/40' : 'border-red-200 dark:border-red-900/40'}>
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-start gap-2">
                            <span className={"shrink-0 mt-0.5 text-xs font-bold px-2 py-0.5 rounded-full " + (waPending ? 'bg-amber-500/10 text-amber-600' : wa.isCorrect ? 'bg-emerald-500/10 text-emerald-600' : ((wa.awardedPoints || 0) > 0 && (wa.answer || '').trim()) ? 'bg-amber-500/10 text-amber-600' : 'bg-red-500/10 text-red-600')}>
                              {/* (2026-و29) درجة جزئية → «جزئي» بدل غلط — رسالة أصدق للطالب */}
                              {waPending ? 'Pending' : wa.isCorrect ? 'Correct' : ((wa.awardedPoints || 0) > 0 && (wa.answer || '').trim()) ? 'جزئي' : ((wa.answer || '').trim() ? 'Wrong' : 'Empty')}
                            </span>
                            <p className="text-sm font-medium flex-1 whitespace-pre-wrap break-words" dir="auto">{wi + 1}. <FractionText text={wa.question} /></p>
                          </div>
                          {/* (2026-و40-w) جدول السؤال معبى + رسمته — عرض فقط */}
                          {(function() {
                            var bqw = bAllQs.find(function(qq: any) { return String(qq.question || qq.q || '') === String(wa.question || '') })
                            if (!bqw || (!bqw.table && !bqw.figure)) return null
                            return (
                              <div>
                                {bqw.table && <WorksheetTableReadonly table={bqw.table} values={reviewTableVals(blockedHwId, bqw, typeof wa.origIdx === 'number' ? wa.origIdx : undefined, wa.answer || '')} />}
                                {bqw.figure && <WorksheetFigure figure={bqw.figure} />}
                              </div>
                            )
                          })()}
                          {/* (2026-و30) طلب المستر: «الملاحظات بتاعة الـ AI تبقى هي التانية» —
                              الملاحظة بعد السؤال مباشرة قبل إجابتك والإجابة الصحيحة */}
                          {!waPending && (wa.aiFeedback || wa.feedback) && (
                            <div className={'p-3 rounded-xl border-2 ' + (wa.isCorrect ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-400 dark:border-emerald-700' : 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-800')}>
                              <p className={'text-xs font-bold mb-1 flex items-center gap-1.5 ' + (wa.isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400')}>
                                <span>📝</span> ملاحظة المصحح الذكي:
                              </p>
                              <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words"><BidiText text={wa.aiFeedback || wa.feedback} /></p>
                            </div>
                          )}
                          <div className="space-y-1">
                            <p className="text-xs text-foreground whitespace-pre-wrap break-words" dir="auto">إجابتك: <FractionText text={wa.answer || '(فارغ)'} /></p>
                            {wa.modelAnswer && (
                              <p className="text-xs text-emerald-600 whitespace-pre-wrap break-words" dir="auto">الإجابة الصحيحة: <FractionText text={wa.modelAnswer} /></p>
                            )}
                            {!waPending && (
                              <div className="mt-2 text-[10px] font-semibold text-muted-foreground">الدرجة: {wa.awardedPoints}/{wa.maxPoints || wa.points}</div>
                            )}
                            {waPending && (
                              <div className="mt-2 p-2 rounded bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 flex items-center gap-2">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600 shrink-0" />
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">بيتصحح دلوقتي… النتيجة هتظهر هنا تلقائيًا</p>
                              </div>
                            )}
                            {/* (2026-و30) الملاحظة اتنقلت لفوق — بقت تاني عنصر في الكارت بعد السؤال */}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                  {showRefresh && (
                    <button
                      onClick={function() { refreshHwReview(blockedHwId) }}
                      disabled={hwReviewRefreshing}
                      className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 disabled:opacity-60"
                    >
                      {hwReviewRefreshing ? <Loader2 className="h-3 w-3 animate-spin" /> : <span>🔄</span>} تحديث نتيجة التصحيح
                    </button>
                  )}
                </div>
              )
            })()}
            {/* أحسنت ONLY when the student got the FULL final grade (score === maxScore) */}
            {(function() {
              var bWriting = hwWritingAnswers[blockedHwId] || []
              var bWritingBad = bWriting.some(function(wa) { return wa.isCorrect === false && wa.answer && String(wa.answer).trim() })
              var bPending = bWriting.some(function(wa) { return wa.gradingStatus === 'pending' })
              var bFull = !!bScore && bScore.score === bScore.maxScore
              return bWrong.length === 0 && !bWritingBad && !bPending && bFull
            })() && (
              <p className="mt-3 text-sm text-emerald-600 font-medium">أحسنت يا بطل! 🎉 جميع الإجابات صحيحة والدرجة النهائية كاملة</p>
            )}
            {bWrong.length === 0 && (function() {
              var bWriting = hwWritingAnswers[blockedHwId] || []
              var bWritingBad = bWriting.some(function(wa) { return wa.isCorrect === false && wa.answer && String(wa.answer).trim() })
              var bPending = bWriting.some(function(wa) { return wa.gradingStatus === 'pending' })
              var bFull = !!bScore && bScore.score === bScore.maxScore
              return !bWritingBad && !bFull && bPending
            })() && (
              <p className="mt-3 text-sm text-amber-600 font-medium flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> لسه في أسئلة مقالية بتتصحح بالذكاء الاصطناعي — النتيجة النهائية هتتحدث تلقائياً</p>
            )}
          </div>
        )}

        {/* OTHER HOMEWORKS — quick navigation */}
        <div className="mx-4 mt-2 space-y-3">
          {bRemaining.length > 0 && (
            <Card className="border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-900/10">
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <ListTodo className="h-4 w-4 text-emerald-600" />
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">واجبات جديدة لم تبدأها ({bRemaining.length})</p>
                </div>
                <div className="space-y-1.5">
                  {bRemaining.map(function(hw) {
                    var qCount = 0
                    try { if ((hw as any).questions) qCount = JSON.parse((hw as any).questions).length } catch {}
                    return (
                      <button
                        key={hw.id}
                        onClick={function() { setBlockedHwId(null); setTimeout(function() { setExpandedHw(hw.id) }, 50) }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-white/5 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors text-right"
                      >
                        <ClipboardList className="h-4 w-4 text-emerald-500 shrink-0" />
                        <div className="flex-1 min-w-0 text-right">
                          <p className="text-xs font-medium truncate">{hw.title}</p>
                          {qCount > 0 && <p className="text-[10px] text-muted-foreground">{qCount} سؤال</p>}
                        </div>
                        <ChevronLeft className="h-3 w-3 text-muted-foreground shrink-0" />
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}
          {bRemaining.length === 0 && bDone.length === 0 && (
            <div className="text-center py-6 px-4">
              <ClipboardList className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">لا توجد واجبات أخرى حالياً</p>
              <p className="text-xs text-muted-foreground/70 mt-1">انتظر إضافة المستر لواجبات جديدة</p>
            </div>
          )}
          {bDone.length > 0 && (
            <Card className="border-muted">
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <p className="text-sm font-bold text-muted-foreground">واجبات مُسلمة ({bDone.length})</p>
                </div>
                <div className="space-y-1.5">
                  {bDone.map(function(hw) {
                    var dScore = hwResults[hw.id]
                    return (
                      <button
                        key={hw.id}
                        onClick={function() { openHwReview(hw.id) }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors text-right"
                      >
                        <ClipboardList className="h-4 w-4 text-emerald-500 shrink-0" />
                        <div className="flex-1 min-w-0 text-right">
                          <p className="text-xs font-medium truncate">{hw.title}</p>
                          {dScore && <p className="text-[10px] text-muted-foreground">النتيجة: {dScore.score}/{dScore.maxScore}</p>}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    )
  }

  // SUCCESS SCREEN — just submitted, show score + ALL questions review (in display order)
  if (hwSubmitted && submittedHwId) {
    var sScore = hwResults[submittedHwId]
    var sWrong = hwWrongQuestions[submittedHwId] || []
    var sDisplayQuestions = hwDisplayQuestions[submittedHwId] || hwAllQuestions[submittedHwId] || []
    var sWritingAnswers = hwWritingAnswers[submittedHwId] || []
    // remaining homeworks: not yet submitted (excluding just-submitted)
    var sRemaining = homework.filter(function(h) { return h.id !== submittedHwId && !completedHwIds.has(h.id) })
    var sDone = homework.filter(function(h) { return h.id !== submittedHwId && completedHwIds.has(h.id) })
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center justify-center py-10 px-6 space-y-4">
          <div className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-lg font-bold text-emerald-600">تم تقديم الواجب بنجاح</h2>
          </div>
          <Button onClick={function() {
            setHwSubmitted(false); setSubmittedHwId(null); setExpandedHw(null)
          }} className="mt-2">العودة إلى قائمة الواجبات</Button>
        </div>
        {/* Score */}
        {sScore && (
          <div className="mx-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              <div>
                <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400">النتيجة: {sScore.score}/{sScore.maxScore}</p>
              </div>
            </div>
          </div>
        )}
        {/* All Questions Review - in the same order the student saw */}
        {sDisplayQuestions.length > 0 && (
          <div className="mx-4 space-y-3">
            <p className="text-sm font-semibold text-foreground">مراجعة الأسئلة:</p>
            {sDisplayQuestions.map(function(q: any, di: number) {
              var qType = isWritingQuestion(q) ? 'writing' : 'mcq'
              /* (2026-و32) المطابقة بالفهرس الأصلي بدل نص السؤال — نقلًا من جينيوس:
                 نصين متطابقين كانوا بيخليوا السؤال اللي اتحل صح ياخد حكم السؤال الغلط
                 («بحل صح وبيظهرلي غلط»). النص فضل احتياط للنتايج القديمة */
              var sDisplayMap = hwDisplayMap[submittedHwId] || []
              var origIdxForDi = sDisplayMap[di] !== undefined ? sDisplayMap[di] : di
              var isWrong = sWrong.some(function(w: any) { return (typeof w.origIdx === 'number' ? w.origIdx === origIdxForDi : false) || (w.origIdx === undefined && w.question === (q.question || q.q)) })
              var wrongQ = sWrong.find(function(w: any) { return (typeof w.origIdx === 'number' ? w.origIdx === origIdxForDi : false) || (w.origIdx === undefined && w.question === (q.question || q.q)) })
              /* (2026-و33) تطبيع مفتاح الإجابة بنفس دالة السيرفر بالظبط (المكتبة المشتركة) —
                 الكود القديم typeof q.correct === 'number' ? q.correct : 0 كان بيرجع 0 (=A)
                 لأي مفتاح مخزن نص "2" أو حرف "B" — فالطالب اللي بحل صح كان بيلاقي
                 كارت «إجابتك صحيحة» واريله حرف إجابة غلط — ده كان باقي من شكوى
                 «بحل صح وبيظهرلي غلط» في الشوز/الاختيارات حتى بعد إصلاح السيرفر في و32 */
              var correctIdx = normalizeCorrectKey(q, qType === 'mcq' && Array.isArray(q.options) ? q.options : [])
              if (correctIdx < 0) correctIdx = 0
              var correctAnswer = qType === 'mcq' && Array.isArray(q.options) ? (String.fromCharCode(65 + correctIdx) + ') ' + q.options[correctIdx]) : ''
              // For writing: find matching writing answer (بالـ origIdx — و32)
              var writingAns = sWritingAnswers.find(function(wa: any) { return (typeof wa.origIdx === 'number' ? wa.origIdx === origIdxForDi : false) || (wa.origIdx === undefined && wa.question === (q.question || q.q)) })
              var writingIsCorrect = writingAns && writingAns.isCorrect === true
              var writingIsWrong = writingAns && writingAns.isCorrect === false && writingAns.answer && writingAns.answer.trim()
              return (
                <Card key={di} className={qType === 'writing' ? (writingIsWrong ? 'border-red-200 dark:border-red-900/40' : writingIsCorrect ? 'border-emerald-200 dark:border-emerald-900/40' : 'border-amber-200 dark:border-amber-900/40') : isWrong ? 'border-red-200 dark:border-red-900/40' : 'border-emerald-200 dark:border-emerald-900/40'}>
                  <CardContent className="p-3 space-y-2" dir="ltr">
                    <div className="flex items-start gap-2">
                      <span className={"shrink-0 mt-0.5 text-xs font-bold px-2 py-0.5 rounded-full " + (
                        qType === 'writing'
                          ? (writingIsCorrect ? 'bg-emerald-500/10 text-emerald-600' : writingIsWrong ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600')
                          : isWrong ? (wrongQ && wrongQ.studentAnswer === 'لم يتم الإجابة' ? 'bg-gray-500/10 text-gray-600' : 'bg-red-500/10 text-red-600') : 'bg-emerald-500/10 text-emerald-600'
                      )}>
                        {qType === 'writing'
                          ? (writingIsCorrect ? 'Correct' : writingIsWrong ? 'Wrong' : (!writingAns || !writingAns.answer || !writingAns.answer.trim() ? 'Empty' : 'Pending'))
                          : isWrong ? (wrongQ && wrongQ.studentAnswer === 'لم يتم الإجابة' ? 'Empty' : 'Wrong') : 'Correct'}
                      </span>
                      <p className="text-sm font-medium flex-1 whitespace-pre-wrap break-words" style={{ textAlign: 'left' }}>{di + 1}. <FractionText text={q.question || q.q} /></p>
                    </div>
                    {/* (2026-و40-w) جدول السؤال معبى بقيم الطالب + رسمته — عرض فقط */}
                    {q.table && (function() {
                      var tvals = reviewTableVals(submittedHwId, q, origIdxForDi, (writingAns && writingAns.answer) || (wrongQ && wrongQ.studentAnswer) || '')
                      return <div className="pl-8"><WorksheetTableReadonly table={q.table} values={tvals} /></div>
                    })()}
                    {q.figure && <div className="pl-8"><WorksheetFigure figure={q.figure} /></div>}
                    {/* (2026-و30) طلب المستر: «الملاحظات بتاعة الـ AI تبقى هي التانية» —
                        الملاحظة بقت **تاني عنصر في الكارت** بعد السؤال مباشرة (كانت آخر حاجة)،
                        وبتتكتب بالمصري العامي من برومبت المصحح نفسه */}
                    {qType !== 'mcq' && writingAns && (writingAns.aiFeedback || writingAns.feedback) && writingAns.gradingStatus !== 'pending' && (
                      <div className="pl-8">
                        <div className={'p-3 rounded-xl border-2 ' + (writingAns.isCorrect === true ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-400 dark:border-emerald-700' : writingAns.isCorrect === false ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-800' : 'bg-muted/40 border-border')}>
                          <p className={'text-xs font-bold mb-1 flex items-center gap-1.5 ' + (writingAns.isCorrect === true ? 'text-emerald-700 dark:text-emerald-400' : writingAns.isCorrect === false ? 'text-red-700 dark:text-red-400' : 'text-foreground')}>
                            <span>📝</span> ملاحظة المصحح الذكي:
                          </p>
                          <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words" style={{ textAlign: 'right' }}><BidiText text={writingAns.aiFeedback || writingAns.feedback} /></p>
                        </div>
                      </div>
                    )}
                    {qType === 'mcq' ? (
                      <div className="space-y-1 pl-8" dir="ltr">
                        {wrongQ && wrongQ.studentAnswer === 'لم يتم الإجابة' && (
                          <>
                            <p className="text-xs text-gray-500">Your answer: (not answered)</p>
                            {correctAnswer && (
                              <p className="text-xs text-emerald-600">Correct answer: <span dir="ltr">{correctAnswer}</span></p>
                            )}
                          </>
                        )}
                        {wrongQ && wrongQ.studentAnswer !== 'لم يتم الإجابة' && (
                          <>
                            <p className="text-xs text-red-600">Your answer: <span dir="ltr">{wrongQ.studentAnswer}</span></p>
                            <p className="text-xs text-emerald-600">Correct answer: <span dir="ltr">{wrongQ.correctAnswer}</span></p>
                          </>
                        )}
                        {!wrongQ && correctAnswer && (
                          <p className="text-xs text-emerald-600">Your answer is correct: <span dir="ltr">{correctAnswer}</span></p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1 pl-8" dir="ltr">
                        {writingAns && (
                          <div className="space-y-1 p-2 rounded-md bg-muted/30 border border-border/30">
                            <p className="text-xs text-foreground whitespace-pre-wrap break-words" dir="ltr">Your answer: <FractionText text={writingAns.answer || '(empty)'} /></p>
                            {/* Image preview */}
                            {(function() {
                              var m = (writingAns.answer || '').match(/\[📷\s*صورة\s*مرفقة:\s*([^\]]+?)\]/)
                              if (m && m[1]) {
                                var path = m[1].trim().replace(/^["']|["']$/g, '')
                                return (
                                  <div className="mt-1">
                                    <p className="text-[10px] font-semibold text-muted-foreground mb-0.5">📷 الصورة المرفقة:</p>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={path}
                                      alt="Your answer image"
                                      className="max-w-[200px] max-h-[150px] rounded-md border border-border/50 object-contain"
                                      onError={function(e) { var t = e.currentTarget as HTMLImageElement; if (t.parentElement) t.parentElement.style.display = 'none' }}
                                    />
                                  </div>
                                )
                              }
                              return null
                            })()}
                            {/* PENDING: background AI grading in progress */}
                            {writingAns.gradingStatus === 'pending' && (
                              <div className="mt-2 p-2 rounded bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 flex items-center gap-2">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600 shrink-0" />
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">بيتصحح دلوقتي… النتيجة هتظهر هنا تلقائيًا</p>
                              </div>
                            )}
                            {/* AI extracted answer from image */}
                            {writingAns.aiExtractedAnswer && (
                              <div className="mt-2 p-2 rounded bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900/40">
                                <p className="text-[10px] font-bold text-blue-700 dark:text-blue-400 mb-1">🤖 AI قرأ إجابتك من الصورة:</p>
                                <p className="text-xs text-foreground whitespace-pre-wrap break-words" dir="ltr"><FractionText text={writingAns.aiExtractedAnswer} /></p>
                              </div>
                            )}
                            {writingAns.modelAnswer && (
                              <p className="text-xs text-emerald-600 whitespace-pre-wrap break-words" dir="ltr">Correct answer: <FractionText text={writingAns.modelAnswer} /></p>
                            )}
                            {writingAns.awardedPoints !== undefined && (
                              <p className="text-[10px] font-semibold text-muted-foreground">Score: {writingAns.awardedPoints}/{writingAns.maxPoints || writingAns.points}</p>
                            )}
                            {/* (2026-و30) الملاحظة اتنقلت لفوق — بقت تاني عنصر في الكارت بعد السؤال */}
                          </div>
                        )}
                        {!writingAns && (
                          <>
                            <p className="text-xs text-gray-500">Your answer: (empty - not answered)</p>
                            {q.modelAnswer && (
                              <p className="text-xs text-emerald-600 whitespace-pre-wrap break-words" dir="ltr">Correct answer: <FractionText text={q.modelAnswer} /></p>
                            )}
                          </>
                        )}
                      </div>
                    )}
                    {/* (2026-و33) ملاحظة المصحح الذكي تحت سؤال الاختياري (الشوز) الغلط —
                        شرح بالمصري ليه الإجابة الصح هي الصح وإيه الغلط اللي حصل (طلب المستر) */}
                    {qType === 'mcq' && wrongQ && (function() {
                      var nk = submittedHwId + '|' + (typeof wrongQ.origIdx === 'number' ? 'i' + wrongQ.origIdx : 'q' + String(wrongQ.question || '').slice(0, 80))
                      var nt = hwMcqNotes[nk] || ''
                      if (nt) return (
                        <div className="pl-8 mt-1">
                          <div className="p-2.5 rounded-xl border-2 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700">
                            <p className="text-xs font-bold mb-1 text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5"><span>🤖</span> ملاحظة المصحح الذكي — ليه الإجابة دي:</p>
                            <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words"><BidiText text={nt} /></p>
                          </div>
                        </div>
                      )
                      if (hwMcqNotesLoading) return (
                        <div className="pl-8 mt-1">
                          <div className="p-2.5 rounded-xl border bg-muted/40 border-border flex items-center gap-2">
                            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground shrink-0" />
                            <p className="text-xs text-muted-foreground">المصحح الذكي بيجهزلك شرح ليه الإجابة دي هي الصح…</p>
                          </div>
                        </div>
                      )
                      return null
                    })()}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
        {/* أحسنت ONLY when the student got the FULL final grade (score === maxScore) */}
        {(function() {
          var sWritingBad = sWritingAnswers.some(function(wa) { return wa.isCorrect === false && wa.answer && String(wa.answer).trim() })
          var sPending = sWritingAnswers.some(function(wa) { return wa.gradingStatus === 'pending' })
          var sFull = !!sScore && sScore.score === sScore.maxScore
          return sDisplayQuestions.length === 0 && sWrong.length === 0 && !sWritingBad && !sPending && sFull
        })() && (
          <p className="mx-4 text-sm text-emerald-600 font-medium">أحسنت يا بطل! 🎉 جميع الإجابات صحيحة والدرجة النهائية كاملة</p>
        )}
        {sDisplayQuestions.length === 0 && sWrong.length === 0 && sWritingAnswers.some(function(wa) { return wa.gradingStatus === 'pending' }) && (
          <p className="mx-4 text-sm text-amber-600 font-medium flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> لسه في أسئلة مقالية بتتصحح بالذكاء الاصطناعي — النتيجة النهائية هتتحدث تلقائياً</p>
        )}

        {/* OTHER HOMEWORKS — quick navigation after submission */}
        <div className="mx-4 mt-4 space-y-3">
          {sRemaining.length > 0 && (
            <Card className="border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-900/10">
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <ListTodo className="h-4 w-4 text-emerald-600" />
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">واجبات جديدة لم تبدأها ({sRemaining.length})</p>
                </div>
                <div className="space-y-1.5">
                  {sRemaining.map(function(hw) {
                    var qCount = 0
                    try { if ((hw as any).questions) qCount = JSON.parse((hw as any).questions).length } catch {}
                    return (
                      <button
                        key={hw.id}
                        onClick={function() { setHwSubmitted(false); setSubmittedHwId(null); setTimeout(function() { setExpandedHw(hw.id) }, 50) }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-white/5 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors text-right"
                      >
                        <ClipboardList className="h-4 w-4 text-emerald-500 shrink-0" />
                        <div className="flex-1 min-w-0 text-right">
                          <p className="text-xs font-medium truncate">{hw.title}</p>
                          {qCount > 0 && <p className="text-[10px] text-muted-foreground">{qCount} سؤال</p>}
                        </div>
                        <ChevronLeft className="h-3 w-3 text-muted-foreground shrink-0" />
                      </button>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}
          {sRemaining.length === 0 && sDone.length === 0 && (
            <div className="text-center py-6 px-4">
              <ClipboardList className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">لا توجد واجبات أخرى حالياً</p>
              <p className="text-xs text-muted-foreground/70 mt-1">انتظر إضافة المستر لواجبات جديدة</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Split homework into new and done — (2026-و114) بوعي المحاولات:
  // واجب سلّم ومازال عنده محاولات (أقل من 7 ومن غير تسليم تلقائي) يفضل في «جديد»
  // عشان الطالب يقدر يكمّل محاولاته — اللي اتفضل فعلا بس يدخل «واجبات مُسلمة»
  var hwHasAttemptsLeft = function(hwId: string) {
    var ai = hwAttemptInfo[hwId]
    if (!ai) return !completedHwIds.has(hwId)
    return !ai.autoSubmitted && ai.attemptNo < 7
  }
  var newHomework = homework.filter(function(hw) { return hwHasAttemptsLeft(hw.id) })
  var doneHomework = homework.filter(function(hw) { return !hwHasAttemptsLeft(hw.id) })

  return (
    <div className="space-y-4">
      {/* NEW HOMEWORK SECTION — prominently highlighted */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ListTodo className="h-5 w-5 text-emerald-600" />
          <h2 className="font-bold text-sm text-emerald-700 dark:text-emerald-400">
            {newHomework.length > 0
              ? 'واجبات جديدة (' + newHomework.length + ')'
              : 'لا توجد واجبات جديدة'}
          </h2>
        </div>
        {newHomework.length === 0 && (
          <Card className="border-dashed border-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-900/5">
            <CardContent className="p-6 text-center">
              <ClipboardList className="h-10 w-10 text-emerald-500/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-muted-foreground">خلصت كل الواجبات المتاحة!</p>
              <p className="text-xs text-muted-foreground/70 mt-1">انتظر إضافة المستر لواجبات جديدة، أو راجع واجباتك المسلمة تحت.</p>
            </CardContent>
          </Card>
        )}
        {newHomework.map((hw) => {
        var allQuestions = (hw as any).questions ? JSON.parse((hw as any).questions) : []
        var hasQuestions = Array.isArray(allQuestions) && allQuestions.length > 0

        // Separate MCQ from writing questions
        var mcqQuestions: any[] = []
        var writingQuestions: any[] = []
        if (hasQuestions) {
          allQuestions.forEach(function(q: any) {
            /* (و45) الحكم الموحد — سؤال له اختيارات (نص أو صور/رسومات في
               optionFigures) = اختياري دايمًا. الحقائق القديمة (type/كله N/A)
               جوه isWritingQuestion نفسها — ممنوع أي override بعدها عشان
               سؤال اختياراته صور ما يتحولش مقالي تاني. */
            var isWriting = isWritingQuestion(q)
            if (isWriting) {
              writingQuestions.push(q)
            } else {
              mcqQuestions.push(q)
            }
          })
        }
        var hasMCQ = mcqQuestions.length > 0
        var hasWriting = writingQuestions.length > 0
        var isExpanded = expandedHw === hw.id
        var isSubmitted = completedHwIds.has(hw.id)
        /* (2026-و114) إعادة المحاولة: سلّم قبل كده ومازال عنده محاولات — شاشة الحل بتفتح تاني */
        var hwAtt = hwAttemptInfo[hw.id]
        var isHwReattempt = !!hwAtt && !hwAtt.autoSubmitted && hwAtt.attemptNo < 7
        var hwNextAttempt = (hwAtt ? hwAtt.attemptNo : 0) + 1
        // مقفول بالتسلسل؟ الواجب اللي قبله لسه متسلمش (زي الفيديوهات — طلب المستر)
        var isHwSeqLocked = hwLockMap[hw.id] === true
        var prevHwId = hwPrevMap[hw.id]
        var prevHwTitle = prevHwId ? ((homework.find(function(x) { return x.id === prevHwId }) || ({} as any)).title || '') : ''
        var myAnswers = hwAnswers[hw.id] || {}
        var existingResult = hwResults[hw.id]

        // Use cached shuffle if available, otherwise create new
        var mcqShuffle: number[] = []
        var writingShuffle: number[] = []
        var cachedMap = hwShuffleMaps.current[hw.id]
        if (cachedMap && cachedMap.length === allQuestions.length) {
          // Rebuild display arrays from cached map
          var mcqOrigIdx: number[] = []
          var writingOrigIdx: number[] = []
          allQuestions.forEach(function(q: any, i: number) {
            var isW = isWritingQuestion(q)
            if (isW) writingOrigIdx.push(i)
            else mcqOrigIdx.push(i)
          })
          // Rebuild mcqShuffle and writingShuffle from cached map
          var cachedMcq: number[] = []
          var cachedWriting: number[] = []
          cachedMap.forEach(function(origIdx: number, displayIdx: number) {
            if (displayIdx < mcqOrigIdx.length) {
              cachedMcq.push(mcqOrigIdx.indexOf(origIdx))
            } else {
              cachedWriting.push(writingOrigIdx.indexOf(origIdx))
            }
          })
          mcqShuffle = cachedMcq.filter(function(i: number) { return i >= 0 })
          writingShuffle = cachedWriting.filter(function(i: number) { return i >= 0 })
          if (mcqShuffle.length === 0) mcqShuffle = mcqQuestions.map(function(_, i) { return i })
          if (writingShuffle.length === 0) writingShuffle = writingQuestions.map(function(_, i) { return i })
        } else {
          // Create new shuffle
          mcqShuffle = mcqQuestions.map(function(_, i) { return i })
          for (var si = mcqShuffle.length - 1; si > 0; si--) {
            var sj = Math.floor(Math.random() * (si + 1))
            var st = mcqShuffle[si]; mcqShuffle[si] = mcqShuffle[sj]; mcqShuffle[sj] = st
          }
          writingShuffle = writingQuestions.map(function(_, i) { return i })
          for (var wi = writingShuffle.length - 1; wi > 0; wi--) {
            var wj = Math.floor(Math.random() * (wi + 1))
            var wt = writingShuffle[wi]; writingShuffle[wi] = writingShuffle[wj]; writingShuffle[wj] = wt
          }
          // Build combined map
          var mcqOriginalIndices: number[] = []
          var writingOriginalIndices: number[] = []
          allQuestions.forEach(function(q: any, i: number) {
            var isW = isWritingQuestion(q)
            if (isW) writingOriginalIndices.push(i)
            else mcqOriginalIndices.push(i)
          })
          var combinedMap: number[] = []
          mcqShuffle.forEach(function(shuffleIdx: number) {
            combinedMap.push(mcqOriginalIndices[shuffleIdx])
          })
          writingShuffle.forEach(function(shuffleIdx: number) {
            combinedMap.push(writingOriginalIndices[shuffleIdx])
          })
          hwShuffleMaps.current[hw.id] = combinedMap
        }

        // Build display questions: MCQ first (shuffled), then writing (shuffled)
        var displayMcq = mcqShuffle.length > 0 ? mcqShuffle.map(function(oi: number) { return mcqQuestions[oi] }) : mcqQuestions
        var displayWriting = writingShuffle.length > 0 ? writingShuffle.map(function(oi: number) { return writingQuestions[oi] }) : writingQuestions
        var displayQuestions = [...displayMcq, ...displayWriting]
        // shuffleMap for submit: maps display index → original index
        var shuffleMap = hwShuffleMaps.current[hw.id] || allQuestions.map(function(_: any, i: number) { return i })

        /* (2026-و40-w) ورقة العمل: أسئلة فيها جدول/رسمة/صفحة مصدر → عرض بالترتيب
           الأصلي مجمّع حسب صفحة المصدر (من غير خلط — الخلط بيكسر تجميع الصفحات)
           والإجابات بتتخزن بفهرس أصلي مباشر (displayIdx = origIdx) */
        var isWorksheet = isWorksheetQuestionSet(allQuestions)
        if (isWorksheet) {
          shuffleMap = allQuestions.map(function(_: any, i: number) { return i })
          hwShuffleMaps.current[hw.id] = shuffleMap
        }
        var hwTableMap = (isWorksheet && hwTableAnswers[hw.id]) || {}
        /* (2026-ت5) صفحات المصدر — أزرار «تصوير الصفحة كاملة» لما الأسئلة موزعة على أكتر من صفحة */
        var hwPageGroups = groupWorksheetPages(allQuestions)
        var hwMultiPage = hasMultiPages(hwPageGroups)
        /* (2026-و40-w2) عدّاد التسليم بيتحسب معاه أسئلة الجداول المعباية حتى لو
           صندوق النص فاضي — الطالب يشوف (2/2) مش (1/2) وهو مالي الجدول */
        var hwAnsweredSet = new Set(Object.keys(myAnswers))
        if (isWorksheet) {
          allQuestions.forEach(function(q: any, i: number) {
            if (q && q.table && hwTableMap[i] && !tableValuesAreEmpty(hwTableMap[i])) hwAnsweredSet.add(String(i))
          })
        }

        return (
          <Card key={hw.id} className={isHwSeqLocked ? 'border-red-500/30 opacity-90' : isSubmitted ? 'border-emerald-500/30' : hasQuestions ? 'cursor-pointer' : ''}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3" onClick={hasQuestions ? function() {
                if (isHwSeqLocked) { toast.error('الواجب ده هيتفتح أول ما تسلّم الواجب اللي قبله — سلّم الواجب اللي قبله الأول', { duration: 6000 }); return }
                if (isSubmitted) { openHwReview(hw.id); return }
                /* (2026-و111) حكم السيرفر قبل فتح الحل — شكوى المستر: الطلاب
                   «بيحلوا الواجب وبعد كده يسلموه ويدخلوا يلاقيه يقول لهم يعملوه
                   من الأول». اللستة المحلية ممكن تفوّت تسليم قديم (سباق/خطأ شبكة)
                   فبنسأل السيرفر مباشرة قبل ما نفتح الحل — لو سلّمه فعلًا نفتح
                   شاشة المراجعة بالنتيجة فورًا بدل ما يعيد حل الواجب كله ويترفض
                   عند التسليم. فشل الشبكة → معاودة مرة → بعدها فتح عادي (التسليم
                   على السيرفر محمي بـ alreadySubmitted على أي حال). */
                ;(async function() {
                  var checkData: any = null
                  for (var hwAttempt = 0; hwAttempt < 2; hwAttempt++) {
                    try {
                      var hwChkRes = await fetch('/api/homework-results?studentId=' + encodeURIComponent(studentId) + '&homeworkId=' + encodeURIComponent(hw.id))
                      var hwChkData = await hwChkRes.json()
                      if (hwChkData && Array.isArray(hwChkData.results)) { checkData = hwChkData; break }
                    } catch (e) {}
                    if (hwAttempt === 0) { try { await new Promise(function(r) { setTimeout(r, 1200) }) } catch (e) {} }
                  }
                  if (checkData && checkData.results && checkData.results.length > 0) {
                    var hwChkRow = checkData.results[0]
                    setHwResults(function(prev) { return { ...prev, [hw.id]: { score: Number(hwChkRow.score) || 0, maxScore: Number(hwChkRow.maxScore) || 100, resultId: hwChkRow.id } } })
                    onHwSubmitted(hw.id)
                    openHwReview(hw.id)
                    return
                  }
                  setExpandedHw(isExpanded ? null : hw.id)
                })()
              } : undefined}>
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className={"h-9 w-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 " + (isHwSeqLocked ? 'bg-red-500/10' : isSubmitted ? 'bg-emerald-500/10' : hasQuestions ? 'bg-emerald-500/10' : 'bg-blue-500/10')}>
                    {isHwSeqLocked ? <Lock className="h-4 w-4 text-red-500" /> : <ClipboardList className={"h-4 w-4 " + (isSubmitted ? 'text-emerald-500' : hasQuestions ? 'text-emerald-500' : 'text-blue-500')} />}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-semibold text-sm">{hw.title}</h3>
                    {isHwSeqLocked && (
                      <p className="text-[11px] text-red-500 font-bold leading-relaxed">
                        🔒 الواجب ده هيتفتح أول ما تسلّم الواجب اللي قبله{prevHwTitle ? ' — "' + prevHwTitle + '"' : ''}
                      </p>
                    )}
                    {hw.content && <p className="text-xs text-muted-foreground line-clamp-2">{hw.content}</p>}
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[10px] text-muted-foreground">{new Date(hw.createdAt).toLocaleDateString('ar-EG')}</p>
                      {hasMCQ && <Badge variant="outline" className="text-[10px] border-blue-500/40 text-blue-600">{mcqQuestions.length} اختيارات</Badge>}
                      {hasWriting && <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600">{writingQuestions.length} مقالي</Badge>}
                      {!hasMCQ && !hasWriting && hasQuestions && <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-600">{allQuestions.length} سؤال</Badge>}
                      {isHwSeqLocked && <Badge className="text-[10px] bg-red-500 text-white gap-0.5"><Lock className="h-2.5 w-2.5" /> مقفول</Badge>}
                      {isSubmitted && existingResult && <Badge className="text-[10px] bg-emerald-500 text-white">النتيجة: {existingResult.score}/{existingResult.maxScore}</Badge>}
                      {isSubmitted && !existingResult && <Badge className="text-[10px] bg-emerald-500 text-white">تم التسليم</Badge>}
                      {/* (2026-و114) بادج المحاولة — التسليم التلقائي بياخد بادجه الخاص */}
                      {isSubmitted && (function() {
                        var ai = hwAttemptInfo[hw.id]
                        if (!ai) return null
                        if (ai.autoSubmitted) return <Badge className="text-[10px] bg-emerald-600 text-white gap-0.5">تم التسليم التلقائي ✅</Badge>
                        return <Badge variant="outline" className="text-[10px] border-sky-500/40 text-sky-600">المحاولة {ai.attemptNo} من 7</Badge>
                      })()}
                    </div>
                  </div>
                </div>
                {hw.filePath && !hasQuestions && <FileAttachment filePath={hw.filePath} fileType={hw.fileType} />}
                {hasQuestions && !isHwSeqLocked && <ChevronLeft className={"h-4 w-4 text-muted-foreground transition-transform shrink-0 mt-1 " + (isExpanded ? 'rotate-90' : '')} />}
              </div>

              {/* (2026-و37) استكمال واجب من مسودة محفوظة بعد reload */}
              {!isExpanded && hasQuestions && !isSubmitted && !isHwSeqLocked && hwDrafts[hw.id] && (
                <div className="mt-2">
                  <Button size="sm" variant="outline" className="h-8 border-primary/40 text-primary" title={hwDrafts[hw.id].savedAt ? 'آخر حفظ تلقائي: ' + new Date(hwDrafts[hw.id].savedAt).toLocaleString('ar-EG') : ''} onClick={function () { restoreHwDraft(hw) }}>
                    كمّل من حيث وقفت
                  </Button>
                </div>
              )}

              {/* ACTIVE HOMEWORK - not yet submitted (أو لسه عنده محاولات — و114) */}
              {isExpanded && hasQuestions && !isHwSeqLocked && (!isSubmitted || isHwReattempt) && (
                <div className="mt-4 pt-4 border-t space-y-4">
                  {/* (2026-و115) إنبوت مخفي لصورة صفحة كاملة — بيتفتح من زرار «📷 صور صفحة» */}
                  <input ref={hwPagePhotoInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={function(e) { var f = e.target && e.target.files ? e.target.files[0] : null; handleHwPagePhotoFile(f || null) }} />
                  {/* ===== (2026-و40-w) ورقة العمل: صفحات المصدر مجمعة — بادج دائري
                      + جدول يكتب فيه الطالب + رسمة السؤال — زي الورقة بالظبط ===== */}
                  {isWorksheet ? (
                    <div className="space-y-4" dir="rtl">
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">📝 ورقة عمل — اكتب جوه الجداول وخانات الإجابة تحت كل سؤال</p>
                      {hwPageGroups.map(function(g, gi) {
                        return (
                          <div key={g.key || gi} className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/60 dark:bg-amber-950/20 p-3 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <WorksheetPageChip srcName={g.srcName} page={g.page} />
                              {/* (2026-ت5) زرار تصوير الصفحة كاملة — طلب المستر: «تصوير الصفحة الأولى من السؤال كذا للسؤال كذا» */}
                              {hwMultiPage ? (
                                <div className="w-full sm:w-auto">
                                  <PagePhotoCapture
                                    label={pageButtonLabel(g, gi)}
                                    path={(hwPagePhotos[hw.id] || {})[String(g.key)] || ''}
                                    onUploaded={function(p: string) {
                                      setHwPagePhotos(function(prev) {
                                        const perHw = { ...(prev[hw.id] || {}) }
                                        if (p) perHw[String(g.key)] = p
                                        else delete perHw[String(g.key)]
                                        return { ...prev, [hw.id]: perHw }
                                      })
                                    }}
                                    onBusy={function(b: boolean) {
                                      setHwPhotoBusy(function(prev) { return { ...prev, [hw.id]: b } })
                                    }}
                                  />
                                </div>
                              ) : null}
                            </div>
                            {g.items.map(function(item, ii) {
                              var q = item.q
                              var displayIdx = item.idx
                              var qIsWriting = isWritingQuestion(q)
                              var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : (qIsWriting ? 5 : 1)
                              var tVals = hwTableMap[displayIdx] || (q.table ? emptyTableValues(q.table) : undefined)
                              return (
                                <div key={'ws-' + displayIdx} className="rounded-lg bg-white/80 dark:bg-white/5 border border-amber-200/60 dark:border-amber-900/40 p-3 space-y-2" dir="ltr">
                                  <div className="flex items-start gap-2.5" dir="ltr">
                                    <WorksheetQuestionBadge n={displayIdx + 1} />
                                    <p className="font-medium text-sm flex-1 whitespace-pre-wrap break-words" style={{ textAlign: 'left' }}>
                                      <FractionText text={q.question || q.q} />
                                      <span className="text-muted-foreground text-xs"> ({pts} {pts === 1 ? 'درجة' : 'درجات'})</span>
                                      {qIsWriting && <Badge variant="outline" className="text-[9px] ml-2 border-amber-500/40 text-amber-600">مقالي</Badge>}
                                    </p>
                                  </div>
                                  {q.table && tVals && (
                                    <WorksheetTableEditable
                                      table={q.table}
                                      values={tVals}
                                      onChange={function(r: number, c: number, v: string) {
                                        setHwTableAnswers(function(prev) {
                                          var perHw = { ...(prev[hw.id] || {}) }
                                          var vals = perHw[displayIdx] ? perHw[displayIdx].map(function(row: string[]) { return row.slice() }) : emptyTableValues(q.table)
                                          if (!vals[r]) vals[r] = []
                                          vals[r][c] = v
                                          perHw[displayIdx] = vals
                                          return { ...prev, [hw.id]: perHw }
                                        })
                                      }}
                                    />
                                  )}
                                  {q.figure && <WorksheetFigure figure={q.figure} />}
                                  {qIsWriting ? (
                                    <div dir="ltr">
                                      <MathKeyboard
                                        value={typeof hwAnswers[hw.id]?.[displayIdx] === 'string' ? (hwAnswers[hw.id]?.[displayIdx] as string) : ''}
                                        onChange={function(val: string) {
                                          setHwAnswers(function(prev) {
                                            var a = { ...prev }
                                            a[hw.id] = { ...(a[hw.id] || {}), [displayIdx]: val }
                                            return a
                                          })
                                        }}
                                        onUploadStateChange={function(busy: boolean) {
                                          setHwPhotoBusy(function(prev) { return { ...prev, [hw.id]: busy } })
                                        }}
                                        placeholder="اكتب إجابتك هنا أو ارفع صورة للحل..."
                                        rows={4}
                                      />
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {/* (و46) قايمة الاختيارات الموحدة — رسومات الاختيارات بتظهر صغيرة */}
                                      {mcqChoiceList(q).map(function(ch: { text: string; figUrl: string }, oi: number) {
                                        var isSelected = myAnswers[displayIdx] === oi
                                        return (
                                          <button
                                            key={oi}
                                            onClick={function() { setHwAnswers(function(prev) { var a = { ...prev }; a[hw.id] = { ...(a[hw.id] || {}), [displayIdx]: oi }; return a }) }}
                                            className={"w-full p-3 rounded-lg border text-sm transition-colors " + (
                                              isSelected ? 'border-primary bg-primary/10 text-primary font-medium' :
                                              'border-border hover:bg-muted/50'
                                            )}
                                            style={{ textAlign: 'left' }}
                                          >
                                            <span className="mr-2 font-bold">{String.fromCharCode(65 + oi)}.</span>{ch.text ? <FractionText text={ch.text} /> : null}
                                                {ch.figUrl && (
                                                  /* (و46) صورة الاختيار — شكل صغير واضح عشان الطالب يختار */
                                                  /* eslint-disable-next-line @next/next/no-img-element */
                                                  <img src={ch.figUrl} alt={'صورة الاختيار ' + String.fromCharCode(65 + oi)} className="mt-1 block max-h-24 w-auto max-w-full rounded border border-border bg-white object-contain" />
                                                )}
                                          </button>
                                        )
                                      })}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  ) : (null)}
                  {/* (2026-ت5) صفحات ورقة الحل — المستر طلّع الأسئلة من صفحات: زرار تصوير لكل صفحة كاملة */}
                  {!isWorksheet && hwMultiPage && (
                    <div className="rounded-xl border border-sky-300/60 bg-sky-50/60 dark:border-sky-700/50 dark:bg-sky-950/20 p-3 space-y-2">
                      <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">📷 اكتب حلك في كشكولك وصوّر كل صفحة بزرارها — الصورة بتوصل للمستر مع تسليمك</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {hwPageGroups.map(function(g, gi) {
                          return (
                            <PagePhotoCapture
                              key={g.key || gi}
                              label={pageButtonLabel(g, gi)}
                              path={(hwPagePhotos[hw.id] || {})[String(g.key)] || ''}
                              onUploaded={function(p: string) {
                                setHwPagePhotos(function(prev) {
                                  const perHw = { ...(prev[hw.id] || {}) }
                                  if (p) perHw[String(g.key)] = p
                                  else delete perHw[String(g.key)]
                                  return { ...prev, [hw.id]: perHw }
                                })
                              }}
                              onBusy={function(b: boolean) {
                                setHwPhotoBusy(function(prev) { return { ...prev, [hw.id]: b } })
                              }}
                            />
                          )
                        })}
                      </div>
                    </div>
                  )}
                  {/* MCQ Section */}
                  {!isWorksheet && hasMCQ && (
                    <div className="space-y-4">
                      {hasWriting && <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">الأسئلة الاختيارية:</p>}
                      {displayMcq.map(function(q: any, di: number) {
                        var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : 1
                        return (
                          <div key={'mcq-' + di} className="space-y-2 rounded-lg p-2" dir="ltr">
                            <p className="font-medium text-sm whitespace-pre-wrap break-words" style={{ textAlign: 'left' }}>{di + 1}. <FractionText text={q.question || q.q} /> <span className="text-muted-foreground text-xs">({pts} {pts === 1 ? 'pt' : 'pts'})</span></p>
                            <div className="space-y-1.5">
                              {/* (و46) قايمة الاختيارات الموحدة — رسومات الاختيارات بتظهر صغيرة */}
                              {mcqChoiceList(q).map(function(ch: { text: string; figUrl: string }, oi: number) {
                                var isSelected = myAnswers[di] === oi
                                return (
                                  <button
                                    key={oi}
                                    onClick={function() { setHwAnswers(function(prev) { var a = { ...prev }; a[hw.id] = { ...(a[hw.id] || {}), [di]: oi }; return a }) }}
                                    className={"w-full p-3 rounded-lg border text-sm transition-colors " + (
                                      isSelected ? 'border-primary bg-primary/10 text-primary font-medium' :
                                      'border-border hover:bg-muted/50'
                                    )}
                                    style={{ textAlign: 'left' }}
                                  >
                                    <span className="mr-2 font-bold">{String.fromCharCode(65 + oi)}.</span>{ch.text ? <FractionText text={ch.text} /> : null}
                                        {ch.figUrl && (
                                          /* (و46) صورة الاختيار — شكل صغير واضح عشان الطالب يختار */
                                          /* eslint-disable-next-line @next/next/no-img-element */
                                          <img src={ch.figUrl} alt={'صورة الاختيار ' + String.fromCharCode(65 + oi)} className="mt-1 block max-h-24 w-auto max-w-full rounded border border-border bg-white object-contain" />
                                        )}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Writing Section */}
                  {/* (2026-و40-w) وضع ورقة العمل بيعرض المقالي جوه صفحاته — القسم القديم مقفول عليه */}
                  {!isWorksheet && hasWriting && (
                    <div className="space-y-4">
                      {/* (2026-و44) رسالة قصيرة فوق الحل — طلب المستر حرفيًا */}
                      <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300 rounded-lg border border-sky-300/60 bg-sky-50/70 dark:bg-sky-950/30 dark:border-sky-800/60 px-3 py-2">
                        ✏️ السؤال اللي فيه رسمة: اعمل الرسمة في كشكولك وصوّرها وارفع الصورة 📷. والجدول اكتبه هنا بالكيبورد عادي — الاتنين بيحتسبوا في التصحيح.
                      </p>
                      {hasMCQ && <div className="border-t pt-3"><p className="text-xs font-semibold text-amber-600 dark:text-amber-400">الأسئلة المقالية:</p></div>}
                      {(function() {
                        /* (2026-و115) التصحيح بالصفحات — زرار لكل صفحة مصدر فيها أسئلة مقالي */
                        var pgItems = displayWriting.map(function(q: any, wi: number) { return { q: q, displayIdx: displayMcq.length + wi } })
                        var pgGroups = groupHwWritingByPage(pgItems).filter(function(gg) { return gg.real && gg.items.length > 0 })
                        if (pgGroups.length === 0) return null
                        return (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {pgGroups.map(function(gg) {
                              var nums = gg.items.map(function(it) { return it.displayIdx + 1 })
                              var nFirst = Math.min.apply(null, nums)
                              var nLast = Math.max.apply(null, nums)
                              return (
                                <Button key={'pgphoto-' + gg.key} type="button" size="sm" variant="outline" disabled={hwPhotoBusy[hw.id] === true} onClick={function() { openHwPagePhoto(hw.id, gg.items.map(function(it) { return it.displayIdx })) }} className="h-8 border-sky-400/60 text-sky-700 dark:text-sky-300">
                                  {hwPhotoBusy[hw.id] ? <span className="flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> جاري الرفع...</span> : (nFirst === nLast ? '📷 صور صفحة (سؤال ' + nFirst + ')' : '📷 صور صفحة (سؤال ' + nFirst + ' → سؤال ' + nLast + ')')}
                                </Button>
                              )
                            })}
                          </div>
                        )
                      })()}
                      {displayWriting.map(function(q: any, wi: number) {
                        var displayIdx = displayMcq.length + wi
                        var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : 5
                        return (
                          <div key={'writing-' + wi} className="space-y-2 rounded-lg p-2 border border-amber-500/20 bg-amber-50 dark:bg-amber-900/10" dir="ltr">
                            <p className="font-medium text-sm whitespace-pre-wrap break-words" style={{ textAlign: 'left' }}>
                              {hasMCQ ? displayMcq.length + wi + 1 : wi + 1}. <FractionText text={q.question || q.q} />
                              <span className="text-muted-foreground text-xs ml-2">({pts} pts)</span>
                              <Badge variant="outline" className="text-[9px] ml-2 border-amber-500/40 text-amber-600">Writing</Badge>
                            </p>
                            {q.figure && <div dir="rtl" className="pt-1"><WorksheetFigure figure={q.figure} /></div>}
                            <div dir="ltr">
                              <MathKeyboard
                                value={typeof hwAnswers[hw.id]?.[displayIdx] === 'string' ? (hwAnswers[hw.id]?.[displayIdx] as string) : ''}
                                onChange={function(val: string) {
                                  setHwAnswers(function(prev) {
                                    var a = { ...prev }
                                    a[hw.id] = { ...(a[hw.id] || {}), [displayIdx]: val }
                                    return a
                                  })
                                }}
                                onUploadStateChange={function(busy: boolean) {
                                  setHwPhotoBusy(function(prev) { return { ...prev, [hw.id]: busy } })
                                }}
                                placeholder="اكتب إجابتك هنا أو ارفع صورة للحل..."
                                rows={4}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* (2026-و76) id=hw-submit-<hwId> — onGiveUp بتدور عليه بالـgetElementById
                     عشان التسليم التلقائي عند المغادرة الرابعة يشتغل زي الامتحانات بالظبط
                     + data-photo-busy عشان التسليم التلقائي ما يحصلش والصورة لسه بتترفع */}
                  {/* (2026-و114) تنبيه الخصم قبل التسليم — من المحاولة التالتة */}
                  {hwNextAttempt >= 3 && (
                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 leading-relaxed">
                      في المحاولة رقم {hwNextAttempt} هيتخصم {hwNextAttempt <= 4 ? 2 : 4} درجة من نتيجتك — والنتيجة النهائية بتكون أعلى محاولة
                    </p>
                  )}
                  <Button id={'hw-submit-' + hw.id} data-photo-busy={hwPhotoBusy[hw.id] ? '1' : '0'} size="sm" className="w-full sm:w-auto h-11 sm:h-8 mt-1" disabled={Object.keys(myAnswers).length === 0 && Object.keys(hwAnswers[hw.id] || {}).length === 0 || hwSubmitting === hw.id || hwPhotoBusy[hw.id] === true} onClick={async function() {
                    setHwSubmitting(hw.id)
                    try {
                      // Map display answers back to original indices
                      var mappedAnswers: Record<number, any> = {}
                      // MCQ answers (myAnswers keys are display indices)
                      Object.keys(myAnswers).forEach(function(di) {
                        var displayIdx = parseInt(di)
                        var origIdx = shuffleMap[displayIdx] !== undefined ? shuffleMap[displayIdx] : displayIdx
                        mappedAnswers[origIdx] = myAnswers[di]
                      })
                      // Writing answers (hwAnswers keys are display indices)
                      if (hwAnswers[hw.id]) {
                        Object.keys(hwAnswers[hw.id]).forEach(function(di) {
                          var displayIdx = parseInt(di)
                          var origIdx = shuffleMap[displayIdx] !== undefined ? shuffleMap[displayIdx] : displayIdx
                          mappedAnswers[origIdx] = hwAnswers[hw.id][di]
                        })
                      }
                      /* (2026-و40-w) جداول ورقة العمل: نص المقالي بيتزوّد عليه
                         سطر «الجدول: صف i: قيمة، قيمة» عشان المصحح الذكي يقراه
                         مع modelAnswer — والقيم الخام بتتبعت في tableAnswers
                         (مفتاح الفهرس الأصلي) عشان شاشات المراجعة تعرضها معباية.
                         ملاحظة: أسئلة الاختيارات إجابتها رقم مفهرس فمش بنلمسها
                         (الجدول بيتخزن في tableAnswers بس) */
                      var hwTablePayload: Record<string, string[][]> = {}
                      var hwTableMapAll = hwTableAnswers[hw.id] || {}
                      allQuestions.forEach(function(q: any, i: number) {
                        var t = q && q.table
                        if (!t) return
                        var vals = hwTableMapAll[i]
                        if (!vals || tableValuesAreEmpty(vals)) return
                        hwTablePayload[String(i)] = vals
                        /* (2026-و40-w2) المقالي اللي إجابته جدول بس (الصندوق فاضي) —
                           بنبني النص من قيم الجدول على أي حال عشان المصحح الذكي
                           يقراه ويحسبه إجابة مش «لم يتم الإجابة» — واختيارات
                           إجابتها رقم مفهرس فمش بنلمسها */
                        if (typeof mappedAnswers[i] === 'number') return
                        mappedAnswers[i] = buildAnswerWithTable(String(mappedAnswers[i] || ''), t, vals)
                      })
                      /* ===== (2026-ت5) صور الصفحات الكاملة — علامات الصورة بتتحط جوه
                         إجابات الأسئلة المقالية بتاعة نفس الصفحة (نفس ميكانيزم ورقة
                         الحل المعتاد — المصحح الذكي وشاشات المراجعة بيفهموها)، ولو
                         الصفحة مفيهاش مقالي العلامة بتروح لأول مقالي في الواجب.
                         وكل الصور بتنساب كمان في مفتاح __pagePhotos (زي __tableAnswers)
                         عشان تتخزن مع النتيجة من غير أي تعديل في الداتابيز ===== */
                      try {
                        var hwPpMap = hwPagePhotos[hw.id] || {}
                        var hwPpEntries: { label: string; path: string }[] = []
                        var firstWritingOrigIdx = -1
                        allQuestions.forEach(function(q: any, i: number) { if (firstWritingOrigIdx < 0 && isWritingQuestion(q)) firstWritingOrigIdx = i })
                        hwPageGroups.forEach(function(g, gi) {
                          var p = hwPpMap[String(g.key)] || ''
                          if (!p) return
                          var rangeLabel = 'الصفحة ' + pageOrdinal(gi) + ' (سؤال ' + (g.items.length ? g.items[0].idx + 1 : 1) + '–' + (g.items.length ? g.items[g.items.length - 1].idx + 1 : 1) + ')'
                          hwPpEntries.push({ label: rangeLabel, path: p })
                          var marker = '\n[📷 صورة مرفقة: ' + p + ']\n'
                          var putIn = -1
                          g.items.forEach(function(it) { if (putIn < 0 && isWritingQuestion(it.q)) putIn = it.idx })
                          if (putIn < 0) putIn = firstWritingOrigIdx
                          if (putIn >= 0 && typeof mappedAnswers[putIn] !== 'number') {
                            var existing = String(mappedAnswers[putIn] || '')
                            if (existing.indexOf('[📷 صورة مرفقة: ' + p + ']') < 0) {
                              mappedAnswers[putIn] = existing + marker
                            }
                          }
                        })
                        if (hwPpEntries.length > 0) {
                          ;(mappedAnswers as any)['__pagePhotos'] = hwPpEntries
                        }
                      } catch (ePp) {}
                      var res = await fetch('/api/homework/submit', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        /* (2026-و66) cheatStrikes — سجل مخالفات منع الغش */
                        body: JSON.stringify({ studentId, homeworkId: hw.id, answers: mappedAnswers, tableAnswers: hwTablePayload, cheatStrikes: hwCheatStrikesRef.current || 0 }),
                      })
                      var data = await res.json()
                      if (res.ok || data.alreadySubmitted) {
                        /* (2026-و114) معلومات المحاولة من السيرفر — بادج المحاولات + توستات التسليم التلقائي.
                           alreadySubmitted بيتعامل معاه زي ما هو (نجاح) — من غير ما نلمس التعامل الأصلي */
                        var hwAttNo = Number(data.attemptNo || 0)
                        if (hwAttNo > 0) {
                          setHwAttemptInfo(function(prev) { return { ...prev, [hw.id]: { attemptNo: hwAttNo, attemptPenalty: Number(data.attemptPenalty || 0), autoSubmitted: Number(data.autoSubmitted || 0) } } })
                        }
                        if (data.autoSubmitted) toast.success('تم تسليم واجبك تلقائي — المحاولة السابعة')
                        else if (data.exhausted || data.attemptsExhausted) toast('خلصت المحاولات السبعة — تم التسليم التلقائي')
                        if (data.pendingGrading && data.result && data.result.id) {
                          // Submission saved instantly — AI grades writing questions in the background
                          toast.success('تم التسليم في ثانية ✅ المصحح الذكي بيصحح الأسئلة المقالية دلوقتي والنتيجة هتظهر تلقائياً')
                          startGradingPoll(data.result.id, hw.id)
                        } else {
                          toast.success('تم تقديم الواجب بنجاح')
                        }
                        if (data.result) {
                          setHwResults(function(prev) { return { ...prev, [hw.id]: { score: data.result.score, maxScore: data.result.maxScore, resultId: data.result.id } } })
                          if (data.result.wrongQuestions && data.result.wrongQuestions.length > 0) {
                            setHwWrongQuestions(function(prev) { return { ...prev, [hw.id]: data.result.wrongQuestions } })
                          }
                          // Save all questions for review (in display order)
                          /* (2026-و40-w2) ورقة العمل: بنحفظ الترتيب الأصلي مش
                             «اختيارات-أولًا» — عشان شاشة المراجعة تخلي فهرس العرض
                             مطابق للفهرس الأصلي اللي الجدول متخزن بيه */
                          setHwAllQuestions(function(prev) { return { ...prev, [hw.id]: allQuestions } })
                          // Save display order (what the student saw)
                          setHwDisplayQuestions(function(prev) { return { ...prev, [hw.id]: isWorksheet ? allQuestions : displayQuestions } })
                          // Save shuffle map (display index → original index)
                          setHwDisplayMap(function(prev) { return { ...prev, [hw.id]: shuffleMap } })
                          // Save writing answers if graded
                          if (data.result.writingAnswers && data.result.writingAnswers.length > 0) {
                            setHwWritingAnswers(function(prev) { return { ...prev, [hw.id]: data.result.writingAnswers } })
                          }
                        }
                        onHwSubmitted(hw.id)
                        /* (2026-و37) المسودة خلصت مهمتها بعد التسليم */
                        clearHwDraft(hw.id)
                        setSubmittedHwId(hw.id)
                        setHwSubmitted(true)
                        setExpandedHw(null)
                      } else {
                        toast.error(data.error || 'خطأ')
                      }
                    } catch { toast.error('خطأ في الاتصال') }
                    setHwSubmitting(null)
                  }}>{hwPhotoBusy[hw.id] ? <span className="flex items-center gap-1.5"><Loader2 className="h-4 w-4 animate-spin" /> مستني صورة ورقة الحل تترفع كاملة...</span> : hwSubmitting === hw.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تسليم الإجابات (' + (isWorksheet ? hwAnsweredSet.size : Object.keys(myAnswers).length) + '/' + allQuestions.length + ')'}</Button>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
      </div>

      {/* DONE HOMEWORK SECTION — submitted homeworks collapsed */}
      {doneHomework.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-border/50 mt-4">
          <div className="flex items-center gap-2 pt-3">
            <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
            <h2 className="font-bold text-sm text-muted-foreground">
              واجبات مُسلمة ({doneHomework.length})
            </h2>
          </div>
          {doneHomework.map(function(hw) {
            var dScore = hwResults[hw.id]
            var qCount = 0
            try { if ((hw as any).questions) qCount = JSON.parse((hw as any).questions).length } catch {}
            return (
              <button
                key={hw.id}
                onClick={function() { openHwReview(hw.id) }}
                className="w-full text-right"
              >
                <Card className="border-muted bg-muted/20 hover:bg-muted/40 transition-colors">
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0 text-right">
                      <p className="text-xs font-medium truncate">{hw.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {dScore && (
                          <Badge className="text-[9px] bg-emerald-500 text-white">النتيجة: {dScore.score}/{dScore.maxScore}</Badge>
                        )}
                        {/* (2026-و114) بادج المحاولة في واجبات مُسلمة — التلقائي بياخد بادجه */}
                        {(function() {
                          var ai = hwAttemptInfo[hw.id]
                          if (!ai) return null
                          if (ai.autoSubmitted) return <Badge className="text-[9px] bg-emerald-600 text-white">تم التسليم التلقائي ✅</Badge>
                          return <Badge variant="outline" className="text-[9px] border-sky-500/40 text-sky-600">المحاولة {ai.attemptNo} من 7</Badge>
                        })()}
                        {qCount > 0 && <span className="text-[10px] text-muted-foreground">{qCount} سؤال</span>}
                      </div>
                    </div>
                    <ChevronLeft className="h-4 w-4 text-muted-foreground shrink-0" />
                  </CardContent>
                </Card>
              </button>
            )
          })}
        </div>
      )}

      {/* (2026-و66) مودال تحذير منع الغش للواجبات
          (2026-و76) kindLabel=الواجب — رسايل التحذير بتقول «كمّل واجبك» مش «امتحانك» */}
      <AntiCheatModal open={hwAntiCheat.warningOpen} strikes={hwAntiCheat.strikes} kindLabel="الواجب" onDismiss={hwAntiCheat.dismissWarning} />
    </div>
  )
}

/* ========== (25-b2) امتحانات: مؤقت تنازلي + نتيجة فورية — أدوات مشتركة ========== */
/* الامتحان المجدول مستقبليًا مينزلش للطالب أصلًا من الـ API — لو ظهر scheduledAt
   مستقبلي في بيانات قديمة (كاش) نتجاهله بصمت من أي قايمة للطالب */
function isExamScheduledAhead(e: any): boolean {
  try {
    var s = e && e.scheduledAt
    if (!s) return false
    var t = new Date(s).getTime()
    return isFinite(t) && t > Date.now()
  } catch (err) { return false }
}

/* تنسيق العداد التنازلي بصيغة MM:SS */
function formatExamClock(ms: number): string {
  var total = Math.max(0, Math.floor(ms / 1000))
  var m = Math.floor(total / 60)
  var s = total % 60
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s))
}

/* تطبيع عناصر تصحيح الأسئلة المقالية من رد نتيجة الامتحان — متسامح مع أكثر من
   شكل رد محتمل من الـ API (writingAnswers / writingResults / writingGrades JSON) */
function normalizeExamWritingItems(raw: any): any[] {
  if (!raw) return []
  var src: any = null
  try {
    src = raw.writingAnswers || raw.writingResults || null
    if (!src && typeof raw.writingGrades === 'string' && raw.writingGrades.trim()) {
      try { src = JSON.parse(raw.writingGrades) } catch (e2) { src = null }
    } else if (!src && Array.isArray(raw.writingGrades)) {
      src = raw.writingGrades
    }
  } catch (e) { return [] }
  if (!Array.isArray(src)) return []
  return src
    /* (2026-و29) فلترة أسئلة «المفتاح الناقص» — دي أسئلة اختيارية مش مقالية
       وبتتخزن جوه writingGrades للمراجعة — كانت بتظهر للطالب ككروت مقالية
       غلط إضافية في مراجعة الأسئلة المقالية */
    .filter(function(it: any) { return !(it && typeof it === 'object' && it.needsManualKey === true) })
    .map(function(it: any) {
    if (!it || typeof it !== 'object') return { question: '', answer: '', pending: true }
    var pending = it.gradingStatus === 'pending' || it.needsGrading === true || (it.isCorrect !== true && it.isCorrect !== false && it.isGraded !== true)
    return {
      question: it.question || it.q || '',
      answer: it.answer || it.studentAnswer || '',
      modelAnswer: it.modelAnswer || '',
      isCorrect: typeof it.isCorrect === 'boolean' ? it.isCorrect : null,
      awardedPoints: typeof it.awardedPoints === 'number' ? it.awardedPoints : undefined,
      maxPoints: (typeof it.maxPoints === 'number' ? it.maxPoints : it.points),
      feedback: it.aiFeedback || it.feedback || '',
      pending: pending,
    }
  })
}

/* ========== EXAMS TAB ========== */
function ExamsTab({ exams, results, completedExamIds, onExamSubmitted, studentId, resultsLoaded, onGoHome }: { exams: Exam[]; results: ExamResult[]; completedExamIds: Set<string>; onExamSubmitted: (examId: string) => void; studentId: string; resultsLoaded?: boolean; onGoHome?: () => void }) {
  const [takingExam, setTakingExam] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [writingAnswers, setWritingAnswers] = useState<Record<number, string>>({})
  const [submitting, setSubmitting] = useState(false)
  /* 2026-و20 — ممنوع تسليم الامتحان لحد ما صور ورقة الحل توصل كاملة */
  const [examPhotoBusy, setExamPhotoBusy] = useState(false)
  /* (2026-ت5) صور صفحات ورقة الحل للامتحان — examId ← مفتاح الصفحة ← مسار الصورة */
  const [examPagePhotos, setExamPagePhotos] = useState<Record<string, Record<string, string>>>({})
  /* (2026-و92) مرآة متزامنة لحالة رفع الصورة — التسليم التلقائي (انتهاء وقت/
     حد المغادرات) بيستناها تخلص قبل ما يسلّم بدل ما يضيع صامت */
  const examPhotoBusyRef = useRef(false)
  useEffect(function () { examPhotoBusyRef.current = examPhotoBusy }, [examPhotoBusy])
  const [examQuestions, setExamQuestions] = useState<any[]>([])
  const [examShuffleMap, setExamShuffleMap] = useState<number[]>([])
  /* (2026-و40-w) جداول ورقة العمل — مفتاحها displayIdx (وضع الورقة بالترتيب الأصلي) */
  const [examTableAnswers, setExamTableAnswers] = useState<Record<number, string[][]>>({})
  const [examSubmitted, setExamSubmitted] = useState(false)
  const [submittedExamId, setSubmittedExamId] = useState<string | null>(null)
  const [checkingServer, setCheckingServer] = useState(false)
  const [blockedExamId, setBlockedExamId] = useState<string | null>(null)
  /* 2026-و12 — طلب المستر: مفيش أي نتيجة تظهر للطالب خالص
     (الدرجة والتصحيح بيوصل مستر شريف بس من الأدمن)
     (25-b2) استثناء وحيد: لو المستر فعّل showResult للامتحان نفسه — كارت النتيجة الفوري بيظهر بعد التسليم */

  /* ===== (25-b2) العداد التنازلي الاختياري — timeLimitMin > 0 فقط =====
     وقت البدء بيتسجل مرة واحدة في localStorage (mg_exam_start_{examId}_{studentId})
     — الـ refresh بيلاقي المفتاح بيكمّل من نفس النقطة مش من الأول.
     امتحانات بلا وقت: كل الحالات دي فاضية = صفر تغيير عن الحالي */
  const [examTimeLimitMs, setExamTimeLimitMs] = useState<number | null>(null)
  const [examTimeLeftMs, setExamTimeLeftMs] = useState<number | null>(null)
  const [examTimeUp, setExamTimeUp] = useState(false)
  const [examTimeUpAuto, setExamTimeUpAuto] = useState(false)
  const examDeadlineRef = useRef<number | null>(null)
  const examAutoSubmitDoneRef = useRef(false)
  const examSubmitInFlightRef = useRef(false)

  /* ===== (25-b2) كارت النتيجة الفوري — showResult=true فقط ===== */
  const [examSubmitResult, setExamSubmitResult] = useState<any | null>(null)
  const [examWritingReview, setExamWritingReview] = useState<any[] | null>(null)
  const [examWritingDone, setExamWritingDone] = useState(false)
  const [examReviewScore, setExamReviewScore] = useState<{ score: number; maxScore: number } | null>(null)
  const [examReviewRefreshing, setExamReviewRefreshing] = useState(false)
  const examReviewBusyRef = useRef(false)
  const examAutoRefreshDoneRef = useRef(false)
  const [examMcqNotes, setExamMcqNotes] = useState<Record<string, string>>({})
  const [examMcqNotesLoading, setExamMcqNotesLoading] = useState(false)
  const doSubmitExamRef = useRef<null | ((opts?: { auto?: boolean; cheat?: boolean }) => Promise<void>)>(null)

  /* ===== (2026-و66) نظام منع الغش والتشتت الذكي — طلب المستر:
     «يحسس لما الطالب يقلب على الجوال أو يسيب الامتحان ويودع تحذير»
     تحذير لطيف 1-2 → خصم نقاط من 3 → تسليم تلقائي عند الرابعة ===== */
  const antiCheatStrikesRef = useRef(0)
  const antiCheat = useAntiCheat({
    active: !!takingExam && !examSubmitted,
    onGiveUp: function () {
      try { toast.error('⛔ عدّيت الحد المسموح من المغادرات — الامتحان هيتسلم تلقائيًا', { duration: 8000 }) } catch (e) {}
      try { doSubmitExamRef.current?.({ auto: true, cheat: true }) } catch (e) {}
    },
    onStrike: function (s: number) { antiCheatStrikesRef.current = s },
  })

  /* ===== (2026-و37) مسودة الامتحان المحفوظة تلقائيًا =====
     شكوى المستر: «لما الطالب بيرفع ورقة الحل بيتخرج من الصفحة ويحل من الأول».
     السبب: الموبايل بيرمي التاب من الميموري أثناء الرفع الطويل → reload →
     الإجابات كانت في الميموري بس بتضيع. الحل:
     - كل تعديل إجابة بيتحفظ فورًا في localStorage (بنفس ترتيب الأسئلة)
     - بعد أي reload زرار «كمّل من حيث وقفت» بيرجّع نفس الأسئلة بنفس الترتيب
       وبنفس الإجابات — والعداد بيكمل من نفس النقطة (مفتاح وقت البدء زي ما هو)
     - عند التسليم الناجح المسودة بتتمسح */
  const [examDrafts, setExamDrafts] = useState<Record<string, any>>({})
  const examDraftKey = function (examId: string) { return 'mg_exam_draft_' + examId + '_' + studentId }
  const refreshExamDrafts = function () {
    var map: Record<string, any> = {}
    try {
      exams.forEach(function (ex) {
        if (completedExamIds.has(ex.id)) return
        var raw = localStorage.getItem(examDraftKey(ex.id))
        if (raw) {
          var d = JSON.parse(raw)
          var hasAny = d && ((d.answers && Object.keys(d.answers).length > 0) || (d.writingAnswers && Object.keys(d.writingAnswers).length > 0))
          if (d && Array.isArray(d.questions) && d.questions.length > 0 && Array.isArray(d.shuffleMap) && hasAny) map[ex.id] = d
        }
      })
    } catch (e) {}
    setExamDrafts(map)
  }
  useEffect(function () { refreshExamDrafts() }, [exams, completedExamIds, takingExam, examSubmitted, submittedExamId])
  const clearExamDraft = function (examId: string) {
    try { localStorage.removeItem(examDraftKey(examId)) } catch (e) {}
  }
  // الحفظ الفوري أثناء الحل (أسئلة + إجابات مع بعض — الحجم كيلوبايتات بس)
  useEffect(function () {
    if (!takingExam || examSubmitted) return
    try {
      localStorage.setItem(examDraftKey(takingExam), JSON.stringify({
        answers: answers,
        writingAnswers: writingAnswers,
        shuffleMap: examShuffleMap,
        questions: examQuestions,
        /* (2026-و40-w) قيم جداول ورقة العمل جزء من مسودة الامتحان */
        tableAnswers: examTableAnswers,
        savedAt: Date.now(),
      }))
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [takingExam, answers, writingAnswers, examTableAnswers, examShuffleMap, examQuestions, examSubmitted])

  /* ===== (2026-و38) تتبع شاشة حل الامتحان النشطة + الرجوع التلقائي ليها =====
   * أهم حالة: الطالب كان داخل امتحان والعداد بيعدّي — الـ reload كان يرجعه
   * لقايمة الامتحانات والعداد بيفضل بيعدّي من بره. دلوقتي بيرجع لشاشة
   * الامتحان أوتوماتيك بنفس الأسئلة والإجابات والعداد من نفس النقطة.
   * (لو الامتحان اتسلم في الأثناء — handleStartExam بيفحص السيرفر وبيمنع). */
  const examMarkerInit = useRef(false)
  useEffect(function () {
    if (!examMarkerInit.current) { examMarkerInit.current = true; return }
    try {
      if (takingExam) {
        sessionStorage.setItem('mg_active_solve', JSON.stringify({ kind: 'exam', id: takingExam, savedAt: Date.now() }))
      } else {
        var rawE = sessionStorage.getItem('mg_active_solve')
        if (rawE) { var mE = JSON.parse(rawE); if (mE && mE.kind === 'exam') sessionStorage.removeItem('mg_active_solve') }
      }
    } catch (e) {}
  }, [takingExam])
  const examAutoRestoreDone = useRef(false)
  useEffect(function () {
    if (examAutoRestoreDone.current) return
    if (!exams.length) return
    examAutoRestoreDone.current = true
    try {
      var rawX = sessionStorage.getItem('mg_active_solve')
      if (!rawX) return
      var mX = JSON.parse(rawX)
      if (!mX || mX.kind !== 'exam' || !mX.id) return
      var exX: any = null
      for (var iX = 0; iX < exams.length; iX++) { if (exams[iX].id === mX.id) { exX = exams[iX]; break } }
      if (!exX || completedExamIds.has(exX.id)) return
      if (takingExam || examSubmitted) return
      var drX: any = null
      try { var rX = localStorage.getItem(examDraftKey(exX.id)); if (rX) drX = JSON.parse(rX) } catch (eX) {}
      handleStartExam(exX, [], drX || undefined)
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams, completedExamIds])

  /* ===== (2026-و33) نفس الملاحظات في كارت نتيجة الامتحان (مراجعة الاختياري) ===== */
  useEffect(function() {
    var cardRes: any = examSubmitResult && examSubmitResult.showResult === true ? examSubmitResult : null
    if (!cardRes || !Array.isArray(cardRes.mcqResults)) return
    var wrongs = cardRes.mcqResults.filter(function(m: any) { return m && m.isCorrect === false })
    if (wrongs.length === 0) return
    var prefix = (cardRes.resultId || 'ex') + '|'
    var items: any[] = []
    var keys: string[] = []
    wrongs.forEach(function(m: any) {
      var k = prefix + (typeof m.origIdx === 'number' ? 'i' + m.origIdx : 'q' + String(m.question || '').slice(0, 80))
      if (examMcqNotes[k]) return
      items.push({ question: m.question, options: [], studentAnswerText: m.studentAnswer || 'لم يتم الإجابة', correctAnswerText: m.correctAnswer || '' })
      keys.push(k)
    })
    if (items.length === 0 || examMcqNotesLoading) return
    setExamMcqNotesLoading(true)
    var ctrl2 = new AbortController()
    var to2 = setTimeout(function() { ctrl2.abort() }, 65000)
    fetch('/api/exams/mcq-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resultId: cardRes.resultId || '', items: items }),
      signal: ctrl2.signal,
    })
      .then(function(r) { return r.ok ? r.json() : { notes: [] } })
      .then(function(d) {
        var notes = (d && d.notes) || []
        var patch: Record<string, string> = {}
        keys.forEach(function(k, i) { if (notes[i]) patch[k] = notes[i] })
        if (Object.keys(patch).length > 0) setExamMcqNotes(function(prev) { return Object.assign({}, prev, patch) })
      })
      .catch(function() {})
      .finally(function() { clearTimeout(to2); setExamMcqNotesLoading(false) })
  }, [examSubmitResult, examMcqNotes, examMcqNotesLoading])

  // ===== الترتيب التسلسلي للامتحانات (زي الفيديوهات بالظبط — طلب المستر) =====
  // الامتحان ميفتحش غير لما الامتحان اللي قبله يتقدّم. الترتيب: من الأقدم للأحدث.
  // (25-b2) الامتحان المجدول مستقبليًا بيتجاهل بصمت من الترتيب كمان عشان ميقلعش التسلسل
  var orderedExams = useMemo(function() {
    return exams.slice().filter(function(e) { return !isExamScheduledAhead(e) }).sort(function(a, b) {
      var ta = new Date((a as any).createdAt || 0).getTime()
      var tb = new Date((b as any).createdAt || 0).getTime()
      return ta - tb
    })
  }, [exams])

  var examLockMap = useMemo(function() {
    var map: Record<string, boolean> = {}
    /* (2026-و40) قبل تأكيد تحميل نتايج الامتحانات — كله مفتوح (بدون 🔒 وبدون منع)
       عشان سباق/فشل التحميل ما يقفلش امتحان على طالب قدمه أصلاً (fail-open) */
    if (resultsLoaded === false) return map
    var prevTrackable: string | null = null
    orderedExams.forEach(function(e) {
      var track = false
      try {
        var qs = JSON.parse((e as any).questions || '[]')
        track = Array.isArray(qs) && qs.length > 0
      } catch (err) { track = false }
      if (track && prevTrackable) {
        var prevDone = completedExamIds.has(prevTrackable) || (results || []).some(function(r) { return r.examId === prevTrackable })
        map[e.id] = !prevDone
      } else {
        map[e.id] = false
      }
      if (track) prevTrackable = e.id
    })
    return map
  }, [orderedExams, completedExamIds, results, resultsLoaded])

  var examPrevMap = useMemo(function() {
    var map: Record<string, string> = {}
    var prevTrackable: string | null = null
    orderedExams.forEach(function(e) {
      var track = false
      try {
        var qs = JSON.parse((e as any).questions || '[]')
        track = Array.isArray(qs) && qs.length > 0
      } catch (err) { track = false }
      if (track && prevTrackable) map[e.id] = prevTrackable
      if (track) prevTrackable = e.id
    })
    return map
  }, [orderedExams])

  /* ===== (25-b2) دالة التسليم الموحدة — نفس منطق زرار التسليم الأصلي بالظبط
     (نفس mappedAnswers من answers/writingAnswers state) — والعداد التنازلي
     بيسلّم بيها تلقائيًا عند 0 بنفس إجابات الطالب المتاحة (حتى لو فاضية) ===== */
  async function submitExamNow(opts?: { auto?: boolean; cheat?: boolean }) {
    var auto = !!(opts && opts.auto)
    var fromCheat = !!(opts && opts.cheat)
    var examIdLocal = takingExam
    /* (2026-و92) التسليم التلقائي ممنوع يضيع صامت — درس من شكوى المستر:
       «أول ما يخلص الأربعة بتاعته يتسلم تلقائي عشان هو ما بيتسلمش».
       لو صورة ورقة الحل لسه بتترفع لحظة التفعيل (حد المغادرات/انتهاء الوقت)
       بنستنى تخلص (فحص كل ثانية ونص — حتى 3 دقايق) وبعدين نسلّم فورًا */
    if (auto) {
      var waitedMs = 0
      while (examPhotoBusyRef.current && waitedMs < 180000 && !examSubmitInFlightRef.current) {
        await new Promise(function (r) { setTimeout(r, 1500) })
        waitedMs += 1500
      }
    }
    if (!examIdLocal || submitting || examPhotoBusy) return
    /* guard مزامن: التسليم مبيحصلش مرتين ولا من العداد ولا من الزرار */
    if (examSubmitInFlightRef.current) return
    examSubmitInFlightRef.current = true
    setSubmitting(true)
    try {
      // Combine MCQ + writing answers - use displayIdx as key
      var mappedAnswers: Record<number, any> = {}
      // MCQ answers (answers keys are displayIdx)
      Object.keys(answers).forEach(function(di) {
        var displayIdx = parseInt(di)
        // displayIdx is the position in examQuestions array (shuffled)
        // examShuffleMap maps displayIdx → original question index
        var origIdx = examShuffleMap.length > 0 ? examShuffleMap[displayIdx] : displayIdx
        if (origIdx === undefined) origIdx = displayIdx
        mappedAnswers[origIdx] = answers[di]
      })
      // Writing answers (writingAnswers keys are displayIdx)
      Object.keys(writingAnswers).forEach(function(di) {
        var displayIdx = parseInt(di)
        var origIdx = examShuffleMap.length > 0 ? examShuffleMap[displayIdx] : displayIdx
        if (origIdx === undefined) origIdx = displayIdx
        mappedAnswers[origIdx] = writingAnswers[di]
      })
      /* (2026-و40-w) جداول ورقة العمل: نص المقالي بيتزوّد عليه سطر «الجدول: …»
         عشان المصحح الذكي يقراه — والقيم الخام في tableAnswers (مفتاح الفهرس
         الأصلي). إجابات الاختيارات الرقمية مش بتتلمس */
      var examTablePayload: Record<string, string[][]> = {}
      Object.keys(examTableAnswers).forEach(function(di) {
        var displayIdx = parseInt(di)
        var q = examQuestions[displayIdx]
        var vals = examTableAnswers[displayIdx]
        if (!q || !q.table || !vals || tableValuesAreEmpty(vals)) return
        var origIdx = examShuffleMap.length > 0 ? examShuffleMap[displayIdx] : displayIdx
        if (origIdx === undefined) origIdx = displayIdx
        examTablePayload[String(origIdx)] = vals
        /* (2026-و40-w2) نفس قاعدة الواجب: المقالي بيتبني له نص من الجدول
           حتى لو الصندوق فاضي — والاختيارات الرقمية مش بتتلمس */
        if (typeof mappedAnswers[origIdx] === 'number') return
        mappedAnswers[origIdx] = buildAnswerWithTable(String(mappedAnswers[origIdx] || ''), q.table, vals)
      })
      /* ===== (2026-ت5) صور الصفحات الكاملة للامتحان — نفس ميكانيزم الواجب:
         العلامة جوه إجابة أول سؤال مقالي في نفس الصفحة + __pagePhotos للتخزين ===== */
      try {
        var exPpMap = examPagePhotos[examIdLocal] || {}
        var exPpEntries: { label: string; path: string }[] = []
        var exPpGroups = groupWorksheetPages(examQuestions)
        var firstWritingDisplay = -1
        examQuestions.forEach(function(q: any, i: number) { if (firstWritingDisplay < 0 && isWritingQuestion(q)) firstWritingDisplay = i })
        exPpGroups.forEach(function(g, gi) {
          var p = exPpMap[String(g.key)] || ''
          if (!p) return
          var rangeLabel = 'الصفحة ' + pageOrdinal(gi) + ' (سؤال ' + (g.items.length ? g.items[0].idx + 1 : 1) + '–' + (g.items.length ? g.items[g.items.length - 1].idx + 1 : 1) + ')'
          exPpEntries.push({ label: rangeLabel, path: p })
          var marker = '\n[📷 صورة مرفقة: ' + p + ']\n'
          var putIn = -1
          g.items.forEach(function(it) { if (putIn < 0 && isWritingQuestion(it.q)) putIn = it.idx })
          if (putIn < 0) putIn = firstWritingDisplay
          if (putIn >= 0) {
            var pOrig = examShuffleMap.length > 0 ? examShuffleMap[putIn] : putIn
            if (pOrig === undefined) pOrig = putIn
            if (typeof mappedAnswers[pOrig] !== 'number') {
              var existing = String(mappedAnswers[pOrig] || '')
              if (existing.indexOf('[📷 صورة مرفقة: ' + p + ']') < 0) {
                mappedAnswers[pOrig] = existing + marker
              }
            }
          }
        })
        if (exPpEntries.length > 0) {
          ;(mappedAnswers as any)['__pagePhotos'] = exPpEntries
        }
      } catch (ePp) {}
      // Add client-side timeout (120s — AI grades the writing questions during submit)
      var submitController = new AbortController()
      var submitTimeout = setTimeout(function() { submitController.abort() }, 120000)
      const res = await fetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, examId: examIdLocal, answers: mappedAnswers, tableAnswers: examTablePayload, cheatStrikes: antiCheatStrikesRef.current || 0, autoSubmitted: fromCheat ? 1 : 0, penaltyPoints: Math.max(0, (antiCheatStrikesRef.current || 0) - 2) * 5 }),
        signal: submitController.signal,
      })
      clearTimeout(submitTimeout)
      const data = await res.json()
      if (res.ok && (data.submitted || data.alreadySubmitted)) {
        /* (25-b2) showResult=true → كارت النتيجة الفوري بدل رسالة الانتظار —
           غير كده الشاشة الحالية زي ما هي بالظبط */
        if (data.showResult === true) setExamSubmitResult(data)
        else setExamSubmitResult(null)
        if (auto) {
          /* (25-b2) التسليم حصل تلقائيًا — برسالة تناسب السبب (وقت/مغادرات) */
          if (fromCheat) toast.warning('⛔ عدّيت حد المغادرات — تم تسليم الامتحان تلقائيًا')
          else toast.warning('انتهى وقت الامتحان — تم تسليم إجاباتك')
          setExamTimeUpAuto(true)
        } else {
          /* (2026-و15) نص المستر: تم بنجاح + انتظر النتيجة من المستر —
             نص ثابت زي ما هو بالظبط (showResult=false = صفر تغيير) */
          toast.success('تم تسليم الامتحان بنجاح — انتظر النتيجة من المستر ✅')
        }
        /* العداد خلص مهمته — نمسح مفتاح وقت البدء + مسودة الحل (2026-و37) */
        try { localStorage.removeItem('mg_exam_start_' + examIdLocal + '_' + studentId) } catch (e) {}
        clearExamDraft(examIdLocal)
        setSubmittedExamId(examIdLocal)
        setExamSubmitted(true)
        onExamSubmitted(examIdLocal)
      } else if (data.blocked || data.alreadySubmitted) {
        clearExamDraft(examIdLocal)
        onExamSubmitted(examIdLocal)
        setBlockedExamId(examIdLocal)
      } else {
        toast.error(data.error || 'خطأ في التقديم')
      }
    } catch (e) {
      /* (إصلاح 2026-و10) ممنوع الكذب: الانقطاع/التايم أوت كان بيقول
         «تم التقديم» حتى لو التسليم ماوصلش للسيرفر أصلًا — فكان الطالب
         بيختفي من عند المستر وهو فاكر نفسه سلم. دلوقتي بنسأل السيرفر
         بجد: هل فيه نتيجة للامتحان ده؟ لو موجودة → اتسلم فعلًا،
         لو لأ → رسالة صادقة + زرار التسليم لسه شغال يقدر يعيد */
      try {
        var verifyRes = await fetch('/api/exam-results?studentId=' + encodeURIComponent(studentId) + '&examId=' + encodeURIComponent(examIdLocal))
        var verifyData = await verifyRes.json()
        var vResults = Array.isArray(verifyData) ? verifyData : (verifyData.results || [])
        var landed = vResults.some(function(r: any) { return r && r.examId === examIdLocal })
        if (landed) {
          if (auto) {
            toast.warning('انتهى وقت الامتحان — تم تسليم إجاباتك')
            setExamTimeUpAuto(true)
          } else {
            toast.success('تم تقديم الامتحان — التسليم وصل ✅')
          }
          clearExamDraft(examIdLocal)
          setSubmittedExamId(examIdLocal)
          setExamSubmitted(true)
          onExamSubmitted(examIdLocal)
        } else {
          toast.error('حصل انقطاع والتسليم ماوصلش — جرب تسلّم تاني، إجاباتك محفوظة عندك')
        }
      } catch (vErr) {
        toast.error('حصل انقطاع في الشبكة — اتأكد من النت وجرّب تسلّم تاني')
      }
    }
    examSubmitInFlightRef.current = false
    setSubmitting(false)
  }

  /* ===== (2026-و37) بداية/استكمال الامتحان — نفس منطق الزرار الأصلي
     + استرجاع المسودة (نفس الأسئلة بنفس الترتيب وبنفس الإجابات) ===== */
  async function handleStartExam(exam: any, parsedQuestions: any[], draft?: any) {
    setCheckingServer(true)
    /* (2026-و111) فحص السيرفر بمعاودة: فشل شبكة لحظي كان بيسيب الامتحان
       يفتح للحل تاني وبعدها التسليم بيرفض (alreadySubmitted) — دلوقتي
       محاولة + معاودة واحدة قبل ما نفتح، والتسليم نفسه محمي على السيرفر */
    var examCheckData: any = null
    for (var exChkAttempt = 0; exChkAttempt < 2; exChkAttempt++) {
      try {
        var checkRes = await fetch('/api/exam-results?studentId=' + studentId + '&examId=' + exam.id)
        var checkData = await checkRes.json()
        if (checkData && Array.isArray(checkData.results)) {
          examCheckData = checkData
          if (checkData.results.length > 0) break
        }
      } catch { /* معاودة */ }
      if (exChkAttempt === 0) { try { await new Promise(function(r) { setTimeout(r, 1200) }) } catch (e) {} }
    }
    if (examCheckData && examCheckData.results && examCheckData.results.length > 0) {
      onExamSubmitted(exam.id)
      setCheckingServer(false)
      setBlockedExamId(exam.id)
      return
    }
    setCheckingServer(false)
    try {
      if (draft && Array.isArray(draft.questions) && draft.questions.length > 0) {
        /* استرجاع مسودة الحل — العداد بيكمل من نفس النقطة لأن مفتاح وقت
           البدء بيتقري من localStorage زي ما هو (مش بيتصفر) */
        setExamQuestions(draft.questions)
        setExamShuffleMap(Array.isArray(draft.shuffleMap) ? draft.shuffleMap : [])
        setAnswers(draft.answers && typeof draft.answers === 'object' ? draft.answers : {})
        setWritingAnswers(draft.writingAnswers && typeof draft.writingAnswers === 'object' ? draft.writingAnswers : {})
        /* (2026-و40-w) استرجاع قيم جداول ورقة العمل */
        setExamTableAnswers(draft.tableAnswers && typeof draft.tableAnswers === 'object' ? draft.tableAnswers : {})
      } else {
        var indices = parsedQuestions.map(function (_: any, i: number) { return i })
        /* (2026-و40-w) ورقة العمل: من غير خلط — الترتيب الأصلي هو اللي بيحافظ
           على تجميع أسئلة كل صفحة مع بعض */
        var isWorksheetExamStart = isWorksheetQuestionSet(parsedQuestions)
        if (!isWorksheetExamStart) {
          for (var si = indices.length - 1; si > 0; si--) {
            var sj = Math.floor(Math.random() * (si + 1))
            var st = indices[si]; indices[si] = indices[sj]; indices[sj] = st
          }
        }
        var shuffled = indices.map(function (i: number) { return parsedQuestions[i] })
        setExamQuestions(shuffled)
        setExamShuffleMap(indices)
        setAnswers({})
        setWritingAnswers({})
        setExamTableAnswers({})
      }
      examAutoSubmitDoneRef.current = false
      examSubmitInFlightRef.current = false
      antiCheatStrikesRef.current = 0
      antiCheat.reset()
      setExamSubmitResult(null)
      setExamWritingReview(null)
      setExamWritingDone(false)
      setExamReviewScore(null)
      examAutoRefreshDoneRef.current = false
      setExamTimeUpAuto(false)
      var tlMin = Number((exam as any).timeLimitMin || 0)
      if (isFinite(tlMin) && tlMin > 0) {
        var startKey = 'mg_exam_start_' + exam.id + '_' + studentId
        var startVal: string | null = null
        try { startVal = localStorage.getItem(startKey) } catch (e) {}
        var startNum = startVal ? parseInt(startVal, 10) : NaN
        if (!isFinite(startNum) || startNum <= 0) {
          startNum = Date.now()
          try { localStorage.setItem(startKey, String(startNum)) } catch (e) {}
        }
        examDeadlineRef.current = startNum + tlMin * 60 * 1000
        setExamTimeLimitMs(tlMin * 60 * 1000)
        var remainMs = examDeadlineRef.current - Date.now()
        setExamTimeLeftMs(Math.max(0, remainMs))
        setExamTimeUp(remainMs <= 0)
      } else {
        /* امتحان بلا وقت — صفر تغيير */
        examDeadlineRef.current = null
        setExamTimeLimitMs(null)
        setExamTimeLeftMs(null)
        setExamTimeUp(false)
      }
      setTakingExam(exam.id)
    } catch { toast.error('خطأ في تحميل الأسئلة') }
  }

  /* أحدث نسخة من دالة التسليم للـ ref — العداد بيناديها عند 0 بدون stale closure */
  useEffect(function() {
    doSubmitExamRef.current = submitExamNow
  })

  /* ===== (25-b2) العداد التنازلي — interval خفيف كل ثانية، بينضف في cleanup
     وعند الخروج من شاشة الحل. عند 0 → منع التعديل + التسليم التلقائي تحت ===== */
  useEffect(function() {
    if (!takingExam || examSubmitted || !examTimeLimitMs || !examDeadlineRef.current) return
    var tick = function() {
      var remain = (examDeadlineRef.current || 0) - Date.now()
      if (remain <= 0) {
        setExamTimeLeftMs(0)
        setExamTimeUp(true)
      } else {
        setExamTimeLeftMs(remain)
      }
    }
    tick()
    var iv = setInterval(tick, 1000)
    return function() { clearInterval(iv) }
  }, [takingExam, examTimeLimitMs, examSubmitted])

  /* ===== (25-b2) التسليم التلقائي عند 0 — مرة واحدة بس (guard flag).
     لو صورة ورقة الحل بتترفع لحظة الانتهاء بيستنى الرفع يخلص الأول (2026-و20)
     ولو الطالب فتح امتحان وقت خلصانة أصلًا → بيتسلم فورًا بالإجابات المتاحة ===== */
  useEffect(function() {
    if (!examTimeUp || !takingExam || examSubmitted) return
    if (examAutoSubmitDoneRef.current) return
    if (submitting || examPhotoBusy) return
    examAutoSubmitDoneRef.current = true
    ;(async function() {
      try { await doSubmitExamRef.current?.({ auto: true }) } catch (e) {}
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examTimeUp, takingExam, examSubmitted, submitting, examPhotoBusy])

  /* ===== (25-b2) تحديث نتيجة المقالي بعد التسليم (showResult=true) — نفس
     endpoint نتايج الطالب المعتمد في الملف (/api/exam-results) — ممنوع endpoint جديد ===== */
  async function refreshExamResult() {
    if (!submittedExamId || examReviewBusyRef.current) return
    examReviewBusyRef.current = true
    setExamReviewRefreshing(true)
    try {
      var r = await fetch('/api/exam-results?studentId=' + encodeURIComponent(studentId) + '&examId=' + encodeURIComponent(submittedExamId))
      var d = await r.json()
      var raw: any = null
      if (d && Array.isArray(d.results) && d.results.length > 0) raw = d.results[0]
      else if (d && d.result) raw = d.result
      else if (d && (d.writingAnswers || d.writingResults || d.writingGrades || d.allQuestions || typeof d.score === 'number')) raw = d
      var items = normalizeExamWritingItems(raw)
      if (items.length > 0) setExamWritingReview(items)
      var anyPending = items.some(function(w) { return w.pending })
      if (items.length > 0 && !anyPending) setExamWritingDone(true)
      else if (raw && (raw.gradingDone === true || raw.writingPending === false)) setExamWritingDone(true)
      if (raw && typeof raw.score === 'number') {
        setExamReviewScore({ score: raw.score, maxScore: typeof raw.maxScore === 'number' ? raw.maxScore : ((examSubmitResult && examSubmitResult.maxScore) || 0) })
      }
    } catch (e) { /* silent — زرار التحديث شغال تاني */ }
    examReviewBusyRef.current = false
    setExamReviewRefreshing(false)
  }

  /* أول ظهور لو المقالي لسه بيتصحح: تحديث تلقائي واحد بعد ~12 ثانية
     (نفس نمط مراجعة الواجب المقالية 2026-و25) — وبعدها زرار «تحديث الملاحظات» اليدوي */
  useEffect(function() {
    if (!examSubmitted || !examSubmitResult || examSubmitResult.writingPending !== true) return
    if (examWritingDone || examAutoRefreshDoneRef.current) return
    examAutoRefreshDoneRef.current = true
    var t = setTimeout(function() { refreshExamResult() }, 12000)
    return function() { clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examSubmitted, examSubmitResult, examWritingDone])

  /* الخروج من شاشة النجاح — تصفير كامل لحالة العداد والنتيجة */
  function resetAfterExamView() {
    if (submittedExamId) onExamSubmitted(submittedExamId)
    setExamSubmitted(false)
    setSubmittedExamId(null)
    setTakingExam(null)
    setAnswers({})
    setWritingAnswers({})
    setExamQuestions([])
    setExamShuffleMap([])
    /* (25-b2) تصفير العداد والنتيجة */
    setExamTimeLimitMs(null)
    setExamTimeLeftMs(null)
    setExamTimeUp(false)
    setExamTimeUpAuto(false)
    examDeadlineRef.current = null
    examAutoSubmitDoneRef.current = false
    setExamSubmitResult(null)
    setExamWritingReview(null)
    setExamWritingDone(false)
    setExamReviewScore(null)
    examAutoRefreshDoneRef.current = false
    if (onGoHome) onGoHome()
  }

  if (orderedExams.length === 0) return <EmptyState message="لا توجد امتحانات حالياً" />

  // PERMANENT BLOCK SCREEN — exam already submitted, cannot retake
  if (blockedExamId) {
    const blockedExam = exams.find(e => e.id === blockedExamId)
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 space-y-6">
        <div className="h-24 w-24 rounded-full bg-red-500/10 flex items-center justify-center">
          <X className="h-14 w-14 text-red-500" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold text-red-600">تم تقديم هذا الامتحان بالفعل ولا يمكنك إعادته</h2>
          {blockedExam && <p className="text-sm text-muted-foreground">{blockedExam.title}</p>}
          <p className="text-sm text-muted-foreground">انتظر النتيجة من <span dir="ltr" className="font-semibold">Mr. Sherif ElSayed</span></p>
        </div>
        <Button
          onClick={() => {
            onExamSubmitted(blockedExamId)
            setBlockedExamId(null)
          }}
          variant="outline"
          className="mt-4"
        >
          العودة إلى قائمة الامتحانات
        </Button>
        {/* (2026-ي2) لو المستر مفعّل «إظهار النتيجة» — الطالب يشوف درجته من شاشة البلوك نفسها */}
        {(() => {
          var bxE: any = exams.find(function(e) { return e.id === blockedExamId })
          var bxR: any = bxE ? results.find(function(r) { return r.examId === bxE.id }) : null
          return bxE && (bxE as any).showResult === true ? (
            <ExamResultViewer studentId={studentId} examId={bxE.id} examTitle={bxE.title} result={bxR} />
          ) : null
        })()}
      </div>
    )
  }

  // EXAM SUBMITTED SUCCESS SCREEN — (2026-و15) تحديث نص المستر: «تم تسليم الامتحان بنجاح
  // انتظر النتيجة من المستر» — برضه من غير أي درجة ولا تصحيح ولا أسئلة — بس زرار العودة.
  // (25-b2) استثناء: لو رد التسليم جاب showResult:true → كارت النتيجة الفوري
  if (examSubmitted) {
    var cardRes: any = examSubmitResult && examSubmitResult.showResult === true ? examSubmitResult : null
    if (!cardRes) {
      return (
        <div className="flex flex-col items-center justify-center py-12 px-6 space-y-5">
          <div className="h-24 w-24 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="h-14 w-14 text-emerald-500" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-xl font-bold text-emerald-600">تم تسليم الامتحان بنجاح</h2>
            <p className="text-sm text-muted-foreground">انتظر النتيجة من المستر</p>
            {/* (25-b2) يظهر بس لما العداد سلّم تلقائيًا بعد انتهاء الوقت */}
            {examTimeUpAuto && <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">⏰ انتهى وقت الامتحان — تم تسليم إجاباتك تلقائيًا</p>}
          </div>
          <Button onClick={resetAfterExamView} className="mt-2 min-h-[44px] px-6">
            العودة إلى صفحتك
          </Button>
        </div>
      )
    }
    var writingStillPending = cardRes.writingPending === true && !examWritingDone
    return (
      <div className="space-y-4 pb-8">
        {/* هيدر أخضر «تم تسليم الامتحان بنجاح ✓» */}
        <div className="flex flex-col items-center justify-center pt-10 px-6 space-y-3 text-center">
          <div className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          </div>
          <h2 className="text-xl font-bold text-emerald-600">تم تسليم الامتحان بنجاح ✓</h2>
          {examTimeUpAuto && <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">⏰ انتهى وقت الامتحان — تم تسليم إجاباتك تلقائيًا</p>}
        </div>

        <Card className="border-emerald-500/30 mx-auto w-full max-w-2xl">
          <CardContent className="p-4 sm:p-5 space-y-4">
            {/* درجة الاختياري — ولو المقالي اتصحح الدرجة الكلية بتتحدث من التحديث */}
            <div className="flex items-start gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                {examReviewScore ? (
                  <p className="font-bold text-sm sm:text-base text-emerald-700 dark:text-emerald-400">درجتك: {examReviewScore.score} / {examReviewScore.maxScore}</p>
                ) : (
                  <p className="font-bold text-sm sm:text-base text-emerald-700 dark:text-emerald-400">
                    درجتك في الاختياري: {typeof cardRes.mcqScore === 'number' ? cardRes.mcqScore : 0} / {typeof cardRes.mcqMaxScore === 'number' && cardRes.mcqMaxScore > 0 ? cardRes.mcqMaxScore : (typeof cardRes.maxScore === 'number' ? cardRes.maxScore : 0)}
                    {cardRes.writingPending === true && <span className="text-xs font-semibold text-amber-600 dark:text-amber-400"> (المقالي لسه بيتصحح)</span>}
                  </p>
                )}
              </div>
            </div>

            {/* قائمة كل سؤال اختياري صح/غلط — سكرول نظيف للقاائم الطويلة */}
            {Array.isArray(cardRes.mcqResults) && cardRes.mcqResults.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">مراجعة أسئلة الاختياري:</p>
                <div className="max-h-96 overflow-y-auto custom-scrollbar space-y-2 pl-0.5">
                  {cardRes.mcqResults.map(function(m: any, mi: number) {
                    var pts = typeof m.points === 'number' ? m.points : null
                    return (
                      <div key={'mcqr-' + mi} className={'flex items-start gap-2 p-2.5 rounded-lg border text-sm ' + (m.isCorrect ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5')}>
                        {m.isCorrect ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" /> : <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />}
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-medium break-words" dir="auto">{mi + 1}. <FractionText text={m.question || ''} /></p>
                          {/* (2026-و40-w) جدول السؤال معبى + رسمته — عرض فقط */}
                          {(function() {
                            var qMatch = examQuestions.find(function(qq: any) { return String(qq.question || qq.q || '') === String(m.question || '') })
                            if (!qMatch || (!qMatch.table && !qMatch.figure)) return null
                            var tv = (typeof m.origIdx === 'number' && examTableAnswers[m.origIdx] && !tableValuesAreEmpty(examTableAnswers[m.origIdx])) ? examTableAnswers[m.origIdx] : null
                            if (!tv && qMatch.table) tv = parseTableValuesFromText(m.studentAnswer || '', qMatch.table)
                            return (
                              <div>
                                {qMatch.table && <WorksheetTableReadonly table={qMatch.table} values={tv} />}
                                {qMatch.figure && <WorksheetFigure figure={qMatch.figure} />}
                              </div>
                            )
                          })()}
                          <p className="text-xs text-foreground/90 break-words" dir="auto">
                            إجابتك: <span dir="ltr" className="font-semibold"><FractionText text={m.studentAnswer || '(فارغ)'} /></span>
                            {m.isCorrect ? (
                              <span className="text-emerald-600 font-semibold"> — صح ✓</span>
                            ) : (
                              <span> — <span className="text-muted-foreground">الصح:</span> <span dir="ltr" className="text-emerald-600 font-semibold"><FractionText text={m.correctAnswer || ''} /></span></span>
                            )}
                          </p>
                          {pts !== null && <p className="text-[10px] font-semibold text-muted-foreground">({pts} {pts === 1 ? 'درجة' : 'درجات'})</p>}
                          {/* (2026-و33) ملاحظة المصحح الذكي تحت الاختياري الغلط — شرح ليه الإجابة دي (طلب المستر) */}
                          {!m.isCorrect && (function() {
                            var nk = ((cardRes.resultId || 'ex') + '|') + (typeof m.origIdx === 'number' ? 'i' + m.origIdx : 'q' + String(m.question || '').slice(0, 80))
                            var nt = examMcqNotes[nk] || ''
                            if (nt) return (
                              <div className="mt-1 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                                <p className="text-[11px] font-bold text-emerald-600 mb-0.5">🤖 ملاحظة المصحح الذكي — ليه الإجابة دي:</p>
                                <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words"><BidiText text={nt} /></p>
                              </div>
                            )
                            if (examMcqNotesLoading) return (
                              <div className="mt-1 p-2 rounded-lg bg-muted/40 border border-border flex items-center gap-2">
                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground shrink-0" />
                                <p className="text-[11px] text-muted-foreground">المصحح الذكي بيجهزلك شرح ليه الإجابة دي هي الصح…</p>
                              </div>
                            )
                            return null
                          })()}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* مراجعة الأسئلة المقالية بعد ما التصحيح يخلص — «📝 ملاحظة المصحح الذكي» بنفس ستايل مراجعة الواجب */}
            {examWritingReview && examWritingReview.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">مراجعة الأسئلة المقالية:</p>
                {examWritingReview.map(function(w: any, wi: number) {
                  return (
                    <Card key={'ewr-' + wi} className={w.pending ? 'border-amber-200 dark:border-amber-900/40' : w.isCorrect ? 'border-emerald-200 dark:border-emerald-900/40' : 'border-red-200 dark:border-red-900/40'}>
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-start gap-2">
                          <span className={'shrink-0 mt-0.5 text-xs font-bold px-2 py-0.5 rounded-full ' + (w.pending ? 'bg-amber-500/10 text-amber-600' : w.isCorrect ? 'bg-emerald-500/10 text-emerald-600' : (!w.isCorrect && (w.awardedPoints || 0) > 0) ? 'bg-amber-500/10 text-amber-600' : 'bg-red-500/10 text-red-600')}>
                            {/* (2026-و29) درجة جزئية/مؤقتة → بادج كهرماني بدل «غلط» —
                               المستر هو اللي يأكد من اللوحة */}
                            {w.pending ? 'Pending' : w.isCorrect ? 'Correct' : ((w.awardedPoints || 0) > 0 && (w.answer || '').trim()) ? 'جزئي' : ((w.answer || '').trim() ? 'Wrong' : 'Empty')}
                          </span>
                          <p className="text-sm font-medium flex-1 whitespace-pre-wrap break-words" dir="auto">{wi + 1}. <FractionText text={w.question} /></p>
                        </div>
                        {/* (2026-و40-w) جدول السؤال معبى + رسمته — عرض فقط */}
                        {(function() {
                          var qwMatch = examQuestions.find(function(qq: any) { return String(qq.question || qq.q || '') === String(w.question || '') })
                          if (!qwMatch || (!qwMatch.table && !qwMatch.figure)) return null
                          var tw = parseTableValuesFromText(w.answer || '', qwMatch.table || {})
                          return (
                            <div>
                              {qwMatch.table && <WorksheetTableReadonly table={qwMatch.table} values={tw} />}
                              {qwMatch.figure && <WorksheetFigure figure={qwMatch.figure} />}
                            </div>
                          )
                        })()}
                        {/* (2026-و30) طلب المستر: «الملاحظات بتاعة الـ AI تبقى هي التانية» — بعد السؤال مباشرة */}
                        {!w.pending && w.feedback && (
                          <div className={'p-3 rounded-xl border-2 ' + (w.isCorrect ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-400 dark:border-emerald-700' : 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-800')}>
                            <p className={'text-xs font-bold mb-1 flex items-center gap-1.5 ' + (w.isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400')}>
                              <span>📝</span> ملاحظة المصحح الذكي:
                            </p>
                            <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words"><BidiText text={w.feedback} /></p>
                          </div>
                        )}
                        <p className="text-xs text-foreground whitespace-pre-wrap break-words" dir="auto">إجابتك: <FractionText text={w.answer || '(فارغ)'} /></p>
                        {w.modelAnswer && <p className="text-xs text-emerald-600 whitespace-pre-wrap break-words" dir="auto">الإجابة الصحيحة: <FractionText text={w.modelAnswer} /></p>}
                        {!w.pending && w.awardedPoints !== undefined && <p className="text-[10px] font-semibold text-muted-foreground">الدرجة: {w.awardedPoints}/{w.maxPoints}</p>}
                        {w.pending && (
                          <div className="mt-2 p-2 rounded bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 flex items-center gap-2">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600 shrink-0" />
                            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">بيتصحح دلوقتي…</p>
                          </div>
                        )}
                        {/* (2026-و30) الملاحظة اتنقلت لفوق — بقت تاني عنصر في الكارت بعد السؤال */}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}

            {/* بانر المقالي — بتصحح بالذكاء الاصطناعي + زرار تحديث واحد (وتلقائي بعد 12 ثانية) */}
            {writingStillPending && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 space-y-2.5">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-start gap-2 leading-relaxed">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 mt-0.5" />
                  <span>الأسئلة المقالية بتصحح بالذكاء الاصطناعي دلوقتي — ملاحظات المصحح الذكية هتظهر بعد لحظات</span>
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] w-full sm:w-auto border-amber-400/60 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                  disabled={examReviewRefreshing}
                  onClick={function() { refreshExamResult() }}
                >
                  {examReviewRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>🔄</span>}
                  تحديث الملاحظات
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Button onClick={resetAfterExamView} className="min-h-[44px] px-6">العودة إلى صفحتك</Button>
        </div>
      </div>
    )
  }

  // EXAM TAKING VIEW
  if (takingExam) {
    const exam = exams.find(e => e.id === takingExam)
    if (!exam || examQuestions.length === 0) {
      setTakingExam(null)
      return null
    }
    // Separate MCQ from Writing - track DISPLAY index in examQuestions array
    var mcqQs: any[] = []
    var writingQs: any[] = []
    examQuestions.forEach(function(q: any, idx: number) {
      var isWriting = isWritingQuestion(q)
      if (isWriting) writingQs.push({ q: q, displayIdx: idx })
      else mcqQs.push({ q: q, displayIdx: idx })
    })
    /* (2026-و40-w) ورقة العمل؟ أسئلة فيها جدول/رسمة/صفحة مصدر — بتتعرض مجمعة
       بالصفحات بالترتيب الأصلي (الخلط متقفل في handleStartExam للامتحانات دي) */
    var isWorksheetExam = isWorksheetQuestionSet(examQuestions)
    /* (2026-ت5) صفحات المصدر — أزرار «تصوير الصفحة كاملة» في وضعي ورقة العمل والعادي */
    var examPageGroups = groupWorksheetPages(examQuestions)
    var examMultiPage = hasMultiPages(examPageGroups)
    return (
      <div className="space-y-4" dir="ltr">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold truncate min-w-0">{exam.title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            {/* (2026-و66) شارة المخالفات — الطالب شايف عداد مغادراته */}
            <AntiCheatBadge strikes={antiCheat.strikes} maxStrikes={antiCheat.maxStrikes} />
            <Button variant="outline" size="sm" className="h-11 sm:h-8 shrink-0" onClick={() => { setTakingExam(null); setAnswers({}); setWritingAnswers({}); setExamTableAnswers({}); setExamQuestions([]); setExamShuffleMap([]); setExamTimeLimitMs(null); setExamTimeLeftMs(null); setExamTimeUp(false); examDeadlineRef.current = null }}>رجوع</Button>
          </div>
        </div>

        {/* (25-b2) العداد التنازلي — ظابط فوق منطقة الحل — primary عادي،
            وأحمر نابض animate-pulse في آخر دقيقة — وعند 0 بيسلّم تلقائيًا */}
        {examTimeLimitMs !== null && (
          <div className="sticky top-0 z-40" dir="rtl">
            <div
              className={
                'flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm shadow-sm border backdrop-blur transition-colors ' +
                (examTimeUp
                  ? 'bg-red-100/95 dark:bg-red-900/40 border-red-400/60 text-red-700 dark:text-red-300'
                  : examTimeLeftMs !== null && examTimeLeftMs <= 60000
                    ? 'bg-destructive text-white border-destructive animate-pulse'
                    : 'bg-primary text-primary-foreground border-primary/40')
              }
            >
              <Timer className="h-4 w-4 shrink-0" />
              {examTimeUp ? (
                <span>انتهى وقت الامتحان — جاري تسليم إجاباتك…</span>
              ) : (
                <>
                  <span>الوقت المتبقي:</span>
                  <span dir="ltr" className="tabular-nums">{formatExamClock(examTimeLeftMs || 0)}</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* 2026-و19 — ورقة الامتحان جوه شاشة الحل — طلب المستر «الورق ما بيحملش كله»:
            الطالب يقدر يفتح الورقة كاملة في أي لحظة وهو بيحل، ثابتة فوق دايمًا
            (25-b2: لما العداد شغال بينزل تحت العداد عشان الاتنين sticky فوق) */}
        {exam.filePath && (
          <a
            href={exam.filePath}
            target="_blank"
            rel="noopener noreferrer"
            className={(examTimeLimitMs !== null ? 'sticky top-[48px] z-30' : 'sticky top-0 z-30') + " flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm text-amber-900 dark:text-amber-300 bg-amber-100/95 dark:bg-amber-900/40 border border-amber-400/60 shadow-sm backdrop-blur hover:bg-amber-200/95 dark:hover:bg-amber-900/60 transition-colors"}
            dir="rtl"
          >
            <FileText className="h-4 w-4 shrink-0" />
            ورقة الامتحان — اضغط في أي وقت لعرضها كاملة
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
          </a>
        )}
        {/* ===== (2026-و40-w) ورقة العمل: صفحات المصدر مجمعة — بادج دائري + جدول
            يكتب فيه الطالب + رسمة السؤال — زي الورقة بالظبط ===== */}
        {isWorksheetExam && (
          <div className="space-y-4" dir="rtl">
            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">📝 ورقة عمل — اكتب جوه الجداول وخانات الإجابة تحت كل سؤال</p>
            {examPageGroups.map(function(g, gi) {
              return (
                <div key={g.key || gi} className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/60 dark:bg-amber-950/20 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <WorksheetPageChip srcName={g.srcName} page={g.page} />
                    {/* (2026-ت5) زرار تصوير الصفحة كاملة — طلب المستر */}
                    {examMultiPage && takingExam ? (
                      <div className="w-full sm:w-auto">
                        <PagePhotoCapture
                          label={pageButtonLabel(g, gi)}
                          path={(examPagePhotos[takingExam] || {})[String(g.key)] || ''}
                          onUploaded={function(p: string) {
                            setExamPagePhotos(function(prev) {
                              const perExam = { ...(prev[takingExam as string] || {}) }
                              if (p) perExam[String(g.key)] = p
                              else delete perExam[String(g.key)]
                              return { ...prev, [takingExam as string]: perExam }
                            })
                          }}
                          onBusy={function(b: boolean) { setExamPhotoBusy(b) }}
                          disabled={examTimeUp}
                        />
                      </div>
                    ) : null}
                  </div>
                  {g.items.map(function(item, ii) {
                    var q = item.q
                    var displayIdx = item.idx
                    var qIsWriting = isWritingQuestion(q)
                    var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : (qIsWriting ? 5 : 1)
                    var tVals = examTableAnswers[displayIdx] || (q.table ? emptyTableValues(q.table) : undefined)
                    return (
                      <div key={'wsx-' + displayIdx} className="rounded-lg bg-white/80 dark:bg-white/5 border border-amber-200/60 dark:border-amber-900/40 p-3 space-y-2" dir="ltr">
                        <div className="flex items-start gap-2.5">
                          <WorksheetQuestionBadge n={displayIdx + 1} />
                          <p className="font-medium text-sm flex-1 whitespace-pre-wrap break-words" style={{ textAlign: 'left' }}>
                            <FractionText text={q.question || q.q} />
                            <span className="text-muted-foreground text-xs"> ({pts} {pts === 1 ? 'درجة' : 'درجات'})</span>
                            {qIsWriting && <Badge variant="outline" className="text-[9px] ml-2 border-amber-500/40 text-amber-600">مقالي</Badge>}
                          </p>
                        </div>
                        {q.table && tVals && (
                          <div className={examTimeUp ? 'pointer-events-none select-none opacity-60' : ''}>
                            <WorksheetTableEditable
                              table={q.table}
                              values={tVals}
                              disabled={examTimeUp}
                              onChange={function(r: number, c: number, v: string) {
                                setExamTableAnswers(function(prev) {
                                  var vals = prev[displayIdx] ? prev[displayIdx].map(function(row: string[]) { return row.slice() }) : emptyTableValues(q.table)
                                  if (!vals[r]) vals[r] = []
                                  vals[r][c] = v
                                  return { ...prev, [displayIdx]: vals }
                                })
                              }}
                            />
                          </div>
                        )}
                        {q.figure && <WorksheetFigure figure={q.figure} />}
                        {qIsWriting ? (
                          <div
                            dir="ltr"
                            className={examTimeUp ? 'pointer-events-none select-none opacity-60' : ''}
                            onKeyDownCapture={examTimeUp ? function(e: any) { e.preventDefault(); e.stopPropagation() } : undefined}
                            aria-disabled={examTimeUp || undefined}
                          >
                            <MathKeyboard
                              value={writingAnswers[displayIdx] || ''}
                              onChange={function(val: string) {
                                setWritingAnswers(function(prev) { return { ...prev, [displayIdx]: val } })
                              }}
                              onUploadStateChange={function(busy: boolean) {
                                setExamPhotoBusy(busy)
                              }}
                              placeholder="اكتب إجابتك هنا أو ارفع صورة..."
                              rows={4}
                            />
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {/* (و46) قايمة الاختيارات الموحدة — رسومات الاختيارات بتظهر صغيرة */}
                            {mcqChoiceList(q).map((ch: { text: string; figUrl: string }, oi: number) => (
                              <button
                                key={oi}
                                disabled={examTimeUp}
                                onClick={() => setAnswers(prev => ({ ...prev, [displayIdx]: oi }))}
                                className={`w-full p-3 rounded-lg border text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                                  answers[displayIdx] === oi ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border hover:bg-muted/50'
                                }`}
                                style={{ textAlign: 'left' }}
                              >
                                <span className="mr-2 font-bold">{String.fromCharCode(65 + oi)}.</span>{ch.text ? <FractionText text={ch.text} /> : null}
                                    {ch.figUrl && (
                                      /* (و46) صورة الاختيار — شكل صغير واضح عشان الطالب يختار */
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img src={ch.figUrl} alt={'صورة الاختيار ' + String.fromCharCode(65 + oi)} className="mt-1 block max-h-24 w-auto max-w-full rounded border border-border bg-white object-contain" />
                                    )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        )}
        {/* MCQ Section */}
        {!isWorksheetExam && mcqQs.length > 0 && (
          <div className="space-y-3">
            {writingQs.length > 0 && <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">الأسئلة الاختيارية:</p>}
            {mcqQs.map(function(item, mi) {
              var q = item.q
              var displayIdx = item.displayIdx
              var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : 1
              var qText = q.question || q.q || ''
              return (
                <Card key={'mcq-' + mi}>
                  <CardContent className="p-4 space-y-3">
                    <p className="font-medium text-sm" style={{ textAlign: 'left' }}>{mi + 1}. <FractionText text={qText} /> <span className="text-muted-foreground text-xs">({pts} {pts === 1 ? 'درجة' : 'درجات'})</span></p>
                    <div className="space-y-2">
                      {/* (و46) قايمة الاختيارات الموحدة — رسومات الاختيارات بتظهر صغيرة */}
                      {mcqChoiceList(q).map((ch: { text: string; figUrl: string }, oi: number) => (
                        <button
                          key={oi}
                          disabled={examTimeUp}
                          onClick={() => setAnswers(prev => ({ ...prev, [displayIdx]: oi }))}
                          className={`w-full p-3 rounded-lg border text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                            answers[displayIdx] === oi ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border hover:bg-muted/50'
                          }`}
                          style={{ textAlign: 'left' }}
                        >
                          <span className="mr-2 font-bold">{String.fromCharCode(65 + oi)}.</span>{ch.text ? <FractionText text={ch.text} /> : null}
                              {ch.figUrl && (
                                /* (و46) صورة الاختيار — شكل صغير واضح عشان الطالب يختار */
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={ch.figUrl} alt={'صورة الاختيار ' + String.fromCharCode(65 + oi)} className="mt-1 block max-h-24 w-auto max-w-full rounded border border-border bg-white object-contain" />
                              )}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Writing Section */}
        {/* (2026-ت5) صفحات ورقة الحل في الامتحان العادي — زرار تصوير لكل صفحة كاملة */}
        {!isWorksheetExam && examMultiPage && takingExam && (
          <div dir="rtl" className="rounded-xl border border-sky-300/60 bg-sky-50/60 dark:border-sky-700/50 dark:bg-sky-950/20 p-3 space-y-2">
            <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">📷 اكتب حلك في كشكولك وصوّر كل صفحة بزرارها — الصورة بتوصل للمستر مع تسليمك</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {examPageGroups.map(function(g, gi) {
                return (
                  <PagePhotoCapture
                    key={g.key || gi}
                    label={pageButtonLabel(g, gi)}
                    path={(examPagePhotos[takingExam] || {})[String(g.key)] || ''}
                    onUploaded={function(p: string) {
                      setExamPagePhotos(function(prev) {
                        const perExam = { ...(prev[takingExam as string] || {}) }
                        if (p) perExam[String(g.key)] = p
                        else delete perExam[String(g.key)]
                        return { ...prev, [takingExam as string]: perExam }
                      })
                    }}
                    onBusy={function(b: boolean) { setExamPhotoBusy(b) }}
                    disabled={examTimeUp}
                  />
                )
              })}
            </div>
          </div>
        )}
        {!isWorksheetExam && writingQs.length > 0 && (
          <div className="space-y-3">
            {/* (2026-و44) رسالة قصيرة فوق الحل — طلب المستر حرفيًا */}
            <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300 rounded-lg border border-sky-300/60 bg-sky-50/70 dark:bg-sky-950/30 dark:border-sky-800/60 px-3 py-2">
              ✏️ السؤال اللي فيه رسمة: اعمل الرسمة في كشكولك وصوّرها وارفع الصورة 📷. والجدول اكتبه هنا بالكيبورد عادي — الاتنين بيحتسبوا في التصحيح.
            </p>
            {mcqQs.length > 0 && <div className="border-t pt-3"><p className="text-xs font-semibold text-amber-600 dark:text-amber-400">الأسئلة المقالية:</p></div>}
            {writingQs.map(function(item, wi) {
              var q = item.q
              var displayIdx = item.displayIdx
              var pts = (typeof q.points === 'number' && q.points > 0) ? q.points : 5
              var qText = q.question || q.q || ''
              return (
                <Card key={'writing-' + wi} className="border-amber-500/20">
                  <CardContent className="p-4 space-y-3">
                    <p className="font-medium text-sm" style={{ textAlign: 'left' }}>
                      {mcqQs.length > 0 ? mcqQs.length + wi + 1 : wi + 1}. <FractionText text={qText} />
                      <span className="text-muted-foreground text-xs ml-2">({pts} درجات)</span>
                      <Badge variant="outline" className="text-[9px] ml-2 border-amber-500/40 text-amber-600">مقالي</Badge>
                    </p>
                    {/* (25-b2) عند انتهاء الوقت: منع تعديل نهائي — pointer-events +
                        قفل الكيبورد على الـ MathKeyboard من غير لمس الملف بتاعه */}
                    {q.figure && <WorksheetFigure figure={q.figure} />}
                    <div
                      dir="ltr"
                      className={examTimeUp ? 'pointer-events-none select-none opacity-60' : ''}
                      onKeyDownCapture={examTimeUp ? function(e: any) { e.preventDefault(); e.stopPropagation() } : undefined}
                      aria-disabled={examTimeUp || undefined}
                    >
                      <MathKeyboard
                        value={writingAnswers[displayIdx] || ''}
                        onChange={function(val: string) {
                          setWritingAnswers(function(prev) { return { ...prev, [displayIdx]: val } })
                        }}
                        onUploadStateChange={function(busy: boolean) {
                          setExamPhotoBusy(busy)
                        }}
                        placeholder="اكتب إجابتك هنا أو ارفع صورة..."
                        rows={4}
                      />
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* (25-b2) زرار التسليم — نفس المنطق في submitExamNow (والعداد بيستخدم نفس الدالة).
            مفيش disable عند examTimeUp عشان لو التسليم التلقائي فشل شبكة الطالب يقدر يعيد بنفسه */}
        <Button
          className="w-full h-11 sm:h-10"
          disabled={submitting || examPhotoBusy}
          onClick={function() { submitExamNow() }}
        >
          {examPhotoBusy ? <span className="flex items-center justify-center gap-1.5"><Loader2 className="h-4 w-4 animate-spin" /> مستني صورة ورقة الحل تترفع كاملة...</span> : submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : `تسليم الامتحان (${Object.keys(answers).length + Object.keys(writingAnswers).length}/${examQuestions.length})`}
        </Button>

        {/* (2026-و66) مودال التحذير — بيقفل الشاشة لحد ما الطالب يرجع */}
        <AntiCheatModal open={antiCheat.warningOpen} strikes={antiCheat.strikes} onDismiss={antiCheat.dismissWarning} />
      </div>
    )
  }

  // EXAM LIST VIEW
  return (
    <div className="space-y-3">
      {/* (25-b2) الامتحان المجدول مستقبليًا يتجاهل بصمت من القايمة */}
      {exams.filter(function(e) { return !isExamScheduledAhead(e) }).map((exam) => {
        const examResult: any = results.find(r => r.examId === exam.id)
        const isCompleted = examResult || completedExamIds.has(exam.id)
        // مقفول بالتسلسل؟ الامتحان اللي قبله لسه متقدمش (زي الفيديوهات — طلب المستر)
        const isExamSeqLocked = examLockMap[exam.id] === true
        const prevExamId = examPrevMap[exam.id]
        const prevExamTitle = prevExamId ? ((exams.find(function(x) { return x.id === prevExamId }) || ({} as any)).title || '') : ''
        /* 2026-و12 — مفيش نتيجة لحظية ولا تصحيح يتشاف من الطالب */
        let hasQuestions = false
        let parsedQuestions: any[] = []
        try { if ((exam as any).questions) { parsedQuestions = JSON.parse((exam as any).questions); hasQuestions = parsedQuestions.length > 0 } } catch {}
        /* (2026-و115) نهاية المدة عدت؟ الكارت بيبان برسالة «مدة الامتحان خلصت»
           (لسه في مهلة اليومين قبل الاختفاء التلقائي من السيرفر) */
        const isEnded115 = (exam as any).ended === true
        return (
          <Card key={exam.id} className={isEnded115 ? 'border-red-500/30 opacity-75' : isExamSeqLocked ? 'border-red-500/30 opacity-90' : isCompleted ? 'border-emerald-500/30' : ''}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className={"h-9 w-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 " + (isExamSeqLocked ? 'bg-red-500/10' : 'bg-orange-500/10')}>
                    {isExamSeqLocked ? <Lock className="h-4 w-4 text-red-500" /> : <FileText className="h-4 w-4 text-orange-500" />}
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="font-semibold text-sm">{exam.title}</h3>
                    {/* النموذج المخصص للطالب عشوائيًا (لو الامتحان فيه نماذج) */}
                    {(exam as any).modelName && (
                      <Badge className="text-[10px] bg-purple-500 text-white">
                        📄 {(exam as any).modelName}
                      </Badge>
                    )}
                    {/* (25-b2) امتحان عليه وقت محدد — العلامة تظهر قبل ما يبدأ */}
                    {(function() {
                      var tlShow = Number((exam as any).timeLimitMin || 0)
                      return isFinite(tlShow) && tlShow > 0 ? (
                        <Badge variant="outline" className="text-[10px] border-primary/40 text-primary w-fit">⏱ {tlShow} دقيقة</Badge>
                      ) : null
                    })()}
                    {isExamSeqLocked && (
                      <p className="text-[11px] text-red-500 font-bold leading-relaxed">
                        🔒 الامتحان ده هيتفتح أول ما تاخد الامتحان اللي قبله{prevExamTitle ? ' — "' + prevExamTitle + '"' : ''}
                      </p>
                    )}
                    {isCompleted ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                          تم تسليم الامتحان
                        </Badge>
                        {(exam as any).showResult === true && (
                          <ExamResultViewer
                            studentId={studentId}
                            examId={exam.id}
                            examTitle={exam.title}
                            result={examResult}
                          />
                        )}
                      </div>
                    ) : isEnded115 ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className="text-xs bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          ⏰ مدة الامتحان خلصت
                        </Badge>
                      </div>
                    ) : isExamSeqLocked ? (
                      <button
                        type="button"
                        onClick={function() { toast.error('الامتحان ده هيتفتح أول ما تاخد الامتحان اللي قبله — امتحان " ' + (prevExamTitle || 'اللي قبله') + ' " الأول', { duration: 6000 }) }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-500 hover:text-red-600 cursor-not-allowed"
                        aria-label="الامتحان مقفول — هيتفتح أول ما تاخد الامتحان اللي قبله"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        مقفول — سلّم اللي قبله الأول
                      </button>
                    ) : hasQuestions ? (
                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <Button size="sm" className="h-11 sm:h-8" disabled={checkingServer} onClick={function() { handleStartExam(exam, parsedQuestions) }}>{checkingServer ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ابدأ الامتحان'}</Button>
                        {/* (2026-و37) استكمال من مسودة محفوظة بعد reload — نفس الأسئلة بنفس الترتيب وبنفس الإجابات */}
                        {examDrafts[exam.id] && (
                          <Button size="sm" variant="outline" className="h-11 sm:h-8 border-primary/40 text-primary" disabled={checkingServer} title={examDrafts[exam.id].savedAt ? 'آخر حفظ تلقائي: ' + new Date(examDrafts[exam.id].savedAt).toLocaleString('ar-EG') : ''} onClick={function() { handleStartExam(exam, parsedQuestions, examDrafts[exam.id]) }}>
                            كمّل من حيث وقفت
                          </Button>
                        )}
                      </div>
                    ) : (
                      <Badge variant="secondary" className="text-xs">لم يتم بعد</Badge>
                    )}
                    <p className="text-[10px] text-muted-foreground">{new Date(exam.createdAt).toLocaleDateString('ar-EG')}</p>
                  </div>
                </div>
                {exam.filePath && <FileAttachment filePath={exam.filePath} fileType={exam.fileType} />}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/* ========== ANNOUNCEMENTS TAB ========== */
function AnnouncementsTab({ announcements }: { announcements: Announcement[] }) {
  if (announcements.length === 0) return <EmptyState message="لا توجد إعلانات حالياً" />
  return (
    <div className="space-y-3">
      {announcements.map((ann) => (
        <Card key={ann.id} className="border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Megaphone className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-1">
                <h3 className="font-semibold text-sm">{ann.title}</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{ann.content}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(ann.createdAt).toLocaleDateString('ar-EG')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/* ========== DISCUSSIONS TAB ========== */
function DiscussionsTab({ grade, studentId, studentName }: { grade: string; studentId: string; studentName: string }) {
  const { currentStudent } = useAppStore()
  const [items, setItems] = useState<Discussion[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const fetchDiscussions = async () => {
    try {
      const res = await fetch(`/api/discussions?grade=${encodeURIComponent(grade)}&pageSize=100`)
      const data = await res.json()
      setItems(data.discussions || [])
    } catch { toast.error('خطأ في تحميل النقاشات') }
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/discussions?grade=${encodeURIComponent(grade)}&pageSize=100`)
        const data = await res.json()
        if (!cancelled) setItems(data.discussions || [])
      } catch { if (!cancelled) toast.error('خطأ في تحميل النقاشات') }
      if (!cancelled) setLoading(false)
    })()
    return () => { cancelled = true }
  }, [grade])

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: 'smooth' })
  }, [items])

  const handleSend = async () => {
    if (!newMessage.trim()) return
    setSending(true)
    try {
      await fetch('/api/discussions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, studentName: currentStudent?.name || studentName, grade, content: newMessage.trim(), isAdminReply: false }),
      })
      setNewMessage('')
      fetchDiscussions()
      toast.success('تم إرسال رسالتك')
    } catch { toast.error('خطأ في إرسال الرسالة') }
    setSending(false)
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder="اكتب رسالتك أو سؤالك هنا..."
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          className="flex-1"
        />
        <Button onClick={handleSend} disabled={sending || !newMessage.trim()} size="icon">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState message="ابدأ النقاش! اكتب أول رسالة" />
      ) : (
        <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
          {items.map((d) => {
            const isMe = d.studentId === (currentStudent?.id || studentId)
            const isAdmin = d.isAdminReply
            return (
              <div key={d.id} className={`flex ${isAdmin ? 'justify-start' : isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                  isAdmin ? 'bg-primary/15 dark:bg-primary/20 border border-primary/20 rounded-bl-md' :
                  isMe ? 'bg-primary text-primary-foreground rounded-bl-md' :
                  'bg-muted rounded-br-md'
                }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <p className={`text-xs font-medium ${isAdmin ? 'text-primary' : isMe ? 'opacity-75' : 'text-foreground'}`}>{d.studentName}</p>
                    {isAdmin && <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-primary/30 text-primary">المعلم</Badge>}
                  </div>
                  <p className="text-sm leading-relaxed">{d.content}</p>
                  <p className={`text-[10px] mt-1 ${isAdmin ? 'text-primary/60' : isMe ? 'opacity-60' : 'text-muted-foreground'}`}>{new Date(d.createdAt).toLocaleString('ar-EG')}</p>
                </div>
              </div>
            )
          })}
          <div ref={chatEndRef} />
        </div>
      )}
    </div>
  )
}

/* ========== SHARED COMPONENTS ========== */
/* 2026-و19 — «الورق ما بيحملش كله» — المرفق بقى بيتفتح كامل: صورة الورقة
 * قابلة للضغط بتفتح الصورة الأصلية كاملة (تبويب جديد + زوم المتصفح)
 * والـ PDF زرار واضح 44px — والطالب بيشوف الورقة كاملة مش مصغرة 48px */
/* (2026-س1) ملفات جوجل درايف — بتتعرض **مدموجة جوه المنصة** في عارض درايف
 * الداخلي (نافذة كبيرة بتقل الصفحات) + زرار تحميل مباشر — طلب المستر:
 * «تقبل ملفات جوجل درايف وتعرضها» */
function FileAttachment({ filePath, fileType }: { filePath: string; fileType: string }) {
  const isImage = fileType?.startsWith('image/')
  const isPdf = fileType === 'application/pdf'
  /* درايف؟ — عرض مدمج جوه المنصة */
  const [driveOpen, setDriveOpen] = useState(false)
  const isDrive = isDriveUrl(filePath || '')
  if (isDrive) {
    return (
      <>
        <button
          type="button"
          onClick={function () { setDriveOpen(true) }}
          className="inline-flex items-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors text-xs font-bold shrink-0"
        >
          <FileDown className="h-4 w-4" />
          🟢 عرض الملف من جوجل درايف — هنا في المنصة
        </button>
        <DriveViewerDialog
          url={filePath}
          title="ورقة الأسئلة من جوجل درايف"
          open={driveOpen}
          onClose={function () { setDriveOpen(false) }}
        />
      </>
    )
  }
  if (isImage) {
    return (
      <a href={filePath} target="_blank" rel="noopener noreferrer" className="inline-block group align-top" title="اضغط لعرض الورقة كاملة">
        <Image src={filePath} alt="ورقة الامتحان — اضغط للعرض الكامل" width={120} height={96} className="max-h-24 w-auto rounded-lg border group-hover:ring-2 ring-primary/60 transition-all" unoptimized />
        <span className="flex items-center gap-1 text-[11px] font-bold text-primary mt-1">
          <Search className="h-3 w-3" />
          اضغط لعرض الورقة كاملة
        </span>
      </a>
    )
  }
  return (
    <a href={filePath} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-xs font-bold shrink-0">
      <FileDown className="h-4 w-4" />
      {isPdf ? 'افتح الورقة كاملة (PDF)' : 'افتح الملف كامل'}
    </a>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
        <MessageSquare className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-muted-foreground text-sm">{message}</p>
    </div>
  )
}

/* ========== Student Guide - دليل التعامل ========== */
function StudentGuide({ onClose, onEnterPortal }: { onClose: () => void; onEnterPortal: () => void }) {
  const steps = [
    {
      icon: Video,
      title: 'اتفرج على الدروس',
      desc: 'افتح تاب "الدروس" واتفرج على فيديوهات المستر. كل ما تشوف فيديو لآخره، هيتسجل إنك خلصته عشان ترجعله بسهولة.',
      color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30',
    },
    {
      icon: ClipboardList,
      title: 'حل الواجبات',
      desc: 'روح على تاب "الواجبات" وحل الواجبات. كل واجب فيه أسئلة اختيارات أو أسئلة مقالية، تقدر ترفع صورة لحلك في المقالية.',
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30',
    },
    {
      icon: FileText,
      title: 'ادخل الامتحانات',
      desc: 'تاب "الامتحانات" فيه كل الامتحانات اللي المستر نزلها لصفك. اضغط على الامتحان وادخل حل الأسئلة، ونتيجتك هتظهر لمستر شريف بعد ما تسلّم.',
      color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30',
    },
    {
      icon: Megaphone,
      title: 'التنبيهات',
      desc: 'تاب "التنبيهات" فيه كل الإعلانات المهمة من المستر - مواعيد، أخبار، وملاحظات مهمة. دايماً تابعها.',
      color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30',
    },
    {
      icon: MessageSquare,
      title: 'اسأل زملاءك',
      desc: 'تاب "المجتمع" تقدر تسأل أي سؤال وتشارك مع زملائك في نفس الصف. المستر بيرد عليكوا كمان.',
      color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30',
    },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={function(e) { e.stopPropagation() }}>
        <CardContent className="p-6 space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center">
                <HelpCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-bold text-base">دليل التعامل</h2>
                <p className="text-[10px] text-muted-foreground">إزاي تستخدم صفحتك</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Steps */}
          <div className="space-y-3">
            {steps.map(function(step, i) {
              return (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-card">
                  <div className={"h-9 w-9 rounded-lg flex items-center justify-center shrink-0 " + step.color}>
                    <step.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold bg-muted text-muted-foreground rounded-full h-5 w-5 flex items-center justify-center shrink-0">{i + 1}</span>
                      <h3 className="font-semibold text-sm">{step.title}</h3>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Footer tip */}
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/15">
            <p className="text-xs text-foreground leading-relaxed">
              <span className="font-bold">نصيحة:</span> لو لقيت واجب أو امتحان مكتوب عليه "محتاجة تتسلم" أو "لسه متقدمتش" يبقى لازم تخلصه. اضغط عليه وادخل تخلصه على طول.
            </p>
          </div>

          {/* CTA */}
          <Button onClick={onEnterPortal} className="w-full gap-2 min-h-[44px] font-semibold">
            <Rocket className="h-4 w-4" />
            يلا نبدأ
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}


/* ========== Countdown Timer for scheduled videos (الجدولة القديمة) ========== */
function CountdownTimer({ unlockAt }: { unlockAt: Date }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 })

  useEffect(() => {
    var interval = setInterval(function() {
      var now = Date.now()
      var diff = unlockAt.getTime() - now
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 })
        clearInterval(interval)
        return
      }
      var days = Math.floor(diff / (1000 * 60 * 60 * 24))
      var hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      var minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      var seconds = Math.floor((diff % (1000 * 60)) / 1000)
      setTimeLeft({ days, hours, minutes, seconds })
    }, 1000)
    return function() { clearInterval(interval) }
  }, [unlockAt])

  return (
    <div className="flex items-center justify-center gap-2 text-white">
      {timeLeft.days > 0 && (
        <div className="text-center">
          <div className="text-2xl font-bold bg-white/10 rounded-lg px-2 py-1 min-w-[40px]">{timeLeft.days}</div>
          <div className="text-[9px] text-white/70">يوم</div>
        </div>
      )}
      <div className="text-center">
        <div className="text-2xl font-bold bg-white/10 rounded-lg px-2 py-1 min-w-[40px]">{String(timeLeft.hours).padStart(2, '0')}</div>
        <div className="text-[9px] text-white/70">ساعة</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold bg-white/10 rounded-lg px-2 py-1 min-w-[40px]">{String(timeLeft.minutes).padStart(2, '0')}</div>
        <div className="text-[9px] text-white/70">دقيقة</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold bg-white/10 rounded-lg px-2 py-1 min-w-[40px]">{String(timeLeft.seconds).padStart(2, '0')}</div>
        <div className="text-[9px] text-white/70">ثانية</div>
      </div>
    </div>
  )
}
