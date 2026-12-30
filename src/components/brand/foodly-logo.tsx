type FoodlyLogoProps = {
  compact?: boolean;
  light?: boolean;
};

export function FoodlyLogo({ compact = false, light = false }: FoodlyLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="Foodly">
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-2xl bg-[#f0783c] text-xl font-black text-white shadow-[0_8px_20px_rgba(240,120,60,0.24)]"
      >
        f
      </span>
      {!compact && (
        <span
          className={"text-[1.45rem] font-black tracking-tight " + (light ? "text-white" : "text-[#202a32]")}
        >
          foodly<span className="text-[#f0783c]">.</span>
        </span>
      )}
    </span>
  );
}
