# Foodly

پلتفرم وب منوی دیجیتال و مدیریت سفارش داخل رستوران و کافه.

Foodly به رستوران‌ها امکان می‌دهد منو و میزها را مدیریت کنند و مشتریان از طریق QR میز، بدون نصب برنامه سفارش ثبت کنند.

## وضعیت پروژه

- مرحله ۱: مستندسازی و معماری — تکمیل
- مرحله ۲: اسکلت فنی و کنترل کیفیت — تکمیل و اعتبارسنجی شده
- مرحله ۳: هویت، حساب‌ها، نقش‌ها، دستگاه‌های مورداعتماد و جداسازی داده — **تکمیل و در GitHub Actions اعتبارسنجی شده**
- مرحله ۴: اشتراک و ثبت کسب‌وکار — **پیاده‌سازی و CI موفق؛ اتصال واقعی زرین‌پال عمداً معلق است**
- مرحله ۵: منو، میزها، QR و ساعات کاری — **در حال پیاده‌سازی و اعتبارسنجی**

گزارش مرحله سوم: [docs/PHASE_3.md](docs/PHASE_3.md)

## مستندات

- مشخصات محصول: docs/PRODUCT_SPEC.md
- معماری فنی: docs/ARCHITECTURE.md
- نقشه راه توسعه: docs/ROADMAP.md
- دفتر تصمیم‌ها و موارد باز: docs/DECISIONS.md
- گزارش مرحله دوم: docs/PHASE_2.md
- گزارش مرحله سوم: docs/PHASE_3.md
- گزارش مرحله چهارم: docs/PHASE_4.md
- گزارش مرحله پنجم: docs/PHASE_5.md

## فناوری

- Next.js 16.5.3 و App Router
- React 19.3.1
- TypeScript 6.0.2
- Tailwind CSS 4.3.5
- Supabase Auth، PostgreSQL، RLS و SSR
- Supabase CLI و pgTAP برای آزمون migrationها

نسخه‌های مستقیم وابستگی‌ها در package.json ثبت شده‌اند و package-lock.json نصب تکرارپذیر را تثبیت می‌کند.

## اجرای محلی برنامه

نیازمندی: Node.js نسخه 22.20.0 یا جدیدتر سازگار با package.json.

```bash
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

سپس نشانی http://localhost:3000 را باز کنید.

برای اتصال برنامه به Supabase، مقدارهای زیر را در فایل محلی .env.local تنظیم کنید:

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- SUPABASE_SERVICE_ROLE_KEY (فقط سرور؛ محرمانه)
- AUTH_RATE_LIMIT_SECRET (فقط سرور؛ محرمانه و حداقل ۳۲ نویسه)
- DEVICE_TOKEN_SECRET (فقط سرور؛ محرمانه و حداقل ۳۲ نویسه)

کلید Service Role و رازهای سرور نباید با پیشوند NEXT_PUBLIC_ تنظیم شوند یا وارد Git شوند.

## اجرای Supabase محلی

با Docker و Supabase CLI v2:

```bash
supabase start
supabase db reset --local --no-seed
supabase test db --local
```

جزئیات در supabase/README.md آمده است.

## کنترل کیفیت

```bash
npm run lint
npm run typecheck
npm run build
```

GitHub Actions همین کنترل‌ها را اجرا می‌کند و مرحله دیتابیس نیز migrationها و آزمون‌های RLS را روی Supabase محلی بررسی می‌کند.

## مرزهای مهم نسخه اول

1. مشتری برای سفارش حساب دائمی نمی‌سازد.
2. سفارش فقط با QR میز و برای سرویس داخل رستوران است.
3. پرداخت آنلاین غذای مشتری وجود ندارد؛ درگاه فقط برای اشتراک رستوران است.
4. داده هر رستوران در سطح سرور و PostgreSQL RLS جدا می‌شود.
5. هیچ secret یا اطلاعات واقعی مشتری در مخزن Git قرار نمی‌گیرد.

**توجه:** اعتبارسنجی CI به معنی راه‌اندازی سرویس میزبانی‌شده نیست. پیش از استفاده واقعی، پروژه Supabase، ارائه‌دهنده پیامک و متغیرهای محرمانه باید تنظیم و با شماره واقعی آزمایش شوند.


## Current development status

- Stage 1: Product baseline and specification — complete.
- Stage 2: Next.js/Supabase foundation — complete.
- Stage 3: Identity, tenancy, device controls and RLS — complete and CI-validated.
- Stage 4: Subscription/payment/paid registration — implementation in progress on branch stage-4-subscriptions; external gateway, hosted Supabase and SMS setup are not yet live.
