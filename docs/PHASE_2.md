# مرحله دوم: اسکلت فنی

وضعیت: **تکمیل شد.**

## فناوری‌های تثبیت‌شده در شروع اسکلت

نسخه‌ها در تاریخ ۳۰ دسامبر ۲۰۲۶ بررسی شده‌اند و به‌صورت دقیق در package.json ثبت شده‌اند:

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
- Proxy مربوط به تازه‌سازی نشست Supabase در مسیرهای ورود و داشبورد
- ESLint flat config و دستورات lint/typecheck/build
- GitHub Actions برای کنترل کیفیت
- فایل قفل واقعی npm
- دستورالعمل مشارکت، راهنمای Supabase و راهبرد آزمون

## نتیجه اعتبارسنجی

اولین اجرای workflow با شناسه 52818375604 روی commit کد برنامه موفق بود:

| بررسی | نتیجه |
|---|---|
| نصب وابستگی‌ها با npm install | موفق |
| ESLint | موفق |
| TypeScript typecheck | موفق |
| Production build | موفق |
| ایجاد package-lock.json | موفق |
| ثبت فایل قفل در شاخه main | موفق |

فایل package-lock.json توسط npm در runner واقعی GitHub تولید و سپس در commit زیر ذخیره شد:
6aa6a75c20686a2ad5982ef39b60161d211a7d27

با وجود این نتیجه، workflow برای تغییرات بعدی از npm ci استفاده می‌کند تا نصب‌های بعدی بر اساس همین lockfile قابل تکرار باشند.

## اجرای محلی

نیازمندی: Node.js نسخه 22.20.0 یا جدیدتر سازگار با engines در package.json.

1. نسخه Node را با nvm انتخاب کنید.
2. در ریشه پروژه npm ci را اجرا کنید.
3. فایل .env.example را به .env.local کپی کنید.
4. برای اجرای محیط توسعه npm run dev را اجرا کنید.
5. نشانی http://localhost:3000 را باز کنید.

برای اتصال Supabase، مقدارهای URL و Publishable Key را در .env.local قرار دهید. صفحه معرفی بدون تنظیم این دو مقدار نیز اجرا می‌شود؛ فقط توابع Supabase هنگام استفاده به پیکربندی معتبر نیاز دارند.

## مرز این مرحله

- اسکلت برنامه و کنترل کیفیت پایه آماده است.
- پروژه واقعی Supabase هنوز ساخته و متصل نشده است.
- ورود، ثبت رستوران، نقش‌ها، جدول‌های پایگاه داده و سیاست‌های RLS در مرحله سوم پیاده‌سازی می‌شوند.
- هیچ قابلیت تجاری از صفحه نمایشی به‌عنوان قابلیت عملیاتی معرفی نشده است.
