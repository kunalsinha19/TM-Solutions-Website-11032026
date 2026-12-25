import Image from "next/image";

/** Page heading for the catalogue: the whole range, or one category with its machine on the stage. */
export function CategoryBanner({
  title,
  description,
  count,
  photo,
}: {
  title: string;
  description: string;
  count?: number;
  photo?: string | null;
}) {
  return (
    <div className="relative grid overflow-hidden rounded-[2rem] bg-stage text-on-stage sm:min-h-[19rem] sm:grid-cols-[1.1fr_0.9fr]">
      <div className="relative z-10 flex flex-col justify-center px-6 pb-2 pt-8 sm:px-10 sm:py-10 lg:px-14">
        <h1 className="text-4xl font-extrabold leading-[1.06] sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-on-stage/80">{description}</p>
        {count !== undefined && (
          <p className="mt-4 text-sm font-semibold tabular-nums">
            {count} {count === 1 ? "product" : "products"}
          </p>
        )}
      </div>
      <div className="relative h-52 sm:h-auto">
        {photo && (
          <Image
            key={photo}
            src={photo}
            alt=""
            fill
            priority
            sizes="(max-width: 640px) 100vw, 560px"
            className="stage-photo stage-enter p-5 sm:p-8"
          />
        )}
      </div>
    </div>
  );
}
