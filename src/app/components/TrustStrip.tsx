import { Boxes, CheckCircle2, MessageSquare, Scale, UserRound } from "lucide-react";
import { OpenGearGuideButton } from "@/app/components/OpenGearGuideButton";

export function TrustStrip() {
  const trustPoints = [
    {
      icon: Boxes,
      title: "Catalog-aware picks",
      description: "Browse products available in the LTM Sports catalog",
    },
    {
      icon: Scale,
      title: "Compare options",
      description: "Review price, rating, category, and availability",
    },
    {
      icon: CheckCircle2,
      title: "Stock checked",
      description: "Cart and checkout validate current availability",
    },
    {
      icon: UserRound,
      title: "Your account",
      description: "View your orders from your signed-in account",
    },
    {
      icon: MessageSquare,
      title: "Gear Guide AI",
      description: "Ask about sport, goals, and budget",
      isAi: true,
    },
  ];

  return (
    <section aria-labelledby="trust-title" className="border-y border-border bg-card/50 py-10 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-7 text-center">
          <p className="font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-widest text-primary">
            Shopping tools
          </p>
          <h2 id="trust-title" className="font-[var(--font-barlow)] text-2xl font-bold uppercase sm:text-3xl">
            Make a more confident choice
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
          {trustPoints.map((point) => {
            const Icon = point.icon;
            return (
              <div
                key={point.title}
                className="flex flex-col items-center rounded-xl border border-border/80 bg-background/80 p-4 text-center sm:p-5"
              >
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon size={21} />
                </span>
                <h3 className="font-semibold text-sm leading-snug">{point.title}</h3>
                <p className="mt-1.5 text-xs text-muted-foreground leading-snug">{point.description}</p>
                {point.isAi ? (
                  <OpenGearGuideButton
                    label="Ask AI Assistant"
                    className="mt-2 text-[11px] font-bold text-primary hover:underline focus-visible:outline-none"
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
