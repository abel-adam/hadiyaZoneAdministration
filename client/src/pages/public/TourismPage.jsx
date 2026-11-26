// client/src/pages/public/TourismPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Sparkles,
  ArrowRight,
  Compass,
  Phone,
  Mail,
  Calendar,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  ScrollReveal,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

// Curated authentic tourism sites and premier accommodations in Hadiya Zone
const CURATED_TOURISM_ITEMS = [
  {
    id: 1,
    title: "Gibe Sheleko & Boyo Wetland Bird Sanctuary",
    type_badge: "Eco-Tourism & Sanctuary",
    location: "Boyo Lake & Gibe River Basin (18 km from Hosaena)",
    image_url:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
    description:
      "A globally recognized important wetland bird sanctuary situated in the upper Gibe basin. Boyo Wetland provides crucial breeding habitat for migratory flamingos, pelicans, and wattled cranes. Visitors enjoy peaceful dawn canoe excursions, birdwatching hides, and stunning panoramic highland views.",
    highlights: ["140+ Migratory & Endemic Birds", "Guided Canoe Excursions", "Eco-Tourism Trails"],
  },
  {
    id: 2,
    title: "Hosaena Premier Resort & Conference Center",
    type_badge: "Premier Hospitality",
    location: "Hosaena City Ring Road, Hosaena",
    image_url:
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
    description:
      "A premier modern hotel and conference facility designed for regional government summits, business travelers, and visitors. Offering deluxe suites, executive dining, high-speed fiber connectivity, meeting halls, and manicured civic gardens.",
    highlights: ["Executive Suites & Dining", "Conference Grand Hall", "24/7 Concierge & Security"],
  },
  {
    id: 3,
    title: "Yahode Cultural Festival & Heritage Grounds",
    type_badge: "Living Cultural Heritage",
    location: "Hosaena Cultural Grounds, Hosaena",
    image_url:
      "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1200&q=80",
    description:
      "Yahode is the premier annual cultural celebration of the Hadiya nation, embodying unity, ancestral gratitude, and community harmony. The festival showcases magnificent equestrian parades, elder council blessings, traditional music, and colorful Wanna & Qamisa attire.",
    highlights: ["Traditional Horsemanship", "Elders' Blessing Ceremony", "Cultural Banquets"],
  },
  {
    id: 4,
    title: "Lemo Highland View International Hotel",
    type_badge: "Highland Hotel & Suites",
    location: "Lemo Scenic Ridge, Hosaena Suburbs",
    image_url:
      "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
    description:
      "Perched atop the scenic Lemo hill overlooking Hosaena city, providing breathtaking sunrise views across the valley. Features organic farm-to-table dining, spacious balconies, quiet conference rooms, and serene highland air.",
    highlights: ["Panoramic Valley Views", "Farm-to-Table Cuisine", "Quiet Executive Retreat"],
  },
  {
    id: 5,
    title: "Misha & Soro Highland Caves & Waterfalls",
    type_badge: "Natural Wonder & History",
    location: "Misha & Soro Escarpment (24 km from Hosaena)",
    image_url:
      "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80",
    description:
      "Naturally carved into towering volcanic basalt cliffs and sheltered by ancient indigenous cedar forests, these historical caves served as defensive sanctuaries for generations. Pristine mountain waterfalls cascade 45 meters down into misty green ravines.",
    highlights: ["Basalt Cliff Formations", "45-Meter Waterfall", "Indigenous Forest Trails"],
  },
  {
    id: 6,
    title: "Hosaena City Central Guest House & Lodging",
    type_badge: "Comfort Lodging",
    location: "Main Administration Plaza, Hosaena",
    image_url:
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    description:
      "Centrally positioned in downtown Hosaena with immediate access to zonal government sector bureaus, transportation hubs, and local markets. Offers clean, modern guest rooms, dependable utilities, and warm hospitality.",
    highlights: ["Central City Location", "High-Speed WiFi", "Airport & Bus Shuttle"],
  },
];

const TourismPage = () => {
  const [dbItems, setDbItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    portalService
      .getTourism()
      .then((res) => {
        if (!mounted) return;
        if (Array.isArray(res) && res.length > 0) {
          setDbItems(res);
        }
      })
      .catch(() => {
        // Fallback to curated items
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Merge database items if available, else use curated list
  const tourismList = useMemo(() => {
    if (dbItems.length > 0) {
      return dbItems.map((item, idx) => {
        const isCulture = (item.type || item.content_type) === "CULTURE";
        const parsedHighlights =
          typeof item.visitor_highlights === "string" && item.visitor_highlights.trim()
            ? item.visitor_highlights
                .split(/\n|;|•/)
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 4)
            : [];

        return {
          id: item.id || idx,
          title: item.title || item.name,
          type_badge:
            item.category ||
            (isCulture ? "Culture & Heritage" : "Tourism Destination"),
          location: item.location || "Hadiya Zone",
          image_url: item.image_url
            ? getUploadsUrl(item.image_url)
            : CURATED_TOURISM_ITEMS[idx % CURATED_TOURISM_ITEMS.length].image_url,
          description:
            item.summary && item.content && item.content !== item.summary
              ? `${item.summary}\n\n${item.content}`
              : item.content ||
                item.summary ||
                item.description ||
                item.historical_information ||
                item.visitor_highlights ||
                "",
          historical_information: item.historical_information || "",
          visiting_information: item.visiting_information || "",
          highlights: parsedHighlights,
        };
      });
    }
    return CURATED_TOURISM_ITEMS;
  }, [dbItems]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Simple, clean page hero without cluttered subheadings */}
        <PageHero
          title="Tourism and Hotels"
          subtitle="Experience a collection of historic sites, cultural heritage, and premier accommodations in Hadiya Zone."
          backgroundImage="https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=2000&q=85"
        />

        {/* Modern Borderless Two-Column Editorial Layout — Image One Side, Text Other Side */}
        <main className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          <div className="divide-y divide-stone-200">
            {tourismList.map((item, index) => {
              const isEven = index % 2 === 0;

              return (
                <ScrollReveal
                  key={item.id || index}
                  className="py-12 lg:py-16 first:pt-2 last:pb-2"
                >
                  <article className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
                    {/* Text Side */}
                    <div
                      className={`lg:col-span-6 ${
                        isEven ? "lg:order-1" : "lg:order-2"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3 mb-2.5">
                        <span className="text-xs font-bold uppercase tracking-widest text-[#971A28]">
                          {item.type_badge}
                        </span>
                        <span className="text-stone-300">•</span>
                        <div className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                          <MapPin size={13} className="text-[#B4232D]" />
                          <span>{item.location}</span>
                        </div>
                      </div>

                      <h2 className="text-2xl font-extrabold tracking-tight text-[#141517] sm:text-3xl lg:text-4xl leading-tight">
                        {item.title}
                      </h2>

                      <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-600">
                        {item.description}
                      </p>

                      {item.historical_information &&
                        item.historical_information !== item.description && (
                          <p className="mt-3 text-sm leading-relaxed text-stone-600">
                            {item.historical_information}
                          </p>
                        )}

                      {item.visiting_information && (
                        <p className="mt-3 text-xs sm:text-sm font-medium text-stone-600">
                          <span className="font-bold text-[#141517]">Visiting Information: </span>
                          {item.visiting_information}
                        </p>
                      )}

                      {/* Simple Highlights Summary */}
                      {item.highlights && item.highlights.length > 0 && (
                        <p className="mt-4 pt-3 border-t border-stone-200 text-xs sm:text-sm text-stone-600 font-medium">
                          {item.highlights.join(" • ")}
                        </p>
                      )}
                    </div>

                    {/* Image Side */}
                    <div
                      className={`lg:col-span-6 ${
                        isEven ? "lg:order-2" : "lg:order-1"
                      }`}
                    >
                      <div className="group relative h-72 sm:h-88 lg:h-[420px] overflow-hidden rounded-2xl bg-stone-100 shadow-md">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </main>
      </div>
    </PageTransition>
  );
};

export default TourismPage;
