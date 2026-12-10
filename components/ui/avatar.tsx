import { cn } from "@/lib/utils";
import type { HTMLAttributes, ImgHTMLAttributes } from "react";

export function Avatar({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("relative flex h-8 w-8 shrink-0 overflow-hidden rounded-full", className)} {...props}>
      {children}
    </div>
  );
}

export function AvatarImage({ className, alt, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={cn("aspect-square h-full w-full object-cover", className)} alt={alt || "Avatar"} {...props} />
  );
}

export function AvatarFallback({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex h-full w-full items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700", className)} {...props}>
      {children}
    </div>
  );
}
