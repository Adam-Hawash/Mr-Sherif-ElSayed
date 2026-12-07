'use client'

// ============================================================
// RejectedStudentsPanel — تاب «الطلاب المرفوضين» (طلب المستر الحرفي):
//   «عايز تاب في صفحة الأدمن أعرف مين الطلاب المرفوضة
//    وأقدر أقبلها تاني» — بيعرض كل الحسابات المرفوضة
//    (اترفضت بالحارس القديم أو بمراجعة الدفع أو إيقاف إداري)
//    مع زرار «قبول تاني» يرجّع الحساب شغال فورًا،
//    وزرار حذف نهائي لمن بيقفل الحساب بحكم نهائي.
// ============================================================
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { CheckCircle2, Trash2, Search, ShieldBan, Smartphone, Monitor, Tablet } from 'lucide-react'

type RejectedStudent = {
  id: string
  name: string
  phone: string
  grade: string
  status: string
  parentName?: string
  parentPhone?: string
  loginCount?: number
  createdAt?: string
  updatedAt?: string
}

export function RejectedStudentsPanel({ onStatsRefresh }: { onStatsRefresh?: () => void }) {
  const [students, setStudents] = useState<RejectedStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true)
    try {
      /* حالة الرفض القديمة كانت بتتكتب «rejected» و«refused» حسب النسخة — بنجيب الاتنين */
      const [r1, r2] = await Promise.all([
        fetch('/api/students?status=rejected&pageSize=1000').then((res) => res.json()).catch(() => ({})),
        fetch('/api/students?status=refused&pageSize=1000').then((res) => res.json()).catch(() => ({})),
      ])
      const a = (r1 && r1.students) || []
      const b = (r2 && r2.students) || []
      const seen = new Set(a.map((s: any) => s.id))
      setStudents([...a, ...b.filter((s: any) => !seen.has(s.id))])
    } catch {
      toast.error('خطأ في تحميل الطلاب المرفوضين')
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const q = search.trim().toLowerCase()
  const list = q
    ? students.filter(function (s) {
        return (
          (s.name || '').toLowerCase().indexOf(q) !== -1 ||
          (s.phone || '').indexOf(q) !== -1 ||
          (s.parentName || '').toLowerCase().indexOf(q) !== -1 ||
          (s.parentPhone || '').indexOf(q) !== -1 ||
          (s.grade || '').toLowerCase().indexOf(q) !== -1
        )
      })
    : students

  /* قبول تاني — الحساب يرجع approved ويقدر يسجل دخول فورًا */
  const restore = async (id: string, name: string) => {
    setBusyId(id)
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      })
      if (!res.ok) throw new Error()
      toast.success(`تم قبول «${name}» تاني — الحساب رجع شغال ✅`)
      load(false)
      if (onStatsRefresh) onStatsRefresh()
    } catch {
      toast.error('خطأ في إرجاع الحساب — جرّب تاني')
    }
    setBusyId('')
  }

  const removeForever = async (id: string, name: string) => {
    if (!window.confirm(`حذف «${name}» نهائيًا بكل بياناته؟ ما يقدر يترجعش بعدها.`)) return
    setBusyId(id)
    try {
      const res = await fetch(`/api/students/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast.success('تم حذف الطالب نهائيًا')
      load(false)
      if (onStatsRefresh) onStatsRefresh()
    } catch {
      toast.error('خطأ في حذف الطالب')
    }
    setBusyId('')
  }

  const deviceIcon = (t?: string) =>
    t === 'computer' ? <Monitor className="h-3.5 w-3.5" /> : t === 'tablet' ? <Tablet className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldBan className="h-5 w-5 text-red-600 dark:text-red-400" />
            <div>
              <CardTitle className="text-base">الطلاب المرفوضين</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                الحسابات المرفوضة (حارس أدوات المطوّر القديم أو رفض دفع أو إيقاف إداري) — زرار «قبول تاني» يرجّع الحساب شغال فورًا
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={students.length > 0 ? 'destructive' : 'secondary'}>{students.length} مرفوض</Badge>
            <div className="relative">
              <Search className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بالاسم أو رقم الطالب أو ولي الأمر..."
                className="pr-9 w-56"
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">جاري تحميل الطلاب المرفوضين…</p>
        ) : list.length === 0 ? (
          <div className="py-10 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500 mb-3" />
            <p className="font-bold text-sm">مفيش طلاب مرفوضين 🎉</p>
            <p className="text-xs text-muted-foreground mt-2">
              كل الحسابات في حالة سليمة — أي حساب يُرفض هيظهر هنا عشان ترجعه بضغطة واحدة
            </p>
          </div>
        ) : (
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الطالب</TableHead>
                  <TableHead>الصف</TableHead>
                  <TableHead>ولي الأمر</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>آخر تحديث</TableHead>
                  <TableHead className="text-left">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-bold text-sm">{s.name}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">{s.phone}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{s.grade || '—'}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-xs font-medium">{s.parentName || '—'}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">{s.parentPhone || ''}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">مرفوض</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('ar-EG') : '—'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={busyId === s.id}
                          onClick={() => restore(s.id, s.name)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          قبول تاني
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === s.id}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => removeForever(s.id, s.name)}
                        >
                          <Trash2 className="h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
          بعد «قبول تاني» الطالب يقدر يسجل دخول فورًا بنفس رقمه وكلمة سره — والرفض القديم بيتشال نهائيًا من سجل الحالة.
        </p>
      </CardContent>
    </Card>
  )
}
