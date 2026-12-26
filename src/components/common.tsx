import { Card } from "./ui/card";
import { Badge } from "./ui/badge";
export function Panel({
  id,
  children,
  className = "",
}: {
  children: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div id={id} className={"frame " + className}>
      <Card className="h-full gap-4 p-4 sm:p-5">{children}</Card>
    </div>
  );
}
export function Title({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="row">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const color =
    (
      {
        filled: "green",
        resolved: "green",
        rejected: "red",
        firing: "red",
        partial: "purple",
        pending: "amber",
        acknowledged: "cyan",
        submitted: "cyan",
        normal: "green",
      } as Record<string, string>
    )[value.toLowerCase()] ?? "";
  return (
    <Badge variant="outline" className={"tone capitalize " + color}>
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </Badge>
  );
}
