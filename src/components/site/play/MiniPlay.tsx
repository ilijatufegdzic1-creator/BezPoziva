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
  children,
}: {
  /** What the picture shows, for people who do not see it. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <PlayOnView className={`site-mini ${className ?? ""}`}>
      <div role="img" aria-label={label}>
        <div aria-hidden="true">{children}</div>
      </div>
    </PlayOnView>
  );
}
