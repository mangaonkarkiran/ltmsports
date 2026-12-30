import { ArrowRight, Check, Dumbbell } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { OpenGearGuideButton } from "@/app/components/OpenGearGuideButton";
import { SaleBanner } from "@/app/components/SaleBanner";
import { StoreHeader } from "@/app/components/StoreHeader";
import { StoreRecommendationGroup } from "@/app/components/StoreRecommendationGroup";
import { TrustStrip } from "@/app/components/TrustStrip";
import { DiscoveryWidget } from "@/app/components/DiscoveryWidget";
import { getCategories, getRecommendationGroups } from "@/lib/store/catalog";
import { getActiveCoupons } from "@/lib/store/coupons";
import { getCurrentAnonymousSession } from "@/lib/store/session";
import { getWishlistProductIds } from "@/lib/store/wishlist";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, groups, coupons, session] = await Promise.all([
    getCategories(),
    getRecommendationGroups("home"),
    getActiveCoupons(),
    getCurrentAnonymousSession(),
  ]);
  const wishlistedIds = session ? await getWishlistProductIds(session.id) : new Set<string>();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader />
      <main>
        <section className="relative isolate overflow-hidden border-b border-border bg-background">
          <Image
            src="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1800&h=1000&fit=crop&auto=format"
            alt="Athlete training with strength equipment"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[center_42%]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,12,22,0.96)_0%,rgba(7,12,22,0.88)_48%,rgba(7,12,22,0.68)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(7,12,22,0.55)_0%,transparent_38%)]" />
          <div className="relative mx-auto flex min-h-[590px] max-w-7xl items-center px-4 py-14 sm:px-6 lg:min-h-[650px] lg:py-20">
            <div className="max-w-3xl">
              <p className="mb-5 flex items-center gap-2 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                <Dumbbell size={15} /> Built for the next session
              </p>
              <h1 className="font-[var(--font-barlow)] text-5xl font-extrabold uppercase leading-[0.9] sm:text-7xl lg:text-8xl">
                Gear up.<br /><span className="text-primary">Go<br />further.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Find performance gear for training, competition, and recovery—with product details and availability you can check.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/products" className="flex w-fit items-center gap-2 rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-[#22f08a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                  Shop all gear <ArrowRight size={17} />
                </Link>
                <OpenGearGuideButton
                  label="Ask Gear Guide"
                  className="flex w-fit items-center gap-2 rounded-md border border-white/25 bg-black/30 px-5 py-3 font-semibold text-white backdrop-blur transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                />
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-200">
                {["Browse the live catalog", "Compare your shortlist", "Check current stock"].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <Check size={14} className="text-primary" aria-hidden="true" /> {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <SaleBanner coupons={coupons} />

        <TrustStrip />

        <section aria-labelledby="categories-title" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="font-[var(--font-mono)] text-[10px] uppercase text-primary">Find your discipline</p>
              <h2 id="categories-title" className="font-[var(--font-barlow)] text-3xl font-bold uppercase">Shop by category</h2>
            </div>
            <Link href="/products" className="text-sm font-medium text-primary">View all</Link>
          </div>
          <div className="flex snap-x gap-2 overflow-x-auto pb-2">
            {categories.map((category) => (
              <Link key={category.id} href={`/categories/${category.slug}`} className="shrink-0 snap-start rounded-md border border-border bg-card px-4 py-3 text-sm font-medium hover:border-primary hover:text-primary">
                {category.name}
              </Link>
            ))}
          </div>
        </section>

        <DiscoveryWidget />

        <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 pb-20 sm:px-6">
          {groups.map((group) => <StoreRecommendationGroup key={group.id} group={group} wishlistedIds={wishlistedIds} />)}
        </div>
      </main>
    </div>
  );
}