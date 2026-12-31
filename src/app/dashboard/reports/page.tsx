import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import { recordRestaurantExpenseAction } from "./actions";
import { ReportExport } from "@/components/reports/report-export";

export const dynamic = "force-dynamic";

type OperationalReport = {
  from_date: string;
  to_date: string;
  summary: {
    delivered_orders: number | string;
    sales_toman: number | string;
    average_order_toman: number | string;
    rejected_orders: number | string;
    cancelled_orders: number | string;
    registered_orders: number | string;
    active_orders: number | string;
    used_tables: number | string;
    unique_customers: number | string;
  };
  comparison: {
    previous_sales_toman: number | string;
    previous_delivered_orders: number | string;
  };
  daily_sales: { date: string; sales_toman: number | string; delivered_orders: number | string }[];
  top_items: { menu_item_id: string; item_name: string; quantity: number | string; sales_toman: number | string }[];
  busy_hours: { hour: number | string; delivered_orders: number | string; sales_toman: number | string }[];
  tables: { table_id: string; table_label: string; delivered_orders: number | string; sales_toman: number | string; average_order_toman: number | string }[];
  rejection_reasons: { reason: string; count: number | string }[];
  cancellation_reasons: { reason: string; count: number | string }[];
  customers: { customer_name: string; customer_phone_e164: string; delivered_orders: number | string; sales_toman: number | string }[];
};
type FinancialReport = {
  sales_toman: number | string;
  cost_of_goods_toman: number | string;
  expenses_toman: number | string;
  estimated_profit_toman: number | string;
  expenses_by_category: { category: string; amount_toman: number | string }[];
  daily: { date: string; sales_toman: number | string; cost_of_goods_toman: number | string; expenses_toman: number | string; estimated_profit_toman: number | string }[];
};
type Expense = {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  amount_toman: number | string;
};

const money = (value: number | string) =>
  new Intl.NumberFormat("fa-IR").format(Math.round(Number(value) || 0)) + " تومان";
const count = (value: number | string) => new Intl.NumberFormat("fa-IR").format(Number(value) || 0);
const inputClass = "min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 text-xs outline-none focus:border-[#ed9a6d]";
const categoryNames: Record<string, string> = {
  rent: "اجاره",
  utilities: "آب، برق و گاز",
  payroll: "حقوق",
  supplies: "ملزومات",
  maintenance: "تعمیر و نگهداری",
  marketing: "بازاریابی",
  other: "سایر",
};
const chartLabel = (date: string) => new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));

function todayInTehran() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function offsetDate(isoDate: string, offset: number) {
  const date = new Date(isoDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function percentageChange(current: number, previous: number) {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export default async function ReportsPage({ searchParams }: {
  searchParams: Promise<{ from?: string; to?: string; error?: string; success?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (context.membership.role === "station") redirect("/dashboard/station");

  const query = await searchParams;
  const today = todayInTehran();
  const defaultFrom = offsetDate(today, -6);
  const fromDate = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : defaultFrom;
  const toDate = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : today;
  const isManager = context.membership.role === "manager";

  const [operationalResult, financialResult, expensesResult] = await Promise.all([
    context.supabase.rpc("get_operational_reports", { p_from_date: fromDate, p_to_date: toDate }),
    isManager
      ? context.supabase.rpc("get_financial_reports", { p_from_date: fromDate, p_to_date: toDate })
      : Promise.resolve({ data: null, error: null }),
    isManager
      ? context.supabase.rpc("list_restaurant_expenses", { p_from_date: fromDate, p_to_date: toDate })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const operational = operationalResult.data as OperationalReport | null;
  const financial = financialResult.data as FinancialReport | null;
  const expenses = Array.isArray(expensesResult.data) ? expensesResult.data as Expense[] : [];
  const summary = operational?.summary;
  const currentSales = Number(summary?.sales_toman ?? 0);
  const previousSales = Number(operational?.comparison?.previous_sales_toman ?? 0);
  const change = percentageChange(currentSales, previousSales);
  const maxDaily = Math.max(1, ...(operational?.daily_sales ?? []).map((day) => Number(day.sales_toman)));
  const maxBusy = Math.max(1, ...(operational?.busy_hours ?? []).map((hour) => Number(hour.delivered_orders)));

  const sheets = [
    {
      name: "خلاصه عملیاتی",
      rows: [
        ["شاخص", "مقدار"],
        ["از تاریخ", fromDate],
        ["تا تاریخ", toDate],
        ["فروش سفارش‌های تحویل‌شده (تومان)", currentSales],
        ["تعداد سفارش تحویل‌شده", Number(summary?.delivered_orders ?? 0)],
        ["میانگین مبلغ سفارش (تومان)", Number(summary?.average_order_toman ?? 0)],
        ["میزهای استفاده‌شده", Number(summary?.used_tables ?? 0)],
        ["مشتریان یکتا", Number(summary?.unique_customers ?? 0)],
        ["سفارش ردشده", Number(summary?.rejected_orders ?? 0)],
        ["سفارش لغوشده", Number(summary?.cancelled_orders ?? 0)],
      ],
    },
    {
      name: "فروش روزانه",
      rows: [["تاریخ", "فروش (تومان)", "تعداد سفارش تحویل‌شده"], ...(operational?.daily_sales ?? []).map((day) => [day.date, Number(day.sales_toman), Number(day.delivered_orders)])],
    },
    {
      name: "غذاهای پرفروش",
      rows: [["غذا", "تعداد فروخته‌شده", "فروش (تومان)"], ...(operational?.top_items ?? []).map((item) => [item.item_name, Number(item.quantity), Number(item.sales_toman)])],
    },
    {
      name: "ساعات شلوغ",
      rows: [["ساعت تهران", "سفارش تحویل‌شده", "فروش (تومان)"], ...(operational?.busy_hours ?? []).map((hour) => [String(hour.hour) + ":00", Number(hour.delivered_orders), Number(hour.sales_toman)])],
    },
    {
      name: "عملکرد میزها",
      rows: [["میز", "تعداد سفارش", "فروش (تومان)", "میانگین سفارش (تومان)"], ...(operational?.tables ?? []).map((table) => [table.table_label, Number(table.delivered_orders), Number(table.sales_toman), Number(table.average_order_toman)])],
    },
    {
      name: "دلیل رد",
      rows: [["دلیل", "تعداد"], ...(operational?.rejection_reasons ?? []).map((item) => [item.reason, Number(item.count)])],
    },
    {
      name: "دلیل لغو",
      rows: [["دلیل", "تعداد"], ...(operational?.cancellation_reasons ?? []).map((item) => [item.reason, Number(item.count)])],
    },
    {
      name: "مشتریان پرتکرار",
      rows: [["نام", "شماره همراه", "سفارش تحویل‌شده", "فروش (تومان)"], ...(operational?.customers ?? []).map((item) => [item.customer_name, item.customer_phone_e164, Number(item.delivered_orders), Number(item.sales_toman)])],
    },
  ];

  if (isManager && financial) {
    sheets.push({
      name: "خلاصه مالی",
      rows: [
        ["شاخص", "مبلغ (تومان)"],
        ["فروش تحویل‌شده", Number(financial.sales_toman)],
        ["بهای مواد مصرف‌شده", Number(financial.cost_of_goods_toman)],
        ["هزینه‌های ثبت‌شده", Number(financial.expenses_toman)],
        ["سود تخمینی", Number(financial.estimated_profit_toman)],
      ],
    });
    sheets.push({
      name: "هزینه‌ها",
      rows: [["تاریخ", "دسته", "شرح", "مبلغ (تومان)"], ...expenses.map((expense) => [expense.expense_date, categoryNames[expense.category] ?? expense.category, expense.description, Number(expense.amount_toman)])],
    });
    sheets.push({
      name: "هزینه به تفکیک",
      rows: [["دسته", "مبلغ (تومان)"], ...financial.expenses_by_category.map((item) => [categoryNames[item.category] ?? item.category, Number(item.amount_toman)])],
    });
    sheets.push({
      name: "روند مالی روزانه",
      rows: [["تاریخ", "فروش (تومان)", "بهای مواد (تومان)", "هزینه‌ها (تومان)", "سود تخمینی (تومان)"], ...financial.daily.map((day) => [
        day.date,
        Number(day.sales_toman),
        Number(day.cost_of_goods_toman),
        Number(day.expenses_toman),
        Number(day.estimated_profit_toman),
      ])],
    });
  }

  return <div className="reports-print-root space-y-6 print:space-y-4">
    <header className="report-print-heading flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-[10px] font-black tracking-widest text-[#d66b37]">تحلیل عملکرد مجموعه</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">گزارش‌ها و آمار</h1>
        <p className="mt-2 text-xs leading-6 text-[#899197]">فروش فقط از سفارش‌های تحویل‌شده محاسبه می‌شود. بازهٔ زمانی بر اساس تقویم و ساعت تهران است.</p>
      </div>
      <ReportExport sheets={sheets} fileName={"foodly-reports-" + fromDate + "-to-" + toDate} allowExcel={isManager} />
    </header>

    <form method="get" className="print:hidden rounded-[1.3rem] border border-[#ebe5dc] bg-white p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block text-xs font-bold">از تاریخ<input name="from" type="date" required defaultValue={fromDate} className={inputClass + " mt-2"} /></label>
        <label className="block text-xs font-bold">تا تاریخ<input name="to" type="date" required defaultValue={toDate} className={inputClass + " mt-2"} /></label>
        <button className="min-h-11 rounded-xl bg-[#202a32] px-5 text-xs font-bold text-white hover:bg-[#34434d]">اعمال بازه</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={"/dashboard/reports?from=" + today + "&to=" + today} className="rounded-full bg-[#faf5ef] px-3 py-2 text-[10px] font-bold text-[#9b6547]">امروز</a>
        <a href={"/dashboard/reports?from=" + offsetDate(today, -1) + "&to=" + offsetDate(today, -1)} className="rounded-full bg-[#faf5ef] px-3 py-2 text-[10px] font-bold text-[#9b6547]">دیروز</a>
        <a href={"/dashboard/reports?from=" + offsetDate(today, -6) + "&to=" + today} className="rounded-full bg-[#faf5ef] px-3 py-2 text-[10px] font-bold text-[#9b6547]">۷ روز اخیر</a>
        <a href={"/dashboard/reports?from=" + today.slice(0, 7) + "-01&to=" + today} className="rounded-full bg-[#faf5ef] px-3 py-2 text-[10px] font-bold text-[#9b6547]">از ابتدای ماه</a>
        <a href={"/dashboard/reports?from=" + today.slice(0, 4) + "-01-01&to=" + today} className="rounded-full bg-[#faf5ef] px-3 py-2 text-[10px] font-bold text-[#9b6547]">از ابتدای سال</a>
      </div>
    </form>

    {(query.error || operationalResult.error || (isManager && (financialResult.error || expensesResult.error))) &&
      <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] p-4 text-xs leading-6 text-[#a64c2a]">
        {query.error === "expense" ? "اطلاعات هزینه معتبر نیست." : query.error === "expense-save" ? "ثبت هزینه انجام نشد." : "گزارش کامل دریافت نشد. بازهٔ زمانی را بررسی کنید؛ حداکثر بازه ۳۶۶ روز است."}
      </p>}
    {query.success === "expense" && <p role="status" className="rounded-xl border border-[#cfe6d5] bg-[#f0f8f1] p-4 text-xs text-[#3d7650]">هزینه با موفقیت ثبت شد.</p>}

    {!operational && <div className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center"><h2 className="font-black">اطلاعاتی برای این بازه ثبت نشده است</h2><p className="mt-2 text-xs text-[#92999e]">پس از تحویل سفارش‌ها، آمار فروش در این صفحه نمایش داده می‌شود.</p></div>}

    {operational && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-[#202a32] p-5 text-white sm:col-span-2"><p className="text-[10px] font-bold text-[#ffb58f]">فروش سفارش‌های تحویل‌شده</p><p className="mt-2 text-2xl font-black">{money(summary?.sales_toman ?? 0)}</p><p className="mt-2 text-[10px] text-white/55">{count(summary?.delivered_orders ?? 0)} سفارش تحویل‌شده</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">میانگین هر سفارش</p><p className="mt-2 text-xl font-black">{money(summary?.average_order_toman ?? 0)}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">تغییر فروش نسبت به بازهٔ قبل</p><p className={"mt-2 text-xl font-black " + (change === null ? "text-[#92999e]" : change >= 0 ? "text-[#377c51]" : "text-[#b35b42]")}>{change === null ? "بدون دادهٔ مقایسه" : (change > 0 ? "+" : "") + new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(change) + "٪"}</p><p className="mt-1 text-[10px] text-[#92999e]">دورهٔ قبلی با همین تعداد روز</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">میزهای استفاده‌شده</p><p className="mt-2 text-xl font-black">{count(summary?.used_tables ?? 0)}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">مشتریان یکتا</p><p className="mt-2 text-xl font-black">{count(summary?.unique_customers ?? 0)}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">سفارش‌های ردشده</p><p className="mt-2 text-xl font-black">{count(summary?.rejected_orders ?? 0)}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">سفارش‌های لغوشده</p><p className="mt-2 text-xl font-black">{count(summary?.cancelled_orders ?? 0)}</p></div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold text-[#d66b37]">روند فروش</p><h2 className="mt-1 text-base font-black">فروش روزانه</h2></div><span className="text-[10px] text-[#92999e]">تومان</span></div>
          <div className="mt-6 flex h-48 items-end gap-2 border-b border-[#eee8df] pb-2">
            {operational.daily_sales.map((day) => {
              const value = Number(day.sales_toman);
              const height = value === 0 ? 2 : Math.max(5, (value / maxDaily) * 100);
              return <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <span className="max-w-full truncate text-[9px] font-bold text-[#849099]">{value ? count(value) : "۰"}</span>
                <div title={money(value)} className="w-full max-w-10 rounded-t-lg bg-[#f0783c]" style={{ height: height + "%" }} />
                <span className="text-[9px] text-[#92999e]">{chartLabel(day.date)}</span>
              </div>;
            })}
          </div>
        </div>
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold text-[#d66b37]">محبوبیت زمانی</p><h2 className="mt-1 text-base font-black">ساعات شلوغ کافه</h2>
          <div className="mt-5 space-y-3">
            {!operational.busy_hours.length && <p className="text-xs text-[#92999e]">داده‌ای برای این بازه وجود ندارد.</p>}
            {operational.busy_hours.slice(0, 8).map((hour) => <div key={String(hour.hour)} className="grid grid-cols-[52px_1fr_32px] items-center gap-2">
              <span className="text-[10px] font-bold text-[#7d898f]" dir="ltr">{String(hour.hour).padStart(2, "0")}:00</span>
              <div className="h-2 overflow-hidden rounded-full bg-[#f1eee9]"><div className="h-full rounded-full bg-[#e6a06f]" style={{ width: Math.max(3, (Number(hour.delivered_orders) / maxBusy) * 100) + "%" }} /></div>
              <span className="text-left text-[10px] text-[#92999e]">{count(hour.delivered_orders)}</span>
            </div>)}
          </div>
          <p className="mt-4 text-[10px] text-[#a1a7a9]">ساعت سفارش‌ها به وقت تهران نمایش داده می‌شود.</p>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold text-[#d66b37]">محصولات برتر</p><h2 className="mt-1 text-base font-black">غذاهای پرفروش</h2>
          <div className="mt-4 divide-y divide-[#f0ece6]">
            {!operational.top_items.length && <p className="py-5 text-xs text-[#92999e]">هنوز فروش تحویل‌شده‌ای برای رتبه‌بندی وجود ندارد.</p>}
            {operational.top_items.map((item, index) => <div key={item.menu_item_id + item.item_name} className="flex items-center gap-3 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#fff2e8] text-xs font-black text-[#b7653b]">{count(index + 1)}</span>
              <p className="min-w-0 flex-1 truncate text-xs font-bold">{item.item_name}</p>
              <div className="text-left"><p className="text-xs font-black">{count(item.quantity)} عدد</p><p className="mt-1 text-[10px] text-[#92999e]">{money(item.sales_toman)}</p></div>
            </div>)}
          </div>
        </div>
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold text-[#d66b37]">عملکرد میز</p><h2 className="mt-1 text-base font-black">فروش به تفکیک میز</h2>
          <div className="mt-4 space-y-2">
            {!operational.tables.length && <p className="py-5 text-xs text-[#92999e]">میزی در بازهٔ انتخابی فروش تحویل‌شده ندارد.</p>}
            {operational.tables.slice(0, 8).map((table) => <div key={table.table_id} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8f4] p-3">
              <div><p className="text-xs font-bold">{table.table_label}</p><p className="mt-1 text-[10px] text-[#92999e]">{count(table.delivered_orders)} سفارش</p></div>
              <div className="text-left"><p className="text-xs font-black">{money(table.sales_toman)}</p><p className="mt-1 text-[10px] text-[#92999e]">میانگین {money(table.average_order_toman)}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold text-[#d66b37]">کیفیت عملیات</p><h2 className="mt-1 text-base font-black">دلایل رد سفارش</h2>
          <div className="mt-4 space-y-2">
            {!operational.rejection_reasons.length && <p className="py-4 text-xs text-[#92999e]">سفارشی در این بازه رد نشده است.</p>}
            {operational.rejection_reasons.map((item) => <div key={item.reason} className="flex items-center justify-between rounded-xl bg-[#faf8f4] p-3 text-xs"><span>{item.reason}</span><strong>{count(item.count)}</strong></div>)}
          </div>
        </div>
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold text-[#d66b37]">کیفیت عملیات</p><h2 className="mt-1 text-base font-black">دلایل لغو سفارش</h2>
          <div className="mt-4 space-y-2">
            {!operational.cancellation_reasons.length && <p className="py-4 text-xs text-[#92999e]">سفارشی در این بازه لغو نشده است.</p>}
            {operational.cancellation_reasons.map((item) => <div key={item.reason} className="flex items-center justify-between rounded-xl bg-[#faf8f4] p-3 text-xs"><span>{item.reason}</span><strong>{count(item.count)}</strong></div>)}
          </div>
        </div>
      </section>

      <section className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
        <p className="text-[10px] font-bold text-[#d66b37]">مشتریان پرتکرار</p><h2 className="mt-1 text-base font-black">تعداد سفارش و مبلغ خرید</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-right text-xs">
            <thead><tr className="border-b border-[#eee8df] text-[10px] text-[#92999e]"><th className="p-3">مشتری</th><th className="p-3">شماره همراه</th><th className="p-3">سفارش تحویل‌شده</th><th className="p-3">مجموع خرید</th></tr></thead>
            <tbody>{operational.customers.map((customer) => <tr key={customer.customer_phone_e164} className="border-b border-[#f3f0eb] last:border-0"><td className="p-3 font-bold">{customer.customer_name}</td><td className="p-3" dir="ltr">{customer.customer_phone_e164}</td><td className="p-3">{count(customer.delivered_orders)}</td><td className="p-3 font-bold">{money(customer.sales_toman)}</td></tr>)}</tbody>
          </table>
          {!operational.customers.length && <p className="py-5 text-xs text-[#92999e]">داده‌ای برای مشتریان این بازه وجود ندارد.</p>}
        </div>
      </section>
    </>}

    {isManager && financial && <>
      <section className="space-y-4 border-t border-[#e8dfd5] pt-7">
        <header><p className="text-[10px] font-bold text-[#2f8057]">گزارش محرمانهٔ مدیر</p><h2 className="mt-1 text-xl font-black">نمای مالی و سود تخمینی</h2><p className="mt-2 text-[10px] leading-6 text-[#92999e]">این محاسبه بر اساس فروش تحویل‌شده، بهای مواد مصرف‌شده از دستورهای ثبت‌شده و هزینه‌های واردشده است؛ جایگزین حسابداری رسمی و مالیاتی نیست.</p></header>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#dfe8df] bg-white p-5"><p className="text-[10px] text-[#92999e]">فروش</p><p className="mt-2 text-lg font-black">{money(financial.sales_toman)}</p></div>
          <div className="rounded-2xl border border-[#dfe8df] bg-white p-5"><p className="text-[10px] text-[#92999e]">بهای مواد مصرف‌شده</p><p className="mt-2 text-lg font-black">{money(financial.cost_of_goods_toman)}</p></div>
          <div className="rounded-2xl border border-[#dfe8df] bg-white p-5"><p className="text-[10px] text-[#92999e]">هزینه‌های ثبت‌شده</p><p className="mt-2 text-lg font-black">{money(financial.expenses_toman)}</p></div>
          <div className="rounded-2xl bg-[#203b32] p-5 text-white"><p className="text-[10px] text-white/60">سود تخمینی</p><p className="mt-2 text-lg font-black">{money(financial.estimated_profit_toman)}</p></div>
        </div>
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5">
            <h3 className="text-sm font-black">هزینه به تفکیک دسته</h3>
            <div className="mt-4 space-y-2">
              {!financial.expenses_by_category.length && <p className="py-4 text-xs text-[#92999e]">هزینه‌ای برای این بازه ثبت نشده است.</p>}
              {financial.expenses_by_category.map((item) => <div key={item.category} className="flex items-center justify-between rounded-xl bg-[#faf8f4] p-3 text-xs"><span>{categoryNames[item.category] ?? item.category}</span><strong>{money(item.amount_toman)}</strong></div>)}
            </div>
          </div>
          <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5">
            <h3 className="text-sm font-black">ثبت هزینهٔ جدید</h3>
            <form action={recordRestaurantExpenseAction} className="mt-4 space-y-3 print:hidden">
              <label className="block text-xs font-bold">تاریخ هزینه<input type="date" name="expense_date" required defaultValue={toDate} className={inputClass + " mt-2"} /></label>
              <label className="block text-xs font-bold">دسته<select name="category" required className={inputClass + " mt-2"}>{Object.entries(categoryNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="block text-xs font-bold">شرح هزینه<input name="description" required minLength={2} maxLength={300} placeholder="مثلاً اجارهٔ ماهانه" className={inputClass + " mt-2"} /></label>
              <label className="block text-xs font-bold">مبلغ به تومان<input name="amount_toman" required inputMode="numeric" placeholder="مثلاً ۱۵۰۰۰۰۰۰" className={inputClass + " mt-2"} /></label>
              <button className="min-h-11 w-full rounded-xl bg-[#2f8057] text-xs font-bold text-white hover:bg-[#286d49]">ثبت هزینه</button>
            </form>
          </div>
        </div>
        <div className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5">
          <h3 className="text-sm font-black">هزینه‌های ثبت‌شده در این بازه</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-right text-xs">
              <thead><tr className="border-b border-[#eee8df] text-[10px] text-[#92999e]"><th className="p-3">تاریخ</th><th className="p-3">دسته</th><th className="p-3">شرح</th><th className="p-3">مبلغ</th></tr></thead>
              <tbody>{expenses.map((expense) => <tr key={expense.id} className="border-b border-[#f3f0eb] last:border-0"><td className="p-3">{expense.expense_date}</td><td className="p-3">{categoryNames[expense.category] ?? expense.category}</td><td className="p-3">{expense.description}</td><td className="p-3 font-bold">{money(expense.amount_toman)}</td></tr>)}</tbody>
            </table>
            {!expenses.length && <p className="py-4 text-xs text-[#92999e]">هزینه‌ای برای این بازه ثبت نشده است.</p>}
          </div>
        </div>
      </section>
    </>}
    <p className="text-center text-[10px] leading-6 text-[#9ca2a4] print:hidden">گزارش فروش فقط از سفارش‌های تحویل‌شده محاسبه شده است. سفارش ثبت‌شده، ردشده یا لغوشده در مبلغ فروش وارد نمی‌شود.</p>
  </div>;
}
