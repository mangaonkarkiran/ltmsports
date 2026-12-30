import { ArrowUpRight, Bot, Flame, Sparkles, Tag, Trophy } from "lucide-react";
import Link from "next/link";
import { OpenGearGuideButton } from "@/app/components/OpenGearGuideButton";

export function DiscoveryWidget() {
  const discoveryPaths = [
    {
      title: "Best Sellers",
      subtitle: "Most popular gear",
      icon: Flame,
      href: "/products?sort=rating",
      badge: "Popular",
    },
    {
      title: "New Arrivals",
      subtitle: "Latest additions",
      icon: Sparkles,
      href: "/products?sort=name",
      badge: "Fresh",
    },
    {
      title: "Deals",
      subtitle: "Best value prices",
      icon: Tag,
      href: "/products?sort=price-asc",
      badge: "Offers",
    },
    {
      title: "Top Rated",
      subtitle: "4.5+ star reviews",
      icon: Trophy,
      href: "/products?sort=rating",
      badge: "Top picks",
    },
  ];

  return (
    <section aria-labelledby="discovery-widget-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
            Find your starting point
          </p>
          <h2 id="discovery-widget-title" className="mt-1 font-[var(--font-barlow)] text-3xl font-bold uppercase sm:text-4xl">
            Shop what fits your session
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          Browse popular picks or ask Gear Guide to narrow down options by sport, goal, and budget.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
        {discoveryPaths.map((path) => (
          <Link
            key={path.title}
            href={path.href}
            className="group flex min-h-40 flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <path.icon size={19} aria-hidden="true" />
              </span>
              <span className="rounded-full border border-border px-2 py-1 font-[var(--font-mono)] text-[9px] font-bold uppercase text-muted-foreground group-hover:border-primary/40 group-hover:text-primary">
                {path.badge}
              </span>
            </div>
            <div className="mt-5 flex items-end justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm leading-snug group-hover:text-primary">{path.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{path.subtitle}</p>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
            </div>
          </Link>
        ))}

        <div className="flex min-h-40 flex-col justify-between rounded-xl border border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Bot size={19} aria-hidden="true" />
            </span>
            <span className="rounded-full bg-primary/15 px-2 py-1 font-[var(--font-mono)] text-[9px] font-bold uppercase text-primary">
              Guided
            </span>
          </div>
          <div className="mt-5">
            <h3 className="font-bold text-sm leading-snug text-foreground">Need a recommendation?</h3>
            <p className="mt-1 text-xs text-muted-foreground">Tell Gear Guide what you need.</p>
            <OpenGearGuideButton
              label="Start here"
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
