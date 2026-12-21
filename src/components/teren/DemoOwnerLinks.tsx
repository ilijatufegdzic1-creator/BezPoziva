import { openDemoAsOwner } from "@/app/teren/actions/demo";
import { ghostButtonClass } from "@/components/teren/ui";
import { OWNER_DEMOS } from "@/lib/demo-entry";

/**
 * „Uđi kao šef“: one button per demo, each signing this browser into that
 * demo's admin as its owner. Shown to whoever is signed in to /teren.
 */
export function DemoOwnerLinks() {
  return (
    <div className="flex flex-wrap gap-2">
      {OWNER_DEMOS.map((demo) => (
        <form key={demo.id} action={openDemoAsOwner.bind(null, demo.id)}>
          <button type="submit" className={ghostButtonClass}>
            {demo.label}: uđi kao šef
          </button>
        </form>
      ))}
    </div>
  );
}
