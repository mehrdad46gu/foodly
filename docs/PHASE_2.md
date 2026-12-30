# مرحله دوم: اسکلت فنی

وضعیت: اسکلت اولیه در مخزن ثبت شده؛ تأیید نهایی منوط به موفقیت اجرای CI است.

## فناوری‌های تثبیت‌شده در شروع اسکلت

نسخه‌ها در تاریخ ۳۰ دسامبر ۲۰۲۶ بررسی شده‌اند و در package.json به‌صورت دقیق ثبت شده‌اند:

| جزء | نسخه |
|---|---:|
| Node.js هدف توسعه | 22.20.0 |
| Next.js | 16.5.3 |
| React و React DOM | 19.3.1 |
| TypeScript | 6.0.2 |
| Tailwind CSS | 4.3.5 |
| Supabase JS | 2.121.0 |
| Supabase SSR | 0.12.7 |
| ESLint | 10.17.0 |
| PostCSS | 8.5.35 |

منابع رسمی:
- Next.js installation: https://nextjs.org/docs/app/getting-started/installation
- Next.js ESLint: https://nextjs.org/docs/app/api-reference/config/eslint
- Tailwind CSS with Next.js: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Supabase SSR client: https://supabase.com/docs/guides/auth/server-side/creating-a-client

## موارد ساخته‌شده

- برنامه Next.js با App Router و TypeScript strict
- Tailwind CSS 4 از طریق PostCSS
- صفحه معرفی اولیه فارسی و RTL
- layout و metadata پایه
- صفحه بارگذاری، خطای عمومی و 404
- فایل نمونه محیطی و Git ignore
- کلاینت‌های مرورگر و سرور Supabase
- Proxy مربوط به تازه‌سازی نشست Supabase؛ مسیرهای عمومی را وارد این جریان نمی‌کند
- ESLint flat config و دستورات lint/typecheck/build
- GitHub Actions برای کنترل کیفیت
- دستورالعمل مشارکت، راهنمای Supabase و راهبرد آزمون

## اجرای محلی

نیازمندی: Node.js نسخه 22.20.0 یا جدیدتر سازگار با engines در package.json.

1. نسخه Node را با nvm انتخاب کنید.
2. در ریشه پروژه npm install را اجرا کنید.
3. فایل .env.example را به .env.local کپی کنید.
4. برای اجرای محیط توسعه npm run dev را اجرا کنید.
5. نشانی http://localhost:3000 را باز کنید.

برای اتصال Supabase، مقدارهای URL و Publishable Key را در .env.local قرار دهید. صفحه معرفی بدون تنظیم این دو مقدار نیز اجرا می‌شود؛ فقط توابع Supabase هنگام استفاده به پیکربندی معتبر نیاز دارند.

## قفل وابستگی‌ها

در اولین اجرای موفق CI، npm install فایل package-lock.json را ایجاد می‌کند و workflow آن را به شاخه اصلی اضافه می‌کند. پس از ثبت آن، اجراهای بعدی از npm ci استفاده خواهند کرد. فایل قفل نباید به‌صورت دستی و با داده‌های ناقص ساخته شود.

## چه چیزی هنوز کامل نشده است؟

- اجرای واقعی نصب وابستگی‌ها و تولید lockfile در runner
- تأیید موفقیت lint، typecheck و production build توسط GitHub Actions
- ایجاد پروژه Supabase واقعی و افزودن کلیدها به محیط میزبانی

تا ثبت موفق CI، این مرحله «اسکلت ایجاد شده، اعتبارسنجی نهایی باقی است» محسوب می‌شود.
