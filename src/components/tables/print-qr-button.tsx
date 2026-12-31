"use client";

export function PrintQrButton() {
  return <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#202a32] px-4 text-xs font-bold text-white transition hover:bg-[#34434d]">چاپ همه QRها / ذخیره PDF</button>;
}
