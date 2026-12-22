import type { ReactNode } from "react";
import { PlayOnView } from "@/components/site/play/PlayOnView";

/**
 * A small animation inside a card: one movement that starts when the card
 * comes into view, ends in a picture that stays for a few seconds, and then
 * plays again. Parts that move carry
 * `site-anim` and a class that names their keyframes; without motion they must
 * already look finished.
 */
export function MiniPlay({
  label,
  className,
  fill = false,
  children,
}: {
  /** What the picture shows, for people who do not see it. */
  label: string;
  className?: string;
  /** Takes the height that is left in the card; for pictures its edge cuts off. */
  fill?: boolean;
  children: ReactNode;
}) {
  const box = fill ? "flex grow flex-col" : "";
  return (
    <PlayOnView className={`site-mini ${box} ${className ?? ""}`}>
      <div role="img" aria-label={label} className={box}>
        <div aria-hidden="true" className={box}>
          {children}
        </div>
      </div>
    </PlayOnView>
  );
}
