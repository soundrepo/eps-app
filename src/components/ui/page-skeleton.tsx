import { Skeleton } from "./states";

/** Generic loading placeholder for the streamed part of a page. */
export function PageSkeleton({ blocks = 3 }: { blocks?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      {Array.from({ length: blocks }, (_, i) => (
        <Skeleton key={i} className={i === 0 ? "h-16 w-full" : "h-40 w-full"} />
      ))}
    </div>
  );
}
