import { notFound } from "next/navigation";
import { getPublicMenu } from "@/lib/menu/public";
import { PublicMenu } from "@/components/menu/public-menu";
export const dynamic = "force-dynamic";

export default async function PublicTableMenuPage({ params, searchParams }: {
  params: Promise<{ slug: string; token: string }>;
  searchParams: Promise<{ reservation?: string }>;
}) {
  const { slug, token } = await params;
  const query = await searchParams;
  const data = await getPublicMenu(slug, token);
  if (!data) notFound();
  if (data.unavailable) return <main className="grid min-h-screen place-items-center bg-[#fbf8f2] p-6"><div className="max-w-md rounded-3xl border border-[#eee5db] bg-white p-8 text-center"><h1 className="text-lg font-black">این منو موقتاً در دسترس نیست</h1><p className="mt-3 text-xs leading-7 text-[#899197]">لطفاً بعداً دوباره مراجعه کنید.</p></div></main>;
  return <PublicMenu data={{ ...data, reservationError: query.reservation === "denied" }} />;
}
