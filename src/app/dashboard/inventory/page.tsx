import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import {
  adjustInventoryStockAction,
  createInventoryIngredientAction,
  recordInventoryPurchaseAction,
  removeMenuItemRecipeAction,
  saveMenuItemRecipeAction,
} from "./actions";

export const dynamic = "force-dynamic";

type Ingredient = {
  id: string;
  name: string;
  unit: "g" | "kg" | "ml" | "l" | "piece";
  on_hand_quantity: number | string;
  reorder_threshold: number | string;
  average_unit_cost_toman: number | string;
  is_low_stock: boolean;
  recipe_count: number;
};
type Movement = {
  id: string;
  ingredient_name: string;
  movement_type: string;
  quantity_change: number | string;
  unit_cost_toman: number | string;
  reason: string;
  created_at: string;
};
type Recipe = {
  id: string;
  menu_item_id: string;
  menu_item_name: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: string;
  quantity_per_item: number | string;
};

const units: Record<string, string> = {
  g: "گرم",
  kg: "کیلوگرم",
  ml: "میلی‌لیتر",
  l: "لیتر",
  piece: "عدد",
};
const money = (value: number) => new Intl.NumberFormat("fa-IR").format(Math.round(value)) + " تومان";
const quantity = (value: number, unit: string) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 3 }).format(Number(value)) + " " + (units[unit] ?? unit);

const inputClass = "min-h-10 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 text-xs outline-none focus:border-[#ed9a6d]";
const buttonClass = "min-h-10 rounded-xl bg-[#202a32] px-4 text-xs font-bold text-white transition hover:bg-[#34434d]";

export default async function InventoryPage({ searchParams }: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");

  const [{ data: ingredientData, error: ingredientError }, { data: recipeData, error: recipeError }, { data: movementData, error: movementError }, { data: menuItems }, query] = await Promise.all([
    context.supabase.rpc("list_inventory_ingredients"),
    context.supabase.rpc("list_menu_item_recipes"),
    context.supabase.rpc("list_inventory_movements", { p_ingredient_id: null, p_limit: 40 }),
    context.supabase.from("menu_items").select("id,name").eq("restaurant_id", context.restaurant.id).is("deleted_at", null).order("name"),
    searchParams,
  ]);

  const ingredients = Array.isArray(ingredientData) ? ingredientData as Ingredient[] : [];
  const recipes = Array.isArray(recipeData) ? recipeData as Recipe[] : [];
  const movements = Array.isArray(movementData) ? movementData as Movement[] : [];
  const foods = menuItems ?? [];
  const lowStock = ingredients.filter((ingredient) => ingredient.is_low_stock).length;

  const errors: Record<string, string> = {
    ingredient: "نام، واحد و مقادیر اولیه معتبر نیستند.",
    "duplicate-ingredient": "ماده‌ای با این نام قبلاً ثبت شده است.",
    "ingredient-save": "ثبت مادهٔ اولیه انجام نشد.",
    purchase: "مقدار یا مبلغ خرید معتبر نیست.",
    "purchase-save": "ثبت خرید انجام نشد.",
    adjustment: "مقدار اصلاح موجودی و دلیل آن را بررسی کنید.",
    "negative-stock": "این اصلاح باعث موجودی منفی می‌شود؛ عملیات انجام نشد.",
    "adjustment-save": "اصلاح موجودی انجام نشد.",
    recipe: "غذا، ماده و مقدار مصرف را بررسی کنید.",
    "recipe-save": "ثبت دستور مصرف انجام نشد.",
    "recipe-remove": "حذف جزء دستور مصرف انجام نشد.",
  };
  const successes: Record<string, string> = {
    ingredient: "مادهٔ اولیه ثبت شد.",
    purchase: "خرید و موجودی جدید ثبت شد.",
    adjustment: "گردش اصلاح موجودی ثبت شد.",
    recipe: "دستور مصرف غذا ذخیره شد.",
    "recipe-removed": "جزء دستور مصرف حذف شد.",
  };

  return <div className="space-y-7">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[10px] font-black tracking-widest text-[#d66b37]">انبار و مواد اولیه</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">مدیریت موجودی</h1>
        <p className="mt-2 max-w-2xl text-xs leading-7 text-[#899197]">مواد اولیه، خریدها و دستور مصرف غذاها را ثبت کنید. مصرف مواد در زمان تأیید سفارش به‌صورت خودکار و تراکنشی از موجودی کم می‌شود.</p>
      </div>
      <a href="/dashboard/reports" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#eaded2] bg-white px-4 text-xs font-bold text-[#9b5b39]">مشاهدهٔ گزارش‌ها ←</a>
    </header>

    {query.error && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] px-4 py-3 text-xs text-[#a64c2a]">{errors[query.error] ?? "عملیات انجام نشد. اطلاعات را بررسی کنید."}</p>}
    {query.success && <p role="status" className="rounded-xl border border-[#cfe6d5] bg-[#f0f8f1] px-4 py-3 text-xs text-[#3d7650]">{successes[query.success] ?? "تغییرات ذخیره شد."}</p>}
    {(ingredientError || recipeError || movementError) && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] px-4 py-3 text-xs text-[#a64c2a]">دریافت اطلاعات انبار کامل نشد. صفحه را تازه‌سازی کنید.</p>}

    <section className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">مواد فعال</p><p className="mt-2 text-3xl font-black">{ingredients.length.toLocaleString("fa-IR")}</p></div>
      <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">در آستانهٔ کمبود</p><p className="mt-2 text-3xl font-black text-[#bd6843]">{lowStock.toLocaleString("fa-IR")}</p></div>
      <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">دستورهای مصرف</p><p className="mt-2 text-3xl font-black">{recipes.length.toLocaleString("fa-IR")}</p></div>
    </section>

    <section className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
      <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
        <p className="text-[10px] font-bold text-[#d66b37]">دفتر انبار</p>
        <h2 className="mt-1 text-lg font-black">افزودن مادهٔ اولیه</h2>
        <p className="mt-2 text-[11px] leading-6 text-[#92999e]">برای هر ماده یک واحد ثابت انتخاب کنید؛ مقدار دستور مصرف غذا نیز با همین واحد ثبت می‌شود.</p>
        <form action={createInventoryIngredientAction} className="mt-5 space-y-3">
          <label className="block text-xs font-bold">نام ماده<input name="name" required minLength={2} maxLength={100} placeholder="مثلاً دانهٔ قهوه" className={inputClass + " mt-2"} /></label>
          <label className="block text-xs font-bold">واحد اندازه‌گیری<select name="unit" required className={inputClass + " mt-2"}><option value="g">گرم</option><option value="kg">کیلوگرم</option><option value="ml">میلی‌لیتر</option><option value="l">لیتر</option><option value="piece">عدد</option></select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-bold">حد هشدار کمبود<input name="reorder_threshold" required inputMode="decimal" defaultValue="0" className={inputClass + " mt-2"} /></label>
            <label className="block text-xs font-bold">موجودی اولیه<input name="opening_quantity" required inputMode="decimal" defaultValue="0" className={inputClass + " mt-2"} /></label>
          </div>
          <label className="block text-xs font-bold">بهای هر واحد اولیه (تومان)<input name="opening_unit_cost_toman" required inputMode="numeric" defaultValue="0" className={inputClass + " mt-2"} /></label>
          <button className="min-h-11 w-full rounded-xl bg-[#f0783c] text-xs font-black text-white hover:bg-[#df6b34]">ثبت مادهٔ اولیه</button>
        </form>
      </div>

      <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold text-[#d66b37]">دستور مصرف</p><h2 className="mt-1 text-lg font-black">مواد لازم برای هر غذا</h2></div><span className="rounded-full bg-[#fbf4ec] px-3 py-1.5 text-[10px] font-bold text-[#9b6547]">{recipes.length} جزء</span></div>
        <p className="mt-2 text-[11px] leading-6 text-[#92999e]">مثلاً اگر برای هر فنجان ۱۸ گرم قهوه مصرف می‌شود، مقدار ۱۸ را ثبت کنید. چند ماده می‌تواند به یک غذا متصل باشد.</p>
        {ingredients.length && foods.length ? <form action={saveMenuItemRecipeAction} className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold">غذا<select name="menu_item_id" required className={inputClass + " mt-2"}>{foods.map((food) => <option key={food.id} value={food.id}>{food.name}</option>)}</select></label>
          <label className="block text-xs font-bold">مادهٔ اولیه<select name="ingredient_id" required className={inputClass + " mt-2"}>{ingredients.map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.name} ({units[ingredient.unit]})</option>)}</select></label>
          <label className="block text-xs font-bold sm:col-span-2">مقدار مصرف برای یک عدد<input name="quantity_per_item" required inputMode="decimal" placeholder="مثلاً ۱۸" className={inputClass + " mt-2"} /></label>
          <button className={buttonClass + " sm:col-span-2"}>ذخیرهٔ دستور مصرف</button>
        </form> : <p className="mt-5 rounded-xl bg-[#fbf7f1] p-4 text-xs leading-6 text-[#8b9499]">برای تعریف دستور مصرف، ابتدا حداقل یک مادهٔ اولیه و یک غذا ثبت کنید.</p>}
        <div className="mt-5 space-y-2 border-t border-[#f0ece6] pt-4">
          <h3 className="text-xs font-black">دستورهای ثبت‌شده</h3>
          {!recipes.length && <p className="rounded-xl bg-[#faf8f4] p-4 text-[11px] text-[#92999e]">هنوز دستور مصرفی تعریف نشده است.</p>}
          {recipes.map((recipe) => <div key={recipe.id} className="flex items-center gap-3 rounded-xl bg-[#faf8f4] p-3">
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{recipe.menu_item_name}</p><p className="mt-1 truncate text-[10px] text-[#92999e]">{recipe.ingredient_name} · {quantity(Number(recipe.quantity_per_item), recipe.unit)} برای هر عدد</p></div>
            <form action={removeMenuItemRecipeAction}><input type="hidden" name="recipe_id" value={recipe.id} /><button className="rounded-lg border border-[#ecd9ce] px-3 py-2 text-[10px] font-bold text-[#a95b3a]">حذف</button></form>
          </div>)}
        </div>
      </div>
    </section>

    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold text-[#d66b37]">موجودی جاری</p><h2 className="mt-1 text-xl font-black">فهرست مواد اولیه</h2></div><span className="text-[10px] text-[#92999e]">مقادیر در لحظه از دفتر انبار خوانده می‌شوند</span></div>
      {!ingredients.length && <div className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center"><h3 className="font-black">انبار هنوز ساخته نشده است</h3><p className="mt-2 text-xs text-[#92999e]">از فرم افزودن مادهٔ اولیه شروع کنید.</p></div>}
      <div className="grid gap-3 lg:grid-cols-2">
        {ingredients.map((ingredient) => <article key={ingredient.id} className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="truncate text-base font-black">{ingredient.name}</h3><p className="mt-1 text-[10px] text-[#92999e]">بهای میانگین: {money(Number(ingredient.average_unit_cost_toman))} برای هر {units[ingredient.unit]}</p></div>
            <span className={"shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold " + (ingredient.is_low_stock ? "bg-[#fff0e8] text-[#a64f2b]" : "bg-[#eff7f0] text-[#477952]")}>{ingredient.is_low_stock ? "نیازمند تأمین" : "موجودی مناسب"}</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[#faf8f4] p-4">
            <div><p className="text-[10px] text-[#92999e]">موجودی فعلی</p><p className="mt-1 text-xl font-black tabular-nums">{quantity(Number(ingredient.on_hand_quantity), ingredient.unit)}</p></div>
            <div><p className="text-[10px] text-[#92999e]">حد هشدار</p><p className="mt-1 text-xl font-black tabular-nums">{quantity(Number(ingredient.reorder_threshold), ingredient.unit)}</p></div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <details className="rounded-xl border border-[#eee6dd] p-3">
              <summary className="cursor-pointer text-xs font-bold text-[#6c7d72]">ثبت خرید جدید</summary>
              <form action={recordInventoryPurchaseAction} className="mt-3 space-y-2">
                <input type="hidden" name="ingredient_id" value={ingredient.id} />
                <label className="block text-[10px] font-bold">مقدار خرید ({units[ingredient.unit]})<input name="quantity" required inputMode="decimal" className={inputClass + " mt-1"} /></label>
                <label className="block text-[10px] font-bold">هزینهٔ کل خرید (تومان)<input name="total_cost_toman" required inputMode="numeric" className={inputClass + " mt-1"} /></label>
                <input name="reason" maxLength={300} placeholder="توضیح خرید (اختیاری)" className={inputClass} />
                <button className="min-h-9 w-full rounded-lg bg-[#2f8057] text-[10px] font-bold text-white">ثبت خرید و افزایش موجودی</button>
              </form>
            </details>
            <details className="rounded-xl border border-[#eee6dd] p-3">
              <summary className="cursor-pointer text-xs font-bold text-[#8a6c58]">اصلاح موجودی</summary>
              <form action={adjustInventoryStockAction} className="mt-3 space-y-2">
                <input type="hidden" name="ingredient_id" value={ingredient.id} />
                <label className="block text-[10px] font-bold">نوع اصلاح<select name="direction" className={inputClass + " mt-1"}><option value="in">افزایش</option><option value="out">کاهش</option></select></label>
                <label className="block text-[10px] font-bold">مقدار ({units[ingredient.unit]})<input name="quantity_change" required inputMode="decimal" className={inputClass + " mt-1"} /></label>
                <label className="block text-[10px] font-bold">دلیل اصلاح<input name="reason" required minLength={2} maxLength={300} className={inputClass + " mt-1"} /></label>
                <button className="min-h-9 w-full rounded-lg bg-[#202a32] text-[10px] font-bold text-white">ثبت اصلاح موجودی</button>
              </form>
            </details>
          </div>
        </article>)}
      </div>
    </section>
    <section className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
      <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold text-[#d66b37]">دفتر گردش انبار</p><h2 className="mt-1 text-lg font-black">آخرین تغییرات موجودی</h2></div><span className="text-[10px] text-[#92999e]">۴۰ گردش اخیر</span></div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-right text-xs">
          <thead><tr className="border-b border-[#eee8df] text-[10px] text-[#92999e]"><th className="p-3">تاریخ</th><th className="p-3">ماده</th><th className="p-3">نوع گردش</th><th className="p-3">مقدار</th><th className="p-3">شرح</th></tr></thead>
          <tbody>{movements.map((movement) => {
            const ingredient = ingredients.find((entry) => entry.name === movement.ingredient_name);
            const unit = ingredient?.unit ?? "";
            const typeNames: Record<string,string> = {
              opening_balance: "موجودی اولیه",
              purchase: "خرید",
              adjustment_in: "اصلاح افزایشی",
              adjustment_out: "اصلاح کاهشی",
              order_consumption: "مصرف سفارش",
              order_reversal: "بازگشت لغو سفارش",
            };
            const amount = Number(movement.quantity_change);
            return <tr key={movement.id} className="border-b border-[#f3f0eb] last:border-0">
              <td className="whitespace-nowrap p-3 text-[10px] text-[#899197]">{new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",dateStyle:"short",timeStyle:"short"}).format(new Date(movement.created_at))}</td>
              <td className="p-3 font-bold">{movement.ingredient_name}</td>
              <td className="p-3">{typeNames[movement.movement_type] ?? movement.movement_type}</td>
              <td className={"p-3 font-black " + (amount >= 0 ? "text-[#477952]" : "text-[#b35b42]")} dir="ltr">{amount > 0 ? "+" : ""}{new Intl.NumberFormat("fa-IR",{maximumFractionDigits:3}).format(amount)} {unit}</td>
              <td className="max-w-[220px] truncate p-3 text-[10px] text-[#92999e]">{movement.reason}</td>
            </tr>;
          })}</tbody>
        </table>
        {!movements.length && <p className="py-6 text-center text-xs text-[#92999e]">هنوز گردش انباری ثبت نشده است.</p>}
      </div>
    </section>
    <p className="text-[10px] leading-6 text-[#9ca2a4]">هر خرید، اصلاح، مصرف سفارش و بازگشت موجودی به‌عنوان یک گردش مستقل ثبت می‌شود. سوابق قبلی پاک نمی‌شوند. تأیید سفارش با موجودی ناکافی متوقف خواهد شد.</p>
  </div>;
}
