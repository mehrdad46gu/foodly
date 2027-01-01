# راه‌اندازی محیط آزمایشی Foodly

آخرین بازبینی: ۱ ژانویهٔ ۲۰۲۷

## هدف و مرزها

این محیط برای آزمون کد Foodly است و باید از پروژهٔ اصلی کاملاً جدا باشد:

- برنامهٔ آزمایشی: Render Web Service با نام `foodly-staging`، روی شاخهٔ مستقل `staging`.
- دیتابیس و Auth آزمایشی: یک پروژهٔ Supabase مستقل با Project Ref جدا از Production.
- فایل‌ها: Supabase Storage همان پروژهٔ Staging؛ دیسک Render موقتی است و محل نگهداری داده یا آپلود نیست.
- مشتری: QR آزمایشی را در مرورگر باز می‌کند؛ برای منو و ثبت سفارش APK لازم نیست.
- مدیر و کارکنان: مسیرهای احراز هویت‌شده فقط پس از ایجاد نشست معتبر با روش عادی OTP قابل آزمون‌اند. در زمان توقف SMS/OTP، این مسیرها skip می‌شوند و هیچ سیاستی دور زده نمی‌شود.

این مخزن شامل فایل `render.yaml` و workflowهای دستی آماده‌سازی دیتابیس است، اما وجود این فایل‌ها به معنی ساخته‌شدن سرویس Render یا پروژهٔ Supabase نیست.

## هزینه و انتخاب سرویس

برای شروع از پلن رایگان استفاده شود و هیچ منبع پولی بدون تأیید صاحب حساب فعال نشود.

- Render باید به‌عنوان Web Service مبتنی بر Node انتخاب شود، نه Static Site؛ Foodly به Next.js server و API Routeها نیاز دارد.
- Blueprint در `render.yaml` پلن `free` و منطقهٔ Frankfurt را درخواست می‌کند. سرویس رایگان ممکن است پس از بی‌درخواستی بخوابد و درخواست اول پس از بیداری کندتر باشد. فایل‌های محلی پایدار نیستند؛ تصاویر و فایل‌های موردنیاز باید در Supabase Storage باشند.
- برای Supabase از یک پروژهٔ جداگانهٔ Free استفاده شود، نه از پروژهٔ تولیدی و نه با Branching پولی.
- پلن رایگان Supabase محدودیت ظرفیت و توقف خودکار در صورت کم‌فعالیتی دارد؛ پیش از ایجاد پروژه، سقف پروژه‌های فعال و سهمیهٔ فعلی حساب را در داشبورد بررسی کنید. اگر سهمیه کافی نیست، پروژهٔ Production را حذف/تغییر ندهید؛ ابتدا با صاحب حساب دربارهٔ گزینهٔ مناسب تصمیم بگیرید.

مراجع رسمی:
- Render Blueprint: https://render.com/docs/blueprint-spec
- Render و Next.js SSR/API routes: https://render.com/articles/how-to-deploy-next-js-applications-with-ssr-and-api-routes
- Supabase CLI v3 و هدف‌گیری صریح پروژه: https://supabase.com/docs/guides/local-development/cli/migrating-to-v3
- Supabase Free و پلن‌ها: https://supabase.com/pricing

## پیش‌نیازهای صاحب حساب

صاحب حساب/والد یا سرپرست باید این موارد را در حساب‌های خودش مدیریت کند:

1. یک پروژهٔ Supabase جدید فقط برای Foodly Staging بسازد؛ نام پیشنهادی `foodly-staging`.
2. Project Ref آن را ثبت کند. این مقدار نباید با مقدار Production در GitHub Secret `SUPABASE_PROJECT_REF` برابر باشد.
3. از داشبورد همان پروژه، URL، Publishable Key، Service Role Key و Database Password مخصوص Staging را بردارد.
4. یک Personal Access Token مخصوص دسترسی به پروژهٔ Staging ایجاد کند؛ از توکن read-only بکاپ Production استفاده نکنید.
5. یک حساب Auth مصنوعی با ایمیل دقیق `foodly-staging-owner@example.com` در همان پروژه بسازد. برای این fixture شماره تلفن ثبت یا تأیید نشود. این حساب فقط به رکوردهای مصنوعی تعلق دارد و تا زمان OTP معتبر برای ورود به پنل استفاده نمی‌شود.

هیچ‌یک از کلیدها، رمزها یا Storage Stateها را در چت یا Git قرار ندهید. حساب‌ها و تنظیمات ابری و هرگونه پرداخت احتمالی باید تحت مدیریت صاحب حساب بالغ باشند.

## ۱. تنظیم GitHub برای دیتابیس Staging

در مخزن `mehrdad46gu/foodly`:

| نوع | نام | مقدار |
|---|---|---|
| Actions Variable | `FOODLY_STAGING_PROJECT_REF` | Project Ref بیست‌کاراکتری پروژهٔ جداگانهٔ Staging |
| Actions Secret | `FOODLY_STAGING_SUPABASE_ACCESS_TOKEN` | PAT مخصوص Staging |
| Actions Secret | `FOODLY_STAGING_DB_PASSWORD` | رمز دیتابیس پروژهٔ Staging |
| موجود از قبل | `SUPABASE_PROJECT_REF` | شناسهٔ Production؛ فقط برای guard مقایسه استفاده می‌شود |

توکن موجود `SUPABASE_ACCESS_TOKEN` که برای پایش بکاپ Production ساخته شده، مجوز read-only دارد و نباید برای اعمال Migration استفاده شود.

پس از ساخت شاخهٔ `staging`، در GitHub Actions شاخهٔ اجرا را حتماً روی **staging** قرار دهید:
- Workflow: **Foodly Staging database setup**
- اجرای اول: گزینهٔ `skip` برای Seed
- اجرای دوم (پس از ساخت حساب Auth مصنوعی): گزینهٔ `apply` برای fixture

Workflow قبل از هر فرمان دیتابیس، معتبر بودن شناسه را بررسی می‌کند و اگر Staging Ref با Production Ref یکی باشد، متوقف می‌شود. ابتدا `db push --dry-run` و سپس Migrationها را فقط روی Project Ref صریح Staging اجرا می‌کند. هیچ `db reset --remote` یا فرمان حذف دیتابیس در Workflow وجود ندارد.

## ۲. ساخت سرویس وب Render

پس از ادغام فایل‌های Staging در `main`:

1. شاخهٔ `staging` را از commit مورد تأیید `main` بسازید.
2. در Render، بخش **New → Blueprint** را باز و مخزن Foodly را متصل کنید.
3. Blueprint ریشهٔ مخزن (`render.yaml`) را انتخاب کنید. سرویس باید Web Service رایگان در Frankfurt با نام `foodly-staging` بسازد و فقط شاخهٔ `staging` را deploy کند.
4. هنگام ایجاد سرویس، متغیرهای `sync: false` را با مقدارهای پروژهٔ Supabase Staging پر کنید:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `AUTH_RATE_LIMIT_SECRET`
   - `DEVICE_TOKEN_SECRET`
5. برای `AUTH_RATE_LIMIT_SECRET` و `DEVICE_TOKEN_SECRET` دو مقدار تصادفی مستقل با حداقل ۳۲ نویسه بسازید. آن‌ها را در چت یا Git نگذارید.
6. پس از ساخت سرویس، وضعیت `/api/health` باید HTTP 200 شود. این endpoint فقط وجود تنظیمات Runtime را بررسی می‌کند؛ اتصال کامل دیتابیس را به‌تنهایی اثبات نمی‌کند.
7. Render URL نهایی را یادداشت کنید و آن را در تنظیمات Auth پروژهٔ Staging به‌عنوان Site URL و Redirect URL مجاز وارد کنید.

متغیرهای `GHASEDAK_ENABLED=false` و `ZARINPAL_ENV=sandbox` در Blueprint ثابت‌اند. در Staging پیامک فعال نمی‌شود و هیچ پرداخت واقعی اجرا نمی‌شود.

## ۳. ساخت منوی مصنوعی و QR

Workflow دیتابیس پس از اعمال Migrationها می‌تواند fixture آزمایشی را اعمال کند. این SQL در `supabase/seed/staging.sql` قرار دارد و عمداً در `supabase/config.toml` به‌عنوان Seed خودکار فعال نشده است.

Fixture به حساب Auth مصنوعی با ایمیل `foodly-staging-owner@example.com` نیاز دارد. آن را فقط در پروژهٔ Staging بسازید، سپس Workflow را با گزینهٔ `apply` اجرا کنید.

Fixture این داده‌ها را می‌سازد یا به‌روزرسانی می‌کند:
- رستوران مصنوعی Foodly Staging Cafe با اشتراک آزمایشی ۶۰روزه
- عضویت Manager آزمایشی
- هفت روز ساعت کاری باز
- دو دسته و دو غذای کاملاً ساختگی
- میز `STG-01` و QR پایدار مخصوص همین fixture

این fixture عمداً `phone_verified_at` یا `auth.users.phone_confirmed_at` را تنظیم نمی‌کند، OTP تولید نمی‌کند و نشست معتبر ایجاد نمی‌کند. بنابراین وجود عضویت Manager در دیتابیس به معنی امکان ورود به پنل نیست.

Seed و assertion هرکدام یک دستور SQL مستقل‌اند تا با اجرای فایل Supabase CLI سازگار باشند. Workflow بعد از اجرای fixture، فایل فقط‌خواندنی `supabase/seed/staging-path.sql` را اجرا می‌کند و مسیر عمومی `/menu/foodly-staging-cafe/<qr-token>` را در خروجی نشان می‌دهد. QR token یک مسیر عمومی منو است و جایگزین راز ورود نیست.

## ۴. اجرای آزمون منوی عمومی

در GitHub → Settings → Secrets and variables → Actions:

| نوع | نام | مقدار |
|---|---|---|
| Secret | `FOODLY_STAGING_BASE_URL` | Render HTTPS origin، بدون path یا query |
| Variable | `FOODLY_STAGING_PUBLIC_MENU_PATH` | مسیر کامل منو، مانند `/menu/foodly-staging-cafe/<qr-token>` |

نشست‌های Manager/Cashier/Station فعلاً خالی بمانند. سپس Workflow دستی **Foodly staging responsive checks** را اجرا کنید. در این حالت فقط منوی عمومی در پنج عرض موبایل بررسی می‌شود؛ نقش‌های کارکنان به‌عنوان skipped گزارش می‌شوند، نه passed.

اگر بعداً OTP فعال و نشست‌های اختصاصی Staging با روش عادی تأیید شدند، Storage Stateهای مجزا برای نقش‌ها را در Secrets مربوط قرار دهید. هر Storage State معادل رمز عبور است؛ آن را در چت یا گزارش چاپ نکنید.

## ۵. ترتیب آزمون‌های بعدی

پس از اولین موفقیت آزمون منوی عمومی:
- اسکن QR روی یک گوشی واقعی
- ثبت یک سفارش با اطلاعات ساختگی، از مسیر عمومی مشتری
- بررسی رسید و صفحهٔ پیگیری مشتری
- آزمون idempotency با درخواست تکراری کنترل‌شده
- بررسی صف سفارش در پنل کارکنان فقط پس از نشست معتبر عادی
- آزمون هم‌زمانی، موجودی، تحویل و آزادسازی میز در Staging

## محدودیت‌های فعلی

- این راه‌اندازی فقط زیرساخت و fixture را آماده می‌کند؛ هیچ سرویس ابری در این PR ساخته نمی‌شود.
- آزمون Staging مرورگر، read-only است و سفارش یا داده‌ای تغییر نمی‌دهد.
- ثبت سفارش مشتری یک آزمون پذیرش جداگانه است و هنوز در Workflow read-only اجرا نمی‌شود.
- SMS/OTP متوقف است؛ مسیرهای احراز هویت کارمندان تا فعال‌شدن امن آن تأیید نشده‌اند.
- پرداخت زرین‌پال در Staging نباید به حالت Live برود.
- بکاپ و بازیابی Staging جایگزین تمرین بازیابی Production نیست.
