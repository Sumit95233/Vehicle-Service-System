import { cn } from "../../lib/format";

export function LicensePlate({ plate, size = "sm", className }: { plate?: string | null; size?: "xs" | "sm" | "md"; className?: string }) {
  if (!plate) return null;
  return (
    <span className={cn("hsrp-plate shrink-0 whitespace-nowrap select-all", className)}>
      <span className="hsrp-band">
        <span className="h-1 w-1 rounded-full bg-amber-300 mb-[1px]" />
        IND
      </span>
      <span
        className={cn(
          "px-2",
          size === "xs" && "text-[10px] py-[2px]",
          size === "sm" && "text-[11px] py-[3px]",
          size === "md" && "text-xs py-1 px-2.5"
        )}
      >
        {plate}
      </span>
    </span>
  );
}
