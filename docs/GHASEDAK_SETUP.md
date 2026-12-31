# راه‌اندازی OTP با قاصدک

## وضعیت فعلی

اتصال کدنویسی شده، اما عمداً **غیرفعال** است. مقدار پیش‌فرض `GHASEDAK_ENABLED=false` است و هیچ کلید API یا نام قالب واقعی در مخزن قرار نمی‌گیرد. تا پایان ساخت و آزمون برنامه، این مقدار را تغییر ندهید و Hook را در پنل Supabase فعال نکنید.

از یک مسیر ارسال مشترک استفاده می‌شود، اما دو نوع درخواست وجود دارد:

- OTP کارکنان برای ورود، دعوت/تأیید و بازیابی حساب از مسیر Supabase Auth و HTTP Send SMS Hook عبور می‌کند.
- OTP مشتری برای بازیابی سفارش‌ها مستقیم از API سمت سرور Foodly به قاصدک فرستاده می‌شود؛ مشتری حساب Supabase ندارد.

## پیش‌نیاز قاصدک

1. در حساب قاصدک، یک قالب OTP بسازید.
2. نام دقیق قالب و پارامتر ورودی آن را یادداشت کنید. پارامتر پیش‌فرض Foodly برابر `Code` است؛ اگر نام قالب چیز دیگری است، مقدار `GHASEDAK_OTP_PARAM_NAME` را مطابق همان قالب تغییر دهید.
3. کلید API را فقط در Secretهای محیط اجرا نگه دارید؛ آن را در GitHub، کد مرورگر یا فایل‌های عمومی قرار ندهید.

API استفاده‌شده:

- `POST https://gateway.ghasedak.me/rest/api/v1/WebService/SendOtpSMS`
- کلید با Header به نام `ApiKey` ارسال می‌شود.
- نام قالب، شماره گیرنده و پارامتر OTP در JSON body قرار می‌گیرند.
- موفقیت فقط وقتی پذیرفته می‌شود که پاسخ قاصدک `IsSuccess: true` داشته باشد.

## آماده‌سازی Supabase (بدون فعال‌سازی)

تابع در مسیر `supabase/functions/send-sms/index.ts` قرار دارد. ابتدا پروژه را deploy کنید، اما Hook را به آن متصل/فعال نکنید:

```bash
supabase functions deploy send-sms --no-verify-jwt
```

این تابع JWT کاربر را بررسی نمی‌کند، چون فراخوانی Auth Hook قبل از صدور JWT کاربر انجام می‌شود. در عوض امضای Standard Webhooks را با `SEND_SMS_HOOK_SECRET` اعتبارسنجی می‌کند. درخواست بدون امضای معتبر رد می‌شود.

Secretهای تابع Supabase باید جداگانه و فقط در پروژهٔ Supabase ثبت شوند:

```bash
supabase secrets set GHASEDAK_ENABLED=false
supabase secrets set GHASEDAK_API_KEY="<GHASEDAK_API_KEY>"
supabase secrets set GHASEDAK_OTP_TEMPLATE_NAME="<EXACT_TEMPLATE_NAME>"
supabase secrets set GHASEDAK_OTP_PARAM_NAME="Code"
supabase secrets set SEND_SMS_HOOK_SECRET="v1,whsec_<STANDARD_BASE64_SECRET>"
```

مقدار Secret را عیناً از بخش Auth Hooks در Supabase بگیرید. برای چرخش امن Secret، چند مقدار را با جداکننده `|` کنار هم قرار دهید؛ تابع هر کدام را جداگانه بررسی می‌کند.

## فعال‌سازی نهایی پس از تکمیل برنامه

این مراحل را تا وقتی آزمون‌های نهایی و راه‌اندازی واقعی Foodly انجام نشده‌اند اجرا نکنید:

1. کلید و قالب واقعی قاصدک را در Secretهای پروژه Supabase و متغیرهای محرمانهٔ میزبان Next.js وارد کنید.
2. قالب OTP را با شمارهٔ آزمایشی مجاز و در محیط کنترل‌شده بررسی کنید.
3. مقدار `GHASEDAK_ENABLED` را در هر دو محیط Supabase و Next.js به `true` تغییر دهید.
4. در Supabase به `Authentication → Hooks → Send SMS` بروید و تابع `send-sms` را به‌عنوان HTTP Hook انتخاب کنید.
5. ورود کارکنان، بازیابی رمز کارکنان و بازیابی تاریخچهٔ سفارش مشتری را جداگانه آزمایش کنید.
6. ارسال پیامک، خطاهای قالب/اعتبارسنجی، محدودیت نرخ و عدم افشای کدها در لاگ را بررسی کنید.

## کنترل‌های امنیتی

- OTP مشتری شش‌رقمی، پنج دقیقه معتبر و حداکثر پنج بار قابل‌آزمایش است.
- برای هر شماره حداکثر سه درخواست در ساعت و برای هر مبدأ حداکثر ده درخواست در ساعت ثبت می‌شود.
- کد OTP فقط به‌صورت HMAC در دیتابیس نگهداری می‌شود؛ کد خام در دیتابیس یا لاگ ذخیره نمی‌شود.
- جدول چالش‌ها برای نقش‌های `anon` و `authenticated` هیچ دسترسی مستقیمی ندارد؛ RPCهای آن فقط برای `service_role` قابل اجرا هستند.
- OTP مشتری، وجود یا نبود سفارش برای یک شماره را در پاسخ شروع بازیابی افشا نمی‌کند.
- پس از تأیید موفق، توکن پیگیری سفارش‌های بازیابی‌شده چرخانده می‌شود تا توکن مرورگر قبلی معتبر نماند.
- هیچ کلید API، Secret یا کد OTP نباید در مرورگر، پیام خطا یا لاگ چاپ شود.
- timeout درخواست قاصدک کوتاه تنظیم شده تا Hook پنج‌ثانیه‌ای Supabase از مهلت خود عبور نکند.

## متغیرهای محیطی

در میزبان Next.js:

- `GHASEDAK_ENABLED=false`
- `GHASEDAK_API_KEY`
- `GHASEDAK_OTP_TEMPLATE_NAME`
- `GHASEDAK_OTP_PARAM_NAME=Code`
- `AUTH_RATE_LIMIT_SECRET` (حداقل ۳۲ نویسهٔ تصادفی)
- `SUPABASE_SERVICE_ROLE_KEY`

در Supabase Edge Function:

- `GHASEDAK_ENABLED=false`
- `GHASEDAK_API_KEY`
- `GHASEDAK_OTP_TEMPLATE_NAME`
- `GHASEDAK_OTP_PARAM_NAME=Code`
- `SEND_SMS_HOOK_SECRET`

مقادیر `.env.example` فقط نمونه هستند و نباید با Secret واقعی جایگزین و commit شوند.
