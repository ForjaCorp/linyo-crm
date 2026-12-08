import { LinyoMark } from "@/components/LinyoMark";

export function LinyoBrand({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LinyoMark className="h-10 w-10" boxed />
      <span className="font-heading text-3xl font-semibold tracking-tight">linyo</span>
    </span>
  );
}
