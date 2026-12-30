type FeatureCardProps = {
  number: string;
  title: string;
  description: string;
};

export function FeatureCard({ number, title, description }: FeatureCardProps) {
  return (
    <article className="group rounded-[1.6rem] border border-[#ece6dc] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#f4c5aa] hover:shadow-[0_18px_45px_rgba(47,37,27,0.07)] sm:p-7">
      <span className="mb-8 grid size-11 place-items-center rounded-2xl bg-[#fff0e7] text-sm font-bold text-[#dc6b35]">
        {number}
      </span>
      <h3 className="mb-3 text-lg font-bold text-[#202a32]">{title}</h3>
      <p className="text-sm leading-8 text-[#69727b]">{description}</p>
    </article>
  );
}
