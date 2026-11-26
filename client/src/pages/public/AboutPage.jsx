// client/src/pages/public/AboutPage.jsx
import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  ScrollReveal,
} from "../../components/common/MotionPrimitives";

const AboutPage = () => {
  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Header Banner */}
        <PageHero
          title="About Hadiya Zone"
          subtitle="A historic highland administration in Central Ethiopia Regional State, characterized by enduring cultural traditions, fertile agro-ecologies, and responsive public governance."
          backgroundImage="https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=2000&q=85"
        />

        <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16 divide-y divide-stone-200">
          {/* 1. Regional Overview */}
          <ScrollReveal className="pb-12 lg:pb-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-7">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                  Overview
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                  Heart of the Central Ethiopian Highlands
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-700">
                  Hadiya Zone is a key administrative zone within Central Ethiopia Regional State, centered around the historic capital city of Hosaena. Located 232 km southwest of Addis Ababa along the prime trade artery, Hadiya is home to an energetic, hardworking population renowned for agrarian excellence, intellectual enterprise, and civic pride.
                </p>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-700">
                  The zone encompasses 13 woredas and municipal city administrations, functioning as an economic crossroads that connects the central rift valley plains with the western agricultural highlands.
                </p>

                <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 border-t border-stone-200 pt-6">
                  <div>
                    <div className="text-2xl font-extrabold text-[#971A28]">13</div>
                    <div className="text-xs font-medium text-stone-500 mt-0.5">Woredas &amp; Cities</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-[#971A28]">Hosaena</div>
                    <div className="text-xs font-medium text-stone-500 mt-0.5">Zonal Capital</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-[#971A28]">2,177m</div>
                    <div className="text-xs font-medium text-stone-500 mt-0.5">Average Elevation</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-[#971A28]">232 km</div>
                    <div className="text-xs font-medium text-stone-500 mt-0.5">To Addis Ababa</div>
                  </div>
                </div>
              </div>

              <div className="relative h-72 sm:h-96 overflow-hidden rounded-2xl bg-stone-100 lg:col-span-5">
                <img
                  src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80"
                  alt="Hosaena City and Hadiya Highlands"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </ScrollReveal>

          {/* 2. Vision & Mission */}
          <ScrollReveal className="py-12 lg:py-16">
            <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:gap-16">
              <div className="border-t-2 border-[#E5A124] pt-5">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#B45309] mb-1.5">
                  Our Vision
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#141517] mb-3">
                  A Prosperous, Inclusive &amp; Resilient Hadiya Zone
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-stone-700">
                  To build a well-governed, economically vibrant, and resilient Hadiya Zone where modernized urban and rural infrastructure, sustainable agriculture, and accountable public institutions empower every citizen across all woredas and municipalities to thrive with dignity.
                </p>
              </div>

              <div className="border-t-2 border-[#971A28] pt-5">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-1.5">
                  Our Mission
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#141517] mb-3">
                  Transparent &amp; Citizen-Centered Public Governance
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-stone-700">
                  To deliver accessible, timely, and equitable public services across all 13 woredas and municipal administrations; accelerate infrastructure modernization and agricultural transformation; safeguard cultural heritage and civic harmony; and uphold public trust through integrity and responsiveness.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* 3. History & Living Heritage */}
          <ScrollReveal className="py-12 lg:py-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="relative h-72 sm:h-96 overflow-hidden rounded-2xl bg-stone-100 lg:col-span-5 lg:order-1 order-2">
                <img
                  src="https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1200&q=80"
                  alt="Yahode Cultural Celebration and Heritage"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 lg:order-2 order-1">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                  History &amp; Culture
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                  Centuries of Heritage &amp; The Seera System
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-700">
                  The Hadiya people possess a storied heritage dating back centuries to the medieval kingdom of Hadiya, historically chronicled across the Horn of Africa for its organized agrarian settlements and trans-regional trade.
                </p>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-700">
                  At the bedrock of society lies <strong className="text-[#141517]">Seera</strong>—the customary constitutional order and moral code arbitrated by the <strong className="text-[#141517]">Yaa&apos;a (Assembly of Elders)</strong>. Seera regulates environmental protection, communal harmony, mutual support, and justice without rancor. This enduring tradition culminates annually in the grand <strong className="text-[#141517]">Yahode Cultural Festival</strong>, featuring vibrant attire, equestrian displays, and communal thanksgiving.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* 4. Geography & Environment */}
          <ScrollReveal className="py-12 lg:py-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-7">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                  Geography &amp; Landscape
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                  Highland Terrains, Lake Boyo &amp; Fertile Valleys
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-700">
                  Rising between 1,500 and 2,900 meters above sea level, Hadiya enjoys a temperate Woina Dega to cool Dega climate with reliable bimodal rainfall. The volcanic highland soils foster prolific yields of wheat, barley, pulses, potatoes, honey, and the versatile enset tree.
                </p>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-700">
                  To the east lies <strong className="text-[#141517]">Lake Boyo Wetland Sanctuary</strong> in the upper Gibe basin, a vital breeding and resting habitat for hundreds of resident and migratory bird species, including flamingos, wattled cranes, and pelicans. In the south and west, basalt rock cliffs give rise to spectacular natural waterfalls in Misha and Soro woredas.
                </p>

                <div className="mt-5">
                  <Link
                    to="/tourism"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline"
                  >
                    <span>Explore Natural Attractions &amp; Tourism</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="relative h-72 sm:h-96 overflow-hidden rounded-2xl bg-stone-100 lg:col-span-5">
                <img
                  src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80"
                  alt="Lake Boyo and Highland Landscapes"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </ScrollReveal>

          {/* 5. Administration & Governance Structure */}
          <ScrollReveal className="pt-12 lg:pt-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="relative h-72 sm:h-96 overflow-hidden rounded-2xl bg-stone-100 lg:col-span-5 lg:order-1 order-2">
                <img
                  src="https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=1200&q=80"
                  alt="Zonal Government Administration Plaza"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 lg:order-2 order-1">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                  Governance &amp; Administration
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                  Transparent &amp; Citizen-Centered Public Service
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-700">
                  Under the governance framework of the Central Ethiopia Regional State, Hadiya Zone operates through the Zonal Council and the Office of the Chief Administrator. The administration leads executive sectoral bureaus covering agriculture, education, public health, trade and industry, communication, and infrastructural modernization.
                </p>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-700">
                  Citizens and businesses across all woredas and municipal centers can access verified directives, licensing checklists, public tender notifications, and sector contact information directly through this portal.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-5">
                  <Link
                    to="/offices"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline"
                  >
                    <span>Government Offices Directory</span>
                    <ArrowRight size={13} />
                  </Link>
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141517] hover:text-[#971A28] transition"
                  >
                    <span>Public Services Guide</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </PageTransition>
  );
};

export default AboutPage;
