// client/src/pages/public/NewsDetailPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Calendar,
  ArrowLeft,
  ArrowRight,
  Share2,
  Check,
  Building,
  MapPin,
} from "lucide-react";
import {
  PageTransition,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

const FALLBACK_NEWS = [
  {
    id: 1,
    title: "Hosaena Urban Corridor Modernization Enters Phase Two with Expanded Pedestrian Walkways",
    category: "Urban Development",
    author: "Zone Communication Affairs Office",
    published_at: "2026-11-20T08:30:00Z",
    location: "Hosaena Central Boulevard",
    image_url:
      "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1600&q=80",
    summary:
      "The Central Ethiopia Regional State and Hadiya Zone Administration have officially launched Phase Two of the Hosaena Urban Corridor renewal project, focusing on pedestrian mobility, high-output solar LED illumination, and modernized storm drainage systems.",
    content: `The Central Ethiopia Regional State and Hadiya Zone Administration have officially commenced Phase Two of the Hosaena Urban Corridor Modernization program (ኮሪደር ልማት). Building upon the successful civil works completed during Phase One, this new expansion targets an additional 3.2 kilometers of arterial roadways connecting the central commercial district with municipal gateway nodes.

Key components of Phase Two include the installation of wide cobblestone and terrazzo pedestrian walkways, dedicated protected cycling tracks, and energy-efficient solar LED streetlights spaced every 30 meters along both carriageways. In addition, subterranean stormwater drainage canals are being deepened and reinforced with precast concrete culverts to prevent seasonal flooding during heavy highland rains.

"Modernizing urban corridors is not merely about aesthetic streetscapes; it is an economic and safety imperative for our growing city," stated the Zonal Urban Infrastructure Bureau Head. "By separating vehicular traffic from pedestrian corridors, introducing public green spaces, and providing reliable illumination, we are creating an environment where commerce and civic life thrive 24 hours a day."

Municipal civil engineers confirmed that local youth enterprises have been contracted for stone masonry, paving, and green median landscaping, creating more than 450 direct jobs during this construction phase. Residents and shop owners along the corridor have expressed strong support for the initiative, noting immediate improvements in pedestrian safety and commercial foot traffic.`,
  },
  {
    id: 2,
    title: "Wachamo University Youth Innovation Hub Launches Agro-Tech Incubation Cohort",
    category: "Innovation & Youth",
    author: "Zonal Innovation & Education Department",
    published_at: "2026-11-18T10:15:00Z",
    location: "Wachamo University Main Campus, Hosaena",
    image_url:
      "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1600&q=80",
    summary:
      "Forty youth-led technology enterprises across Hadiya Zone have begun their residency at the Wachamo University Incubation Hub, focusing on digital agricultural supply chains, cold-storage logistics, and mechanized grain processing.",
    content: `In a landmark collaborative initiative between Wachamo University, the Hadiya Zone Administration, and regional enterprise development partners, forty high-potential tech start-ups have been selected for the 2026 Agro-Tech Incubation Cohort.

The cohort aims to solve pressing agricultural bottleneck challenges faced by highland farmers across the zone's 13 woredas. Selected projects include SMS-based early warning systems for crop diseases, digital marketplace platforms connecting grain growers directly to regional consumer cooperatives, and low-cost solar-powered grain drying solutions.

During the six-month residency, incubator participants receive dedicated co-working space, high-speed fiber internet, business advisory mentorship, and seed grant opportunities backed by regional micro-finance institutions.

"Our youth possess the technical skills and local contextual knowledge to solve real community problems," remarked the university's Vice President of Research and Community Engagement. "By matching university engineering talent with the zonal agricultural administration, we ensure innovation directly serves local farmers and boosts household productivity."`,
  },
  {
    id: 3,
    title: "Highland Wheat & Honey Cluster Farmers Achieve Record Harvest Across 13 Woredas",
    category: "Agriculture & Economy",
    author: "Agriculture & Natural Resources Department",
    published_at: "2026-11-15T09:00:00Z",
    location: "Highland Cluster Woredas, Hadiya Zone",
    image_url:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1600&q=80",
    summary:
      "Preliminary agricultural assessments indicate a 24% increase in wheat yields following mechanized cluster planting, certified rust-resistant seed distribution, and modern queen-rearing apiculture across highland districts.",
    content: `The Hadiya Zone Agriculture and Natural Resources Department has announced record-breaking seasonal yield projections across both grain and honey production clusters for the current harvest cycle.

Through the coordinated cluster farming approach, smallholder farmers consolidated contiguous farmland blocks totaling more than 45,000 hectares. This enabled the zonal administration to dispatch heavy mechanized machinery, including modern combine harvesters and tractor tilling equipment, drastically cutting harvesting time and post-harvest losses.

Concurrently, modern frame beehive distribution in forest edge woredas such as Soro and Lemo produced over 120 metric tons of export-grade white highland honey. Zonal agricultural extension agents attribute the success to timely fertilizer delivery, rigorous rust monitoring, and comprehensive farmer training in cooperative management.

"Cluster farming has proven to be the most effective mechanism to transform smallholder agriculture into an economically viable, surplus-generating enterprise," noted the Zonal Agricultural Department representative. "Our farmers are not only feeding their households, but actively feeding regional urban centers."`,
  },
  {
    id: 4,
    title: "Preparations Finalized for Annual Yahode Cultural Festival & Heritage Expo",
    category: "Culture & Tourism",
    author: "Culture & Tourism Department",
    published_at: "2026-11-12T14:00:00Z",
    location: "Hosaena Cultural Grounds",
    image_url:
      "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1600&q=80",
    summary:
      "The organizing committee of the Yahode Cultural Festival has finalized logistical, cultural, and security arrangements for the anticipated regional celebration, welcoming diaspora delegates and cultural troupes from across the nation.",
    content: `The grand cultural grounds in Hosaena are fully prepared to host the revered annual Yahode Cultural Festival. Yahode stands as the defining cultural celebration of the Hadiya nation, signifying unity, ancestral gratitude, peace, and cultural preservation.

This year's festival schedule includes the traditional horsemanship and equestrian procession, ceremonial blessings delivered by the revered council of Seera elders, musical performances utilizing traditional instruments, and exhibitions of traditional Wanna and Qamisa woven dress.

A dedicated tourism and hospitality pavilion will provide visitors with guided tours to nearby attractions, including the Lake Boyo bird sanctuary and the Misha basalt waterfalls. Hotel operators throughout Hosaena report full bookings as thousands of visitors prepare to take part in this national cultural treasure.`,
  },
];

const NewsDetailPage = () => {
  const { id } = useParams();
  const [allNews, setAllNews] = useState([]);
  const [slugContent, setSlugContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.allSettled([
      id ? portalService.getPublicContentBySlug(id) : Promise.resolve(null),
      portalService.getNews(),
    ])
      .then(([slugRes, newsRes]) => {
        if (!mounted) return;
        if (slugRes.status === "fulfilled" && slugRes.value?.id) {
          setSlugContent(slugRes.value);
        } else {
          setSlugContent(null);
        }
        if (newsRes.status === "fulfilled" && Array.isArray(newsRes.value) && newsRes.value.length > 0) {
          setAllNews(newsRes.value);
        } else {
          setAllNews(FALLBACK_NEWS);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  // Find active article by slug endpoint first, then allNews, else fallback
  const activeArticle = useMemo(() => {
    if (slugContent) return slugContent;
    if (!id && allNews.length > 0) return allNews[0];
    const match = allNews.find(
      (item) =>
        String(item.id) === String(id) ||
        (item.slug && item.slug.toLowerCase() === String(id).toLowerCase())
    );
    return match || allNews[0] || FALLBACK_NEWS[0];
  }, [slugContent, allNews, id]);

  const galleryPhotos = useMemo(() => {
    if (!activeArticle?.gallery_images) return [];
    if (Array.isArray(activeArticle.gallery_images)) {
      return activeArticle.gallery_images.filter(Boolean);
    }
    if (typeof activeArticle.gallery_images === "string") {
      return activeArticle.gallery_images
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }, [activeArticle]);

  // Related news (excluding current article)
  const relatedNews = useMemo(() => {
    if (!activeArticle) return [];
    return allNews.filter(
      (item) => String(item.id) !== String(activeArticle.id)
    );
  }, [allNews, activeArticle]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Top Breadcrumb & Return Bar */}
        <div className="border-b border-gray-200 bg-white sticky top-[72px] sm:top-[80px] z-30 shadow-xs">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              to="/news"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#971A28] hover:text-[#5C0D16] transition"
            >
              <ArrowLeft size={16} />
              <span>Back to All News & Notices</span>
            </Link>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-600">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 size={13} />
                  <span>Share Story</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main Borderless Split Layout: Left/Center (Image One Side + Texts One Side), Right (Related News) */}
        <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* MAIN ARTICLE AREA — Modern Side-by-Side Photo & Texts */}
            <article className="lg:col-span-8 xl:col-span-9">
              <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12 lg:gap-10">
                {/* Image Side */}
                <div className="md:col-span-5 md:sticky md:top-36 space-y-5">
                  <div className="overflow-hidden rounded-2xl bg-stone-100 shadow-md">
                    <img
                      src={
                        activeArticle?.image_url
                          ? getUploadsUrl(activeArticle.image_url)
                          : "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1600&q=80"
                      }
                      alt={activeArticle?.title}
                      className="h-72 sm:h-96 md:h-[420px] w-full object-cover"
                    />
                  </div>

                  {/* Additional Attached Gallery Images */}
                  {galleryPhotos.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      {galleryPhotos.map((photoPath, idx) => (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-stone-200 bg-stone-100 h-32"
                        >
                          <img
                            src={getUploadsUrl(photoPath)}
                            alt={`${activeArticle?.title || "Article"} photo ${idx + 1}`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Article Texts Side */}
                <div className="md:col-span-7">
                  {/* Clean Meta Row */}
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#971A28]">
                      {activeArticle?.category || "Official News"}
                    </span>
                    <span className="text-stone-300">•</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                      <Calendar size={13} className="text-[#B4232D]" />
                      {activeArticle?.published_at
                        ? new Date(activeArticle.published_at).toLocaleDateString(
                            "en-US",
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            }
                          )
                        : "Official Dispatch"}
                    </span>

                    {activeArticle?.author && (
                      <>
                        <span className="text-stone-300">•</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600">
                          <Building size={12} className="text-stone-400" />
                          {activeArticle.author}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Main Headline */}
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141517] leading-tight">
                    {activeArticle?.title}
                  </h1>

                  {(activeArticle?.location || activeArticle?.venue) && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                      <MapPin size={14} className="text-[#B4232D]" />
                      <span>{activeArticle.location || activeArticle.venue}</span>
                    </p>
                  )}

                  {/* Lead Summary Callout */}
                  {activeArticle?.summary && (
                    <div className="mt-6 border-l-4 border-[#971A28] pl-4 sm:pl-5 py-1">
                      <p className="text-base sm:text-lg font-semibold leading-relaxed text-[#141517]">
                        {activeArticle.summary}
                      </p>
                    </div>
                  )}

                  {/* Article Full Body Text */}
                  <div className="mt-6 space-y-5 text-base sm:text-[17px] leading-relaxed text-stone-700">
                    {(activeArticle?.content || activeArticle?.summary || "")
                      .split("\n\n")
                      .map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                  </div>
                </div>
              </div>
            </article>

            {/* RIGHT SIDE: RELATED NEWS */}
            <aside className="lg:col-span-4 xl:col-span-3 lg:border-l lg:border-stone-200 lg:pl-8 lg:sticky lg:top-36">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#141517]">
                  Related News
                </h2>
                <Link
                  to="/news"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#971A28] hover:underline"
                >
                  <span>All News</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              <div className="divide-y divide-stone-200/80">
                {relatedNews.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    to={`/news/${item.slug || item.id}`}
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    className="group flex items-start gap-3.5 py-3.5 first:pt-0 transition hover:opacity-85"
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                      <img
                        src={
                          item.image_url
                            ? getUploadsUrl(item.image_url)
                            : "https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=400&q=80"
                        }
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#971A28] mb-1">
                        {item.category || "News"}
                      </span>
                      <h3 className="line-clamp-2 text-xs sm:text-sm font-bold text-[#141517] leading-snug group-hover:text-[#971A28] transition-colors">
                        {item.title}
                      </h3>
                      <span className="mt-1 block text-[11px] text-stone-500">
                        {item.published_at
                          ? new Date(item.published_at).toLocaleDateString(
                              "en-US",
                              { month: "short", day: "numeric" }
                            )
                          : ""}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default NewsDetailPage;
