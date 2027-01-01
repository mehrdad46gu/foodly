# Foodly

پلتفرم چندمستاجری منوی دیجیتال و مدیریت سفارش کافه/رستوران با هستهٔ وب.

مشتری QR میز را اسکن می‌کند و بدون نصب برنامه در مرورگر سفارش می‌دهد. مدیر و کارکنان علاوه بر پنل وب واکنش‌گرا، قرار است از طریق APK اندروید به همان سامانه دسترسی داشته باشند. APK هنوز ساخته نشده است.

## وضعیت فعلی

- هستهٔ محصول، صفحات وب، APIها و Migrationهای اصلی در شاخهٔ `main` وجود دارند.
- آخرین commit مبنای ممیزی: `997e4a708b4cc23f19f3b771fb264feac795a733`.
- CI شاخهٔ اصلی با Run ID `53030684221` در ۳۱ دسامبر ۲۰۲۶ موفق شده است: lint/typecheck/build و migration reset/آزمون‌های امنیتی دیتابیس.
- آزمون‌های موبایل CI فعلاً صفحهٔ معرفی و ورود را در Chromium بررسی می‌کنند؛ این نتیجه آزمون منوی واقعی، داشبورد کارکنان، گوشی فیزیکی یا APK نیست.
- آزمون Staging فقط‌خواندنی پیاده‌سازی شده، اما اجرای واقعی آن تا استقرار محیط جداگانه و ساخت داده/حساب‌های آزمایشی انجام نشده است.
- پروژهٔ Supabase میزبانی‌شده برای محیط اصلی وجود دارد؛ Blueprint و Workflowهای Staging در مخزن آماده شده‌اند، اما پروژهٔ Supabase مستقل و سرویس Render آزمایشی هنوز ساخته نشده‌اند.
- کد زرین‌پال وجود دارد؛ پذیرنده و پرداخت واقعی/Sandbox هنوز متصل و تأیید نشده‌اند.
- کد بکاپ رمزنگاری‌شده و کنترل Object Lock در main است؛ B2 واقعی، آپلود تأییدشده، پوشش Auth/Storage و restore drill باقی‌اند.
- انتخاب ارائه‌دهنده و فعال‌سازی SMS/OTP عمداً متوقف شده است؛ این موضوع برای ورود دستگاه جدید، دعوت کارکنان و بازیابی رمز وابستگی انتشار است.
- چاپگر فیزیکی و چاپ مستقیم از APK فعلاً قابلیت تأییدشده نیستند.

برای وضعیت تفصیلی و معیارهای پذیرش به `docs/ROADMAP.md` و `docs/operations/launch-readiness.md` مراجعه کنید. راهنمای ساخت محیط آزمایشی در `docs/operations/staging-environment.md` است.

## فناوری

- Next.js 16.5.3 و App Router
- React 19.3.1
- TypeScript 6.0.2
- Tailwind CSS 4.3.5
- Supabase Auth، PostgreSQL، RLS و SSR
- Supabase CLI و pgTAP برای آزمون migrationها

نسخه‌های مستقیم وابستگی‌ها در `package.json` ثبت شده‌اند و `package-lock.json` نصب تکرارپذیر را تثبیت می‌کند.

## اجرای محلی برنامه

نیازمندی: Node.js سازگار با مقدار تعریف‌شده در `.nvmrc` و `package.json`.

```bash
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

سپس `http://localhost:3000` را باز کنید.

برای اتصال برنامه به Supabase، مقدارهای زیر را در فایل محلی `.env.local` تنظیم کنید:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (فقط سرور؛ محرمانه)
- `AUTH_RATE_LIMIT_SECRET` (فقط سرور؛ محرمانه)
- `DEVICE_TOKEN_SECRET` (فقط سرور؛ محرمانه)

هیچ secret را در چت، Git، مرورگر یا APK قرار ندهید. کلید Service Role و رازهای سرور نباید پیشوند `NEXT_PUBLIC_` داشته باشند.

## اجرای Supabase محلی

با Docker و Supabase CLI:

```bash
supabase start
supabase db reset --local --no-seed
supabase test db --local
```

جزئیات در `supabase/README.md` آمده است.

## کنترل کیفیت

```bash
npm run lint
npm run typecheck
npm run build
```

GitHub Actions همین کنترل‌ها را اجرا می‌کند و job دیتابیس، Migrationها و آزمون‌های RLS را روی Supabase محلی بررسی می‌کند.

## مرزهای محصول

1. مشتری برای سفارش حساب دائمی نمی‌سازد.
2. سفارش فقط با QR میز و برای سرویس داخل رستوران است.
3. پرداخت آنلاین غذای مشتری وجود ندارد؛ درگاه فقط برای اشتراک رستوران است.
4. مدیر و کارکنان وب و APK مشترک دارند؛ مشتری APK نصب نمی‌کند.
5. دادهٔ هر رستوران در سطح سرور و PostgreSQL RLS جدا می‌شود.
6. تا زمان تأیید محیط آزمایشی، پرداخت، پیامک و بازیابی بکاپ در محیط واقعی، Foodly آمادهٔ انتشار عمومی تلقی نمی‌شود.
