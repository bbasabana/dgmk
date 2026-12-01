type Variant = "lockup" | "dgmk" | "emblem";
const SIZE: Record<Variant, [number, number]> = { lockup: [960, 393], dgmk: [720, 474], emblem: [360, 393] };

/** Pre-compressed AVIF (~57 KB) with WebP fallback (~104 KB) · vs 318 KB original. */
export function BrandLogo({ variant = "lockup", className, priority }: { variant?: Variant; className?: string; priority?: boolean }) {
  const [w, h] = SIZE[variant];
  return (
    <picture>
      <source srcSet={`/brand/${variant}.avif`} type="image/avif" />
      <img
        src={`/brand/${variant}.webp`}
        width={w}
        height={h}
        alt="DGMK · Direction de Gestion des Marchés de Kinshasa, Ville de Kinshasa"
        className={className}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
      />
    </picture>
  );
}
