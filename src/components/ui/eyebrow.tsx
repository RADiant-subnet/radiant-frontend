import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const eyebrowVariants = cva("font-sans font-semibold uppercase tracking-caps", {
  variants: {
    size: {
      body: "text-caption",
      caption: "text-label",
    },
    tone: {
      muted: "text-muted",
      secondary: "text-secondary",
      accent: "text-accent",
      foreground: "text-foreground",
      rust: "text-rust",
    },
  },
  defaultVariants: {
    size: "body",
    tone: "muted",
  },
});

export type EyebrowProps = ComponentProps<"p"> &
  VariantProps<typeof eyebrowVariants>;

export function Eyebrow({ className, size, tone, ...props }: EyebrowProps) {
  return (
    <p className={cn(eyebrowVariants({ size, tone }), className)} {...props} />
  );
}
