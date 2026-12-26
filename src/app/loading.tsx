import { Card } from "@/components/ui/card";

function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={"rounded-md bg-muted motion-safe:animate-pulse " + className}
    />
  );
}

export default function Loading() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-4">
      <div className="row">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-10 w-64" />
      </div>
      <div className="frame grid grid-cols-2 gap-1.5 max-[350px]:grid-cols-1 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="gap-4 p-3 sm:p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <Card className="p-5">
          <Skeleton className="h-5 w-44" />
          <div className="flex h-56 items-end gap-2 border-b">
            {[
              28, 33, 25, 36, 40, 32, 35, 41, 75, 90, 85, 50, 38, 30, 35, 29,
            ].map((height, i) => (
              <div
                key={i}
                className="grow rounded-t bg-muted motion-safe:animate-pulse"
                style={{ height: height + "%", animationDelay: i * 65 + "ms" }}
              />
            ))}
          </div>
          <Skeleton className="h-9 w-40 self-end" />
        </Card>
        <Card className="p-5">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 6 }, (_, i) => (
            <div className="row" key={i}>
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
