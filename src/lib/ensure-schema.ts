// @ts-nocheck
// Shared database self-repair: full schema DDL (tables + columns + fixes).
// Used by /api/setup-db (manual) and /api/health (auto-heal when tables are
// missing) so a freshly-swapped database repairs itself instead of 500ing
// every API (the "الفديو مش شغال" outage class).
import { createClient } from '@libsql/client'

export function makeLibsqlClient() {
  var dbUrl = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || ''
  var authToken = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || ''
  if (!dbUrl) return null
  return createClient({ url: dbUrl, authToken: authToken || undefined })
}

export var SCHEMA_TABLES = [
  'CREATE TABLE IF NOT EXISTS StudentGroup (id TEXT PRIMARY KEY, name TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS VideoGroupSchedule (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, groupId TEXT NOT NULL, unlockAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Admin (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL DEFAULT "Admin", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Student (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, password TEXT NOT NULL DEFAULT "", grade TEXT NOT NULL, status TEXT NOT NULL DEFAULT "pending", parentName TEXT NOT NULL DEFAULT "", parentPhone TEXT NOT NULL DEFAULT "", loginCount INTEGER NOT NULL DEFAULT 0, lastLogin DATETIME, isPaidAccess INTEGER NOT NULL DEFAULT 0, deviceId TEXT NOT NULL DEFAULT "", deviceFp TEXT NOT NULL DEFAULT "", deviceTraits TEXT NOT NULL DEFAULT "", creationDeviceId TEXT NOT NULL DEFAULT "", creationDeviceFp TEXT NOT NULL DEFAULT "", deviceType TEXT NOT NULL DEFAULT "", allowAllDevices INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS StudentActivity (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, action TEXT NOT NULL, details TEXT DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE)',
  'CREATE TABLE IF NOT EXISTS Video (id TEXT PRIMARY KEY, title TEXT NOT NULL, url TEXT DEFAULT "", filePath TEXT DEFAULT "", fileType TEXT DEFAULT "", thumbnail TEXT DEFAULT "", grade TEXT NOT NULL, price REAL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Homework (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT "", filePath TEXT DEFAULT "", fileType TEXT DEFAULT "", thumbnail TEXT DEFAULT "", answerKeyPath TEXT DEFAULT "", answerKeyType TEXT DEFAULT "", grade TEXT NOT NULL, questions TEXT DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Exam (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT "", filePath TEXT DEFAULT "", fileType TEXT DEFAULT "", thumbnail TEXT DEFAULT "", answerKeyPath TEXT DEFAULT "", answerKeyType TEXT DEFAULT "", grade TEXT NOT NULL, questions TEXT DEFAULT "", passScore REAL DEFAULT 50, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS ExamResult (id TEXT PRIMARY KEY, examId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, submittedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, answers TEXT DEFAULT \'\', writingGrades TEXT DEFAULT \'\', FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE, FOREIGN KEY (examId) REFERENCES Exam(id) ON DELETE CASCADE)',
  'CREATE TABLE IF NOT EXISTS Announcement (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT "", grade TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Discussion (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, studentName TEXT NOT NULL, grade TEXT NOT NULL, content TEXT NOT NULL, isAdminReply INTEGER NOT NULL DEFAULT 0, likes INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS SiteConfig (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, value TEXT DEFAULT "", updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Media (id TEXT PRIMARY KEY, filename TEXT NOT NULL, filePath TEXT NOT NULL, fileType TEXT NOT NULL, fileSize TEXT DEFAULT "", data TEXT DEFAULT "", category TEXT DEFAULT "general", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS VideoProgress (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, videoId TEXT NOT NULL, watchedSeconds REAL DEFAULT 0, totalSeconds REAL DEFAULT 0, completed INTEGER NOT NULL DEFAULT 0, lastWatchedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(studentId, videoId))',
  'CREATE TABLE IF NOT EXISTS GalleryImage (id TEXT PRIMARY KEY, title TEXT DEFAULT "", filePath TEXT DEFAULT "", type TEXT DEFAULT "image", videoUrl TEXT DEFAULT "", thumbnail TEXT DEFAULT "", sortOrder INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS Payment (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, studentName TEXT DEFAULT "", studentPhone TEXT DEFAULT "", studentGrade TEXT DEFAULT "", method TEXT DEFAULT "", amount REAL DEFAULT 0, videoId TEXT DEFAULT "", videoTitle TEXT DEFAULT "", receiptPath TEXT DEFAULT "", receiptType TEXT DEFAULT "", status TEXT NOT NULL DEFAULT "pending", note TEXT DEFAULT "", reviewedAt DATETIME, reviewedBy TEXT DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE)',
  'CREATE TABLE IF NOT EXISTS VideoAccess (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, studentId TEXT NOT NULL, grantedBy TEXT NOT NULL DEFAULT "admin", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(videoId, studentId))',
  'CREATE TABLE IF NOT EXISTS PlayTicket (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, studentId TEXT DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, expiresAt DATETIME NOT NULL, consumed INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS Complaint (id TEXT PRIMARY KEY, studentId TEXT DEFAULT "", studentName TEXT DEFAULT "", phone TEXT DEFAULT "", grade TEXT DEFAULT "", message TEXT NOT NULL, summary TEXT DEFAULT "", source TEXT NOT NULL DEFAULT "student", status TEXT NOT NULL DEFAULT "new", reply TEXT DEFAULT "", reviewedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  // (2026-و37) حساب ولي الأمر — مربوط بحساب ابنه بـ studentId (زي ما هو في Student.parentPhone)
  'CREATE TABLE IF NOT EXISTS Parent (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT "", phone TEXT NOT NULL UNIQUE, password TEXT NOT NULL DEFAULT "", studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  /* (2026-و79) ولي الأمر بعدة أبناء — كل الأبناء المدموجين في حساب واحد */
  'CREATE TABLE IF NOT EXISTS ParentStudent (id TEXT PRIMARY KEY, parentId TEXT NOT NULL, studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(parentId, studentId))',
  // (2026-و40) الكتب والملازم — مكتبة PDF للطالب (تاب أدمن + تاب طالب)
  // (و43) sourceUrl = لينك خارجي للكتب الكبيرة (بدل تخزين الملف نفسه)
  'CREATE TABLE IF NOT EXISTS Book (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT \'\', filePath TEXT NOT NULL DEFAULT \'\', sourceUrl TEXT NOT NULL DEFAULT \'\', fileName TEXT NOT NULL DEFAULT \'\', fileType TEXT NOT NULL DEFAULT \'application/pdf\', sizeBytes INTEGER NOT NULL DEFAULT 0, grade TEXT NOT NULL DEFAULT \'\', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)',
  // (2026-و44) الإشعارات — رد الشكوى/الكتب الجديدة/امتحانات وواجبات جديدة
  'CREATE TABLE IF NOT EXISTS Notification (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, type TEXT NOT NULL DEFAULT \'general\', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT \'\', read INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  /* (2026-و89) اشتراكات Web Push لولي الأمر — الإشعار الخارجي بقى إشعار براوزر حقيقي
     (مش واتساب — طلب المستر) — كل صف = جهاز مشترك لرقم ولي أمر مطبّع */
  'CREATE TABLE IF NOT EXISTS ParentPushSubscription (id TEXT PRIMARY KEY, parentId TEXT NOT NULL DEFAULT \'\', endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL DEFAULT \'\', auth TEXT NOT NULL DEFAULT \'\', userAgent TEXT NOT NULL DEFAULT \'\', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE INDEX IF NOT EXISTS idx_pps_parent ON ParentPushSubscription(parentId)',
  /* (2026-ز13) ساحة التحدي — نقل DDL من Maths-Genius (النسخة المرجعية الأكمل):
     الساحة كانت موجودة في الكود من و66 بس بدون DDL هنا — على DB جديد كانت هتكسر «no such table».
     (2026-و66) غرف الجروبات + اللاعبين + تحدي المستر + الفلاش كاردز
     (2026-و88) timed (بوقت/من غير وقت) + qSeconds (ثواني السؤال الواحد للأسئلة العامة) */
  'CREATE TABLE IF NOT EXISTS BattleRoom (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, title TEXT DEFAULT \'\', hostPlayerId TEXT DEFAULT \'\', status TEXT NOT NULL DEFAULT \'lobby\', questions TEXT NOT NULL DEFAULT \'[]\', currentIndex INTEGER NOT NULL DEFAULT 0, questionStartAt TEXT NOT NULL DEFAULT \'0\', startedAt TEXT DEFAULT \'\', mode TEXT DEFAULT \'general\', difficulty TEXT DEFAULT \'mixed\', cardSeconds INTEGER DEFAULT 15, timed INTEGER DEFAULT 1, qSeconds INTEGER DEFAULT 25, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS BattlePlayer (id TEXT PRIMARY KEY, roomId TEXT NOT NULL, name TEXT NOT NULL, token TEXT DEFAULT \'\', isHost INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, answers TEXT NOT NULL DEFAULT \'{}\', lastSeen TEXT NOT NULL DEFAULT \'0\', studentId TEXT DEFAULT \'\', qIndex INTEGER DEFAULT 0, qStartAt TEXT DEFAULT \'\', finishedAt TEXT DEFAULT \'\', finished INTEGER DEFAULT 0, status TEXT DEFAULT \'active\', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS TeacherChallenge (id TEXT PRIMARY KEY, title TEXT NOT NULL, question TEXT NOT NULL, options TEXT NOT NULL DEFAULT \'[]\', correctIndex INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 30, durationMin INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, closesAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS ChallengeEntry (id TEXT PRIMARY KEY, challengeId TEXT NOT NULL, studentId TEXT DEFAULT \'\', name TEXT NOT NULL, isTeacher INTEGER NOT NULL DEFAULT 0, choice INTEGER NOT NULL DEFAULT -1, correct INTEGER NOT NULL DEFAULT 0, timeMs INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS FlashcardScore (id TEXT PRIMARY KEY, studentId TEXT DEFAULT \'\', name TEXT NOT NULL, score INTEGER NOT NULL DEFAULT 0, correctCount INTEGER NOT NULL DEFAULT 0, totalCards INTEGER NOT NULL DEFAULT 10, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  /* (2026-و66) الخرائط الذهنية التفاعلية */
  'CREATE TABLE IF NOT EXISTS MindMap (id TEXT PRIMARY KEY, videoId TEXT DEFAULT \'\', title TEXT NOT NULL, sourceType TEXT DEFAULT \'youtube\', sourceUrl TEXT DEFAULT \'\', sourceName TEXT DEFAULT \'\', data TEXT NOT NULL DEFAULT \'{}\', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  /* (2026-و68) بنك أسئلة التحدي — المستر يرفع ملفات → استخراج إنجليزي →
     الطالب ياخد أسئلة عشوائية من كل الملفات + محاولات محفوظة بلوحة ترتيب */
  'CREATE TABLE IF NOT EXISTS ChallengeBankQuestion (id TEXT PRIMARY KEY, fileName TEXT DEFAULT \'\', question TEXT NOT NULL, options TEXT NOT NULL DEFAULT \'[]\', correctIndex INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 10, active INTEGER NOT NULL DEFAULT 1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS ChallengeAttempt (id TEXT PRIMARY KEY, studentId TEXT DEFAULT \'\', name TEXT NOT NULL, score INTEGER NOT NULL DEFAULT 0, correctCount INTEGER NOT NULL DEFAULT 0, totalQuestions INTEGER NOT NULL DEFAULT 10, timeMs INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  /* (و70-ج) كروت الفلاش بتاعة المستر — «تحدي على الـ flash cards والحاجات
     اللي احنا بنحطها» — الأمام سؤال والظهر إجابة (بالإنجليزي) والطالب
     بيتحدي عليها بنفس مؤقت الفلاش كاردز ولوحة الشرف */
  'CREATE TABLE IF NOT EXISTS FlashcardCard (id TEXT PRIMARY KEY, fileName TEXT DEFAULT \'\', front TEXT NOT NULL, back TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
]

var SCHEMA_COLUMNS = [
  /* (2026-و38) ميعاد المجموعة — طلب المستر: كل مجموعة لازم ليها وقت */
  ['StudentGroup', 'meetingTime', 'TEXT', "DEFAULT ''"],
  ['Student', 'password', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'isPaidAccess', 'INTEGER', 'NOT NULL DEFAULT 0'],
  ['Student', 'parentName', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'parentPhone', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'deviceId', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'deviceFp', 'TEXT', "NOT NULL DEFAULT ''"],
  // مكوّنات الجهاز الخام (JSON) — للمطابقة الذكية عند تعرّف نفس الجهاز
  ['Student', 'deviceTraits', 'TEXT', "NOT NULL DEFAULT ''"],
  // جهاز إنشاء الحساب — ثابت: بيتكتب وقت التسجيل بس والدخول بيتحقق ضده حصريًا
  ['Student', 'creationDeviceId', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'creationDeviceFp', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'deviceType', 'TEXT', "NOT NULL DEFAULT ''"],
  ['Student', 'allowAllDevices', 'INTEGER', 'NOT NULL DEFAULT 0'],
  ['Video', 'price', 'REAL', 'DEFAULT 0'],
  ['Video', 'fileType', 'TEXT', "DEFAULT ''"],
  ['Video', 'thumbnail', 'TEXT', "DEFAULT ''"],
  /* (2026-ص2) ملاحظة المستر على الدرس — بتظهر للطالب أول ما يفتح الدرس */
  ['Video', 'note', 'TEXT', "DEFAULT ''"],
  ['Video', 'noteUpdatedAt', 'DATETIME', ''],
  // nativeEmbed (كود HTML embed) اتلغت 2026-و4 بطلب المستر — العمود مش بيتضاف في قواعد جديدة
  ['Homework', 'questions', 'TEXT', "DEFAULT ''"],
  ['Homework', 'answerKeyPath', 'TEXT', "DEFAULT ''"],
  ['Homework', 'answerKeyType', 'TEXT', "DEFAULT ''"],
  ['Homework', 'thumbnail', 'TEXT', "DEFAULT ''"],
  ['Homework', 'fileType', 'TEXT', "DEFAULT ''"],
  ['Homework', 'content', 'TEXT', "DEFAULT ''"],
  ['Exam', 'questions', 'TEXT', "DEFAULT ''"],
  ['Exam', 'answerKeyPath', 'TEXT', "DEFAULT ''"],
  ['Exam', 'answerKeyType', 'TEXT', "DEFAULT ''"],
  ['Exam', 'thumbnail', 'TEXT', "DEFAULT ''"],
  ['Exam', 'fileType', 'TEXT', "DEFAULT ''"],
  ['Exam', 'content', 'TEXT', "DEFAULT ''"],
  // نماذج الامتحان العشوائية (JSON array) — كل طالب بيشوف نموذج واحد عشوائي
  ['Exam', 'models', 'TEXT', "DEFAULT ''"],
  // طريقة التوزيع (2026-و): random = عشوائي ثابت لكل طالب | fixed = نموذج واحد للكل
  ['Exam', 'modelMode', 'TEXT', "DEFAULT 'random'"],
  ['Exam', 'fixedModel', 'TEXT', "DEFAULT ''"],
  ['Exam', 'passScore', 'REAL', 'DEFAULT 50'],
  /* (2026-و115) نهاية مدة الامتحان — «مدة الامتحان خلصت» ليومين ثم اختفاء تلقائي */
  ['Exam', 'endsAt', 'DATETIME', ''],
  ['ExamResult', 'score', 'REAL', 'DEFAULT 0'],
  ['ExamResult', 'maxScore', 'REAL', 'DEFAULT 100'],
  ['ExamResult', 'answers', 'TEXT', "DEFAULT ''"],
  ['ExamResult', 'writingGrades', 'TEXT', "DEFAULT ''"],
  ['Announcement', 'content', 'TEXT', "DEFAULT ''"],
  ['Discussion', 'likes', 'INTEGER', 'NOT NULL DEFAULT 0'],
  ['Discussion', 'isAdminReply', 'INTEGER', 'NOT NULL DEFAULT 0'],
  ['Media', 'data', 'TEXT', "DEFAULT ''"],
  ['Media', 'category', 'TEXT', "DEFAULT 'general'"],
  ['Media', 'fileSize', 'TEXT', "DEFAULT ''"],
  ['GalleryImage', 'type', 'TEXT', "DEFAULT 'image'"],
  ['GalleryImage', 'videoUrl', 'TEXT', "DEFAULT ''"],
  // (و45) صورة مصغرة لعناصر الفيديو في المعرض — أوتوماتيك من اليوتيوب + قابلة للتعديل
  ['GalleryImage', 'thumbnail', 'TEXT', "DEFAULT ''"],
  ['GalleryImage', 'sortOrder', 'INTEGER', 'NOT NULL DEFAULT 0'],
  ['Payment', 'studentPhone', 'TEXT', "DEFAULT ''"],
  ['Payment', 'studentGrade', 'TEXT', "DEFAULT ''"],
  ['Payment', 'method', 'TEXT', "DEFAULT ''"],
  ['Payment', 'receiptType', 'TEXT', "DEFAULT ''"],
  ['Payment', 'note', 'TEXT', "DEFAULT ''"],
  ['Payment', 'reviewedAt', 'DATETIME', ''],
  ['Payment', 'reviewedBy', 'TEXT', "DEFAULT ''"],
  // (2026-و29) نظام المجموعات — عمود مجموعة الطالب + استهداف المجموعات للامتحانات والواجبات
  ['Student', 'groupId', 'TEXT', "DEFAULT ''"],
  ['Exam', 'targetGroupIds', 'TEXT', "DEFAULT ''"],
  ['Homework', 'targetGroupIds', 'TEXT', "DEFAULT ''"],
  // (و43) الكتب بلينك خارجي — عمود جديد على Book للقواعد الموجودة
  // (بينفذ كـ: ALTER TABLE Book ADD COLUMN sourceUrl TEXT NOT NULL DEFAULT '')
  ['Book', 'sourceUrl', 'TEXT', "NOT NULL DEFAULT ''"],
  // (2026-ز13) حرّاس ALTER للساحة — منقولة من Maths-Genius (L148-172):
  // لقواعد قديمة عندها الجداول من و66 من غير الأعمدة اللي دخلت بعدين
  // (2026-و68-إضافي) فيديو المستر في تحدي المستر — طلب المستر: «يصور فيديو ويعمله
  // في التحديات» — videoUrl: لينك يوتيوب خام أو مسار /api/files/<id> لملف مرفوع،
  // videoType: 'youtube' | 'file' | '' (فاضي = مفيش فيديو — الواجهة بتخفي البلوك)
  ['TeacherChallenge', 'videoUrl', 'TEXT', "DEFAULT ''"],
  ['TeacherChallenge', 'videoType', 'TEXT', "DEFAULT ''"],
  /* (و72) السباق الفردي في تحدي الجروبات — كل لاعب ليه مؤقت وسؤال مستقل:
     BattlePlayer.studentId (ربط الحساب + منع العودة بعد الخروج)
     qIndex/qStartAt (سؤالي الحالي وبدايته — تقدم لكل لاعب لوحده)
     finished/finishedAt (خلّص؟ وإمتى — لترتيب «مين خلّص الأول»)
     status (active | left — الخروج من أي مرحلة)
     BattleRoom.startedAt (بداية السباق — ساعة التوقيت) mode/difficulty/cardSeconds (خيارات الغرفة) */
  ['BattlePlayer', 'studentId', 'TEXT', "DEFAULT ''"],
  ['BattlePlayer', 'qIndex', 'INTEGER', 'DEFAULT 0'],
  ['BattlePlayer', 'qStartAt', 'TEXT', "DEFAULT ''"],
  ['BattlePlayer', 'finishedAt', 'TEXT', "DEFAULT ''"],
  ['BattlePlayer', 'finished', 'INTEGER', 'DEFAULT 0'],
  ['BattlePlayer', 'status', 'TEXT', "DEFAULT 'active'"],
  ['BattleRoom', 'startedAt', 'TEXT', "DEFAULT ''"],
  ['BattleRoom', 'mode', 'TEXT', "DEFAULT 'general'"],
  ['BattleRoom', 'difficulty', 'TEXT', "DEFAULT 'mixed'"],
  ['BattleRoom', 'cardSeconds', 'INTEGER', 'DEFAULT 15'],
  // (2026-و88) وضع التوقيت في تحدي الجروبات — طلب المستر: في الأسئلة العامة
  // «يقدر يحدد السؤال يبقى بوقت ولا من غير وقت ويختار الوقت بتاعه قد ايه»
  ['BattleRoom', 'timed', 'INTEGER', 'DEFAULT 1'],
  ['BattleRoom', 'qSeconds', 'INTEGER', 'DEFAULT 25'],
]

var SCHEMA_FIXES = [
  'UPDATE Student SET password = \'\' WHERE password IS NULL',
  'UPDATE Student SET isPaidAccess = 0 WHERE isPaidAccess IS NULL',
  'UPDATE Student SET deviceId = \'\' WHERE deviceId IS NULL',
  'UPDATE Student SET deviceFp = \'\' WHERE deviceFp IS NULL',
  'UPDATE Student SET creationDeviceId = \'\' WHERE creationDeviceId IS NULL',
  'UPDATE Student SET creationDeviceFp = \'\' WHERE creationDeviceFp IS NULL',
  'UPDATE Student SET deviceTraits = \'\' WHERE deviceTraits IS NULL',
  'UPDATE Student SET deviceType = \'\' WHERE deviceType IS NULL',
  // ===== (و80) شيل ترحيلات القيم الإجبارية على SiteConfig (اسم المنصة/حقوق الفوتر) =====
  // كانت بتفرض نصًا محددًا في مفاتيح البراند كل ما بصمة السكيما تتغير (كل نشر)
  // فبتلغي أي تعديل يعمله الأدمن من لوحة التحكم — وده سبب «التغييرات بترجع بعد
  // الـ reload». التصحيحات القديمة اتنفذت فعلًا على قاعدة الإنتاج من النشرات السابقة
  // فمش محتاجين نكررها — والقراءة في /api/config بقت ترجع قيم الداتابيز زي ما هي.
  // ===== تصحيح إملائي لاسم المطور «Adham Hawash» → «Adam Hawash» (idempotent) =====
  // المفاتيح المتأثرة (footer_made_by_label / hero_developer_label وغيرها)
  // بتتصحح نهائيًا في الداتابيز — والقراءة في /api/config بترجع القيم زي ما هي.
  // التصحيح ده بيشتغل بس على القيم القديمة اللي فيها التهجئة الغلط «Adham» —
  // التهجئة الصحيحة «Adam Hawash» (أو أي تعديل للأدمن) مش بتتلمس خالص.
  "UPDATE SiteConfig SET value = REPLACE(value, 'Adham Hawash', 'Adam Hawash') WHERE (key LIKE '%made_by%' OR key LIKE '%developer_label%') AND value LIKE '%Adham Hawash%'",
  // ===== ترحيل لمرة واحدة (idempotent) =====
  // الحسابات الموجودة اللي ملهاش ربط إنشاء: نثبّت الربط الحالي كـ"جهاز إنشاء"
  // عشان مفيش حساب يتحجب فجأة بعد الترقية. الربط ده بعدها **ثابت** — أي جهاز
  // غريب بيتمنع، والمستر يقدر يعمل "فك الربط" من لوحة التحكم لأي طالب.
  // مستثنى: القيم القديمة الفاشلة (null/undefined/dev_null/none) — الحسابات دي
  // هتتربط بأول جهاز يدخل بيه زي قبل بالظبط.
  "UPDATE Student SET creationDeviceId = deviceId, creationDeviceFp = deviceFp WHERE (creationDeviceId IS NULL OR creationDeviceId = '') AND ((deviceId IS NOT NULL AND deviceId != '' AND deviceId NOT IN ('null','undefined','dev_null','none')) OR (deviceFp IS NOT NULL AND deviceFp != '' AND deviceFp NOT IN ('null','undefined')))",
  'UPDATE Student SET allowAllDevices = 0 WHERE allowAllDevices IS NULL',
  'UPDATE Video SET price = 0 WHERE price IS NULL',
  'UPDATE Exam SET passScore = 50 WHERE passScore IS NULL',
  'UPDATE ExamResult SET score = 0 WHERE score IS NULL',
  'UPDATE ExamResult SET maxScore = 100 WHERE maxScore IS NULL',
  'UPDATE Payment SET amount = 0 WHERE amount IS NULL',
  // ===== (ز16) إزالة تكرار SiteConfig قبل إنشاء الفهرس الفريد — علة 500 في upsert على جداول قديمة
  // بنحتفظ بأحدث صف لكل مفتاح (أكبر rowid) — لو مفيش تكرار الاستعلام مش بيمسح حاجة (idempotent)
  'DELETE FROM SiteConfig WHERE rowid NOT IN (SELECT MAX(rowid) FROM SiteConfig GROUP BY key)',

  // ===== (2026-ر27) وصف المنصة تحت اسم المستر = «الماث أسهل مع مستر شريف» =====
  // طلب المستر حرفيًا: «شيل الكلمة دي اللي هي يو اتشيك دي… وتكتب لي الماث أسهل مع مستر شريف».
  // ⚠️ درس ر26 المُتحقق لايف على الإنتاج: SCHEMA_FIXES بتتنفذ **متوازية** بـ Promise.all —
  // أي ترحيل «لمرة واحدة بفلاغ» (UPDATE بيتحقق من NOT EXISTS للفلاغ + INSERT بتاع
  // الفلاغ في نفس الدفعة) بيتسابق مع نفسه: الـ INSERT بيكسب السباق فالشرط بيفشل
  // والتحديث عمره ما بيحصل — والوصف فضل «الماث أصعب» رغم إصلاح الترتيب في ر26.
  // الحل النهائي بلا فلاشات وبلا سباقات: تحديث واحد idempotent مشروط **بالقيمة
  // القديمة نفسها** — بيستبدل بس القيم القديمة المعروفة (الماث أصعب / الرياضيات
  // بقت أسهل / فاضي) وأي تعديل مخصص من الأدمن بعدها بيفضل زي ما هو، والقيمة
  // الجديدة نفسها ما بتطابقش الشرط فما بتتستبدلش بتاني.
  "UPDATE SiteConfig SET value = 'الماث أسهل مع مستر شريف', updatedAt = CURRENT_TIMESTAMP WHERE key = 'navbar_subtitle' AND (value LIKE '%أصعب%' OR value LIKE '%الرياضيات بقت أسهل%' OR value = '' OR value IS NULL)",
  // ===== (2026-ر26) تنظيف أثر «[ui-check]» من قيم الكونفج المخزّنة في الداتابيز =====
  // المستر شايف «Mr. Sherif ElSayed [ui-check]» و«الماث أصعب [ui-check]» على كل متصفح
  // وجهاز — الأثر مش في الكود خالص (اتأكدنا على النسخة المرفوعة origin/main)، ده مخزّن
  // في جدول SiteConfig نفسه. التنظيف idempotent بالكامل: لما الأثر يختفي شرط LIKE
  // مش هيلاقي حاجة تاني فتعديلات الأدمن اللي جاية بتفضل زي ما هي — ولو القيمة بقت
  // فاضية بعد التنظيف النافبار بيرجع للفولباك الأصلي تلقائيًا (|| 'Mr. Sherif ElSayed').
  // ✓ متحقق لايف على الإنتاج 2026-12-08: الاسم رجع نضيف «Mr. Sherif ElSayed».
  "UPDATE SiteConfig SET value = TRIM(REPLACE(value, '[ui-check]', '')), updatedAt = CURRENT_TIMESTAMP WHERE value LIKE '%[ui-check]%'",

]

/* ============================================================
 * 2026-و23 — الفهارس الناقصة (بيئة SQLite مش بتعمل فهارس تلقائية
 * للـ Foreign Keys) — لوحة «طلابي» كانت بتعمل count/groupBy على
 * StudentActivity و ExamResult بفل سكان على كل الصفوف. الفهارس دي
 * بتخلي الاستعلامات فورية مهما كبر حجم السجلات.
 * ============================================================ */
export var SCHEMA_INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_student_activity_student ON StudentActivity(studentId)',
  'CREATE INDEX IF NOT EXISTS idx_student_activity_action ON StudentActivity(studentId, action, createdAt)',
  'CREATE INDEX IF NOT EXISTS idx_exam_result_student ON ExamResult(studentId)',
  'CREATE INDEX IF NOT EXISTS idx_exam_result_exam ON ExamResult(examId)',
  'CREATE INDEX IF NOT EXISTS idx_student_status_grade ON Student(status, grade)',
  'CREATE INDEX IF NOT EXISTS idx_hw_result_student ON HomeworkResult(studentId)',
  'CREATE INDEX IF NOT EXISTS idx_video_progress_student ON VideoProgress(studentId)',
  'CREATE INDEX IF NOT EXISTS idx_student_created ON Student(createdAt)',
  'CREATE INDEX IF NOT EXISTS idx_activity_created ON StudentActivity(createdAt)',
  'CREATE INDEX IF NOT EXISTS idx_student_group ON Student(groupId)',
  'CREATE INDEX IF NOT EXISTS idx_vgs_video ON VideoGroupSchedule(videoId)',
  'CREATE INDEX IF NOT EXISTS idx_vgs_group ON VideoGroupSchedule(groupId)',
  'CREATE INDEX IF NOT EXISTS idx_parent_student ON Parent(studentId)',
  'CREATE INDEX IF NOT EXISTS idx_notification_student ON Notification(studentId, read)',
  'CREATE INDEX IF NOT EXISTS idx_notification_created ON Notification(createdAt)',
  // (ز16) فهرس فريد على مفتاح الكونفج — بدون ON CONFLICT فريد، upsert بيفشل 500 على الجداول القديمة
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_siteconfig_key_unique ON SiteConfig(key)',

]

export var CORE_TABLES = ['Admin', 'Student', 'StudentActivity', 'Video', 'Homework', 'Exam', 'ExamResult', 'Announcement', 'Discussion', 'SiteConfig', 'Media', 'VideoProgress', 'GalleryImage', 'Payment', 'VideoAccess', 'Complaint', 'Parent', 'Book', 'Notification', 'BattleRoom', 'BattlePlayer', 'TeacherChallenge', 'ChallengeEntry', 'FlashcardScore', 'MindMap', 'ChallengeBankQuestion', 'ChallengeAttempt', 'FlashcardCard']

/* (2026-و38) مفتاح البصمة اتبدل — البصمة القديمة كانت اتخزنت على الإنتاج
 * بعد ما كود و37 نزل (والجدول وقتها مش معمول لسه في CORE_TABLES فالترميم
 * اتخطى!) — وده كان سبب «حساب ولي أمر — حصلت مشكلة في إنشاء الحساب»:
 * جدول Parent مش موجود على Turso. بتغيير المفتاح أول ريكوست بعد النشر
 * بيعمل الفحص الكامل وينشئ أي جدول ناقص (Parent فوق كلهم). */
/* (2026-و40) مفتاح البصمة اتبدّل — جدول Book الجديد (الكتب والملازم) دخل
 * SCHEMA_TABLES + CORE_TABLES، وتغيير المفتاح بيضمن إن أول ريكوست بعد النشر
 * يعمل الفحص الكامل وينشئ الجدول على Turso (درس حادثة و38: جدول ناقص من
 * CORE_TABLES + بصمة قديمة = الجدول عمرك ما اتعمل على الإنتاج). */
/* (و43) مفتاح البصمة اتبدّل تاني — عمود Book.sourceUrl (كتب بلينك خارجي)
 * دخل SCHEMA_COLUMNS، وتغيير المفتاح بيضمن إن أول ريكوست بعد النشر يعمل
 * الفحص الكامل وينفّذ ALTER TABLE على قواعد Turso القديمة — من غير البَمب
 * العمود عمرك ما بيتضاف على الإنتاج (البصمة القديمة مطابقة بتنطي الترميم). */
/* (و44) مفتاح البصمة اتبدّل تالت — جدول Notification (الإشعارات) دخل
 * SCHEMA_TABLES + CORE_TABLES — نفس درس و38/و40: من غير تغيير المفتاح
 * الجدول الجديد عمرك ما بيتعمل على Turso بعد النشر. */
/* (و45) مفتاح البصمة اتبدّل رابع — عمود GalleryImage.thumbnail (صورة مصغرة
 * لفيديوهات المعرض) دخل SCHEMA_TABLES + SCHEMA_COLUMNS — نفس الدرس الموثق:
 * من غير البَمب العمود مش هيتضاف على Turso أول ريكوست بعد النشر. */
/* (و89) مفتاح البصمة اتبدّل خامس — جدول ParentPushSubscription (اشتراكات
 * إشعارات Web Push لولي الأمر) دخل SCHEMA_TABLES — نفس الدرس الموثق
 * و38/و40/و43/و45: من غير تغيير المفتاح الجدول مش هيتعمل على
 * قواعد Turso الموجودة أول ريكوست بعد النشر. */
/* (2026-ز13) مفتاح البصمة اتبدّل سادس — جداول الساحة التسعة (BattleRoom /
 * BattlePlayer / TeacherChallenge / ChallengeEntry / FlashcardScore / MindMap /
 * ChallengeBankQuestion / ChallengeAttempt / FlashcardCard) دخلت SCHEMA_TABLES
 * + CORE_TABLES وأعمدة الساحة دخلت SCHEMA_COLUMNS — نفس الدرس الموثق
 * (و38/و40/و43/و45/و68/و72/و80): من غير البَمب الترميم ممكن ما يشتغلش
 * على قواعد Turso القديمة أول ريكوست بعد النشر. */
var SCHEMA_HASH_KEY = 'schema_heal_hash_v2_z13_arena'

/* ============================================================
 * 2026-و23 — **إصلاح بطء المنصة** (طلب المستر: «المنصة بطيئة، تسجيل
 * الدخول وطلابي بياخدوا وقت عقبال ما يحملوا»):
 * الجذر: كل إقلاع سيرفر (cold start على Vercel) كان بيشغّل الدورة
 * الكاملة: 48 محاولة ALTER TABLE (بتفشل كلها بـ duplicate) + ~21
 * UPDATE — يعني ~70 استعلام متسلسل على Turso بيضيفوا 2-4 ثواني على
 * أول طلب بعد كل إقلاع. الحل: بصمة (هاش) لبنية الجداول والأعمدة
 * والفهارس متخزنة في SiteConfig — لو البصمة مطابقة → تخطي كل حاجة
 * (استعلام واحد بس)، ولو اتغيرت البنية مستقبلًا → البصمة تتغير
 * والترميم بيشغّل لوحده من غير صيانة يدوية.
 * ============================================================ */
import { createHash } from 'crypto'

/* ============================================================
 * 2026-و30 — تسريع أول دخول (طلب المستر: «لما يجي يدخل الطفل الأولاني
 * بيقعد وقت... لو تقدر سرعه»):
 * (1) الترميم الكامل كان ~80 استعلام متسلسل على Turso (كل واحد =
 *     roundtrip شبكة) = 10-14 ثانية على أول طلب بعد كل نشر — بقوا
 *     **متوازيين** على دفعات = ~2 ثانية.
 * (2) ميمو على مستوى الموديول: بعد أول نجاح في نفس الـ instance
 *     مفيش حتى استعلام البصمة — الدوال بترجع فورًا.
 * ============================================================ */
var _schemaVerifiedInProcess = false

function currentSchemaHash(): string {
  var joined = SCHEMA_TABLES.join('||') + '##' +
    SCHEMA_COLUMNS.map(function (c) { return c.join('.') }).join('|') + '##' +
    SCHEMA_FIXES.join('##') + '##' +
    SCHEMA_INDEXES.join('##')
  return createHash('md5').update(joined).digest('hex').substring(0, 12)
}

/* تنفيذ استعلام متسامح: بيجرب مرتين (الدفعة المتوازية ممكن تصطدم بـ
   busy لحظي) وبيتجاهل duplicate/already exists — والفشل الحقيقي
   بيتسجل في النتايج من غير ما يبوّظ الباقي */
async function execTolerant(client: any, sql: string, meta: any, results: any[]) {
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      await client.execute(sql)
      if (results) results.push(Object.assign({ ok: true }, meta))
      return
    } catch (e: any) {
      var msg = String((e && e.message) || '')
      if (msg.indexOf('duplicate') !== -1 || msg.indexOf('already exists') !== -1) return
      if (attempt === 0) { await new Promise(function (r) { setTimeout(r, 250) }); continue }
      if (results) results.push(Object.assign({ ok: false, error: msg }, meta))
    }
  }
}

export async function ensureSchema(client: any, opts?: { force?: boolean }) {
  var force = !!(opts && opts.force)
  var results: any[] = []

  /* المسار الأسرع: الـ instance ده اتأكد من السكيما قبل كده → صفر استعلامات */
  if (!force && _schemaVerifiedInProcess) {
    return { missing: [], repaired: false, skipped: true, memo: true, results: [] }
  }

  /* المسار السريع: البصمة متخزنة ومطابقة → مفيش أي ترميم محتاج
     (استعلام واحد بدل ~70 — ده اللي هيخلي الدخول ولوحة الطلاب فورًا) */
  if (!force) {
    try {
      var flagRes = await client.execute({
        sql: 'SELECT value FROM SiteConfig WHERE key = ? LIMIT 1',
        args: [SCHEMA_HASH_KEY],
      })
      var stored = flagRes && flagRes.rows && flagRes.rows.length > 0 ? String(flagRes.rows[0].value || '') : ''
      if (stored && stored === currentSchemaHash()) {
        _schemaVerifiedInProcess = true
        return { missing: [], repaired: false, skipped: true, results: [] }
      }
    } catch (e) {
      // لو الجدول نفسه مش موجود (قاعدة جديدة) → الدورة الكاملة تحت
    }
  }

  // Which core tables already exist?
  var existing: string[] = []
  try {
    var res = await client.execute("SELECT name FROM sqlite_master WHERE type='table'")
    for (var i = 0; i < res.rows.length; i++) existing.push(String(res.rows[i].name))
  } catch (e) {}

  var missing = CORE_TABLES.filter(function (t) { return existing.indexOf(t) === -1 })

  // Only run DDL when something is actually missing (or when forced by explicit setup)
  var tablesToRun = (missing.length > 0 || force) ? SCHEMA_TABLES : []
  // (2026-و30) الجداول متوازية — مستقلة عن بعض (IF NOT EXISTS)
  await Promise.all(tablesToRun.map(function (sql) {
    var name = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1]
    return execTolerant(client, sql, { table: name }, results)
  }))

  // Columns (tolerant of duplicates) — (2026-و30) على دفعات متوازية بدل تسلسلي
  var CHUNK = 8
  for (var k = 0; k < SCHEMA_COLUMNS.length; k += CHUNK) {
    await Promise.all(SCHEMA_COLUMNS.slice(k, k + CHUNK).map(function (c) {
      var sql = 'ALTER TABLE ' + c[0] + ' ADD COLUMN ' + c[1] + ' ' + c[2] + ' ' + c[3]
      return execTolerant(client, sql, { table: c[0], column: c[1] }, results)
    }))
  }

  // NULL fixes — (2026-و30) متوازية (كلها idempotent)
  await Promise.all(SCHEMA_FIXES.map(function (sql) {
    return client.execute(sql).catch(function () {})
  }))

  // Indexes (idempotent — CREATE INDEX IF NOT EXISTS) — متوازية
  await Promise.all(SCHEMA_INDEXES.map(function (sql) {
    return execTolerant(client, sql, { index: sql }, results)
  }))

  _schemaVerifiedInProcess = true

  // تخزين بصمة البنية — الإقلاعات الجاية بتتخطى الترميم كله
  try {
    var hash = currentSchemaHash()
    try {
      await client.execute({ sql: 'UPDATE SiteConfig SET value = ?, updatedAt = CURRENT_TIMESTAMP WHERE key = ?', args: [hash, SCHEMA_HASH_KEY] })
    } catch (uErr) {
      try {
        await client.execute({ sql: 'INSERT INTO SiteConfig (id, key, value) VALUES (?, ?, ?)', args: ['sch' + hash + Date.now().toString(36), SCHEMA_HASH_KEY, hash] })
      } catch (iErr) {}
    }
  } catch (hErr) {}

  return { missing, repaired: missing.length > 0, results }
}
