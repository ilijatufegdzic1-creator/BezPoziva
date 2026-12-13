import { MARKETING_YOUTUBE_ID } from "@/lib/marketing";

const youtubeId = MARKETING_YOUTUBE_ID.trim();

export function SiteVideo() {
  return (
    <section className="mt-16">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-accent-muted/30 bg-[#1a0908] shadow-[0_2px_0_rgba(0,0,0,0.22),0_8px_18px_rgba(0,0,0,0.28)]">
        {youtubeId ? (
          <iframe
            title="Pogledajte kako radi"
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-foreground">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_8px_18px_rgba(0,0,0,0.35)]">
              <svg
                viewBox="0 0 24 24"
                className="ml-0.5 h-7 w-7 fill-current"
                aria-hidden="true"
              >
                <path d="M8 5.14v13.72L19.5 12 8 5.14z" />
              </svg>
            </span>
            <p className="font-display text-lg font-bold">Pogledajte kako radi</p>
          </div>
        )}
      </div>
    </section>
  );
}
