import { HomeLayout } from "fumadocs-ui/layouts/home";
import { baseOptions } from "@/app/layout.config";
import { BottomCtaSection } from "@/components/bottom-cta-section";
import { CapabilitiesSection } from "@/components/capabilities-section";
import { HeroSection } from "@/components/hero-section";
import { ModularArchitecture } from "@/components/modular-architecture";
import { StatsSection } from "@/components/stats-section";

export default function HomePage() {
  return (
    <HomeLayout {...baseOptions}>
      <main className="flex flex-1 flex-col overflow-x-hidden">
        <HeroSection />
        <StatsSection />

        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <CapabilitiesSection />
          <ModularArchitecture />
          <BottomCtaSection />
        </section>
      </main>
    </HomeLayout>
  );
}
