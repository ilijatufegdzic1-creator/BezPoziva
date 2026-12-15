/**
 * The wavy edge of a coloured band. It takes the band's colour from
 * --site-tone, so it sits inside the element that sets a site-tone-* class.
 * `flip` turns it into the bottom edge.
 */
export function Wave({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      className={`site-wave ${flip ? "site-wave-flip" : ""}`}
    >
      <path d="M0 48 C180 12 360 8 540 30 C720 52 900 76 1080 58 C1260 40 1350 22 1440 26 L1440 80 L0 80 Z" />
    </svg>
  );
}
