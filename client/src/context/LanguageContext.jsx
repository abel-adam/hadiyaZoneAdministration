import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "hadiya_portal_lang";

export const SUPPORTED_LANGUAGES = [
  { code: "EN", apiCode: "en", htmlLang: "en", label: "English" },
  { code: "አማ", apiCode: "am", htmlLang: "am", label: "አማርኛ (Amharic)" },
  { code: "HD", apiCode: "hdy", htmlLang: "hdy", label: "Hadiyyisa" },
];

const TRANSLATIONS = {
  EN: {
    brandZone: "HADIYA ZONE",
    brandSub: "ADMINISTRATION",
    navHome: "Home",
    navAbout: "About Us",
    navInitiatives: "Initiatives",
    navNews: "News",
    navOfficialNews: "Official News",
    navOfficialNewsDesc: "Verified press releases & zone reports",
    navEvents: "Events",
    navEventsDesc: "Public forums, summits & exhibitions",
    navAnnouncements: "Announcements",
    navAnnouncementsDesc: "Notices, procurement bids & directives",
    navProcurement: "Procurement & Bids",
    navVacancies: "Vacancies",
    navVacanciesDesc: "Civil service careers & apply online",
    navOffices: "Offices",
    navSectorOffices: "Sector Offices",
    navSectorOfficesDesc: "Zone sector departments, locations & contacts",
    navServices: "Services",
    navWoredas: "Woredas",
    navWoredasDesc: "Woredas & city administrations directory",
    navTrack: "Track Status",
    navTrackDesc: "Track service requests, visits & feedback",
    navExplore: "Explore",
    navTourism: "Tourism",
    navTourismDesc: "Heritage sites, wetlands & hotels",
    navDocuments: "Documents",
    navDocumentsDesc: "Directives, forms & public reports",
    navGallery: "Gallery",
    navGalleryDesc: "Civic photography & visual archive",
    navContact: "Contact",
    navLogin: "LOG IN",
    navAdminLogin: "Administrator Log In",
    navSearchLabel: "Search website",
    navLanguage: "Language",
    heroWelcomePrefix: "Welcome to",
    heroBrandHighlight: "Hadiya Zone",
    heroPhrases: [
      "Transparent Governance & Public Services.",
      "Verified News, Notices & Development Initiatives.",
      "Serving All 13 Woredas & Municipal Administrations.",
      "Online Citizen E-Services & Appointment Scheduling.",
    ],
    heroDefaultDesc:
      "Official administrative website for verified public services, infrastructure development, executive news, and citizen engagement across all 13 woredas and municipal administrations.",
    heroAboutBtn: "About Hadiya Zone",
    heroApplyBtn: "Online Services",
    heroTrackBtn: "Track Ticket",
    chiefMsgTitle1: "Chief Administrator's",
    chiefMsgTitle2: "Message",
    chiefDefaultMsg:
      "Welcome to the official Hadiya Zone Administration Website. Our administration is committed to modernizing urban and rural infrastructure, expanding agricultural productivity, and ensuring every citizen can access clear, verified government information and digital services online.",
    chiefSecondaryParagraph:
      "Together with our community elders, civil servants, youth, and development partners, we are dedicated to fostering inclusive socio-economic growth, preserving our rich cultural heritage, and delivering responsive public governance across every woreda and municipality in Hadiya Zone.",
    chiefRoleSubtitle: "Chief Administrator, Hadiya Zone Administration • Hosaena",
    latestNewsTitle1: "Latest",
    latestNewsTitle2: "News",
    allNewsArchives: "All News Archives",
    eventsTitle1: "Official Events &",
    eventsTitle2: "Cultural Forums",
    eventsSub: "Civic conferences, agricultural investment symposiums, and heritage exhibitions across Hadiya Zone.",
    allEventsCalendar: "All Events Calendar",
    initiativesTitle1: "Flagship",
    initiativesTitle2: "Development Initiatives",
    viewAllInitiatives: "View All Initiatives",
    officesTitle1: "Sector Departments &",
    officesTitle2: "Administrative Offices",
    officesSub: "Connect directly with departmental heads, woreda branch contacts, and public service bureaus.",
    allGovOffices: "All Government Offices",
    viewDeptProfile: "View Department Profile",
    servicesTitle1: "Public Services",
    servicesTitle2: "Guide",
    allServices: "All Services",
    viewChecklist: "View Checklist",
    bookAppointmentBtn: "Book Appointment",
    tourismTitle1: "Experience the",
    tourismTitle2: "Wonders of Hadiya",
    tourismSub: "From the vast wetlands of Lake Boyo to highland basalt waterfalls and the living hospitality of Yahode.",
    exploreAllDestinations: "Explore All Destinations",
    exploreDestination: "Explore Destination",
    galleryTitle1: "Visual Archive &",
    galleryTitle2: "Gallery",
    gallerySub: "Photographic chronicles of Hadiya Zone governance, cultural gatherings, and landscapes.",
    fullGalleryArchives: "Full Gallery Archives",
    docsTitle1: "Official",
    docsTitle2: "Documents",
    allDocuments: "All Documents",
    locationTitle1: "Hadiya",
    locationTitle2: "Location",
    locationBadge: "ADMINISTRATIVE SEAT & COORDINATES",
    locationHeading: "Hosaena Administrative Headquarters",
    locationDesc: "Located in Hosaena City within Central Ethiopia Regional State (232 km south-west of Addis Ababa via Alemgena–Butajira highway).",
    contactFormBtn: "Contact Form",
    officeLocationsBtn: "Office Locations",
    footerContacts: "Our Contacts",
    footerOffices: "Offices",
    footerChannels: "Official Channels",
    footerPrivacy: "Privacy & Accessibility",
    allCategories: "All",
    allSectors: "All Sectors",
    searchServicesPlaceholder: "Search services, offices, or required documents...",
    searchDocumentsPlaceholder: "Search official reports, forms, or reference codes...",
    searchOfficesPlaceholder: "Search office name, head, or mandate...",
    searchWoredasPlaceholder: "Search woreda, city, capital town, or administrator...",
    searchGlobalPlaceholder: "Search services, offices, news, woredas, or documents...",
    readFullStory: "Read Full Story",
    readDetails: "View Details",
    openProfile: "Open Profile",
    checklistBtn: "Checklist",
    applyOnlineBtn: "Apply / Book Slot",
    downloadBtn: "Download",
    contactPageTitle: "Contact & Citizen Feedback",
    contactPageSub:
      "Reach Hadiya Zone Administration headquarters in Hosaena or submit an inquiry, suggestion, or service complaint.",
    submitFeedbackBtn: "Submit Feedback",
    submittingBtn: "Submitting...",
    privacyTitle: "Privacy & Accessibility Statement",
    privacySubtitle:
      "How Hadiya Zone Administration protects citizen submissions, ensures open access to public records, and supports accessible digital services.",
    woredasHeroTitle: "Woredas & City Administrations",
    woredasHeroSub:
      "Explore all 13 woredas and municipal administrations of Hadiya Zone, local contact points, and district-level projects.",
    trackHeroTitle: "Citizen Ticket & Service Tracker",
    trackHeroSub:
      "Enter your tracking reference code (HZ-SRV-..., HZ-JOB-..., HZ-FDB-..., or HZ-APT-...) to view live processing status and official replies.",
    trackInputPlaceholder: "Enter reference code (e.g. HZ-SRV-A1B2C3 or HZ-JOB-20260001)",
    trackSearchBtn: "Check Status",
    vacanciesHeroTitle: "Careers & Open Vacancies",
    vacanciesHeroSub:
      "Explore official civil service openings, engineering roles, and graduate fellowships across Hadiya Zone Administration and apply 100% online.",
    aboutHeroTitle: "About Hadiya Zone",
    aboutHeroSub:
      "A historic highland administration in Central Ethiopia Regional State, characterized by enduring cultural traditions, fertile agro-ecologies, and responsive public governance.",
    emptyNewsText: "No news articles published yet.",
    emptyInitiativesText: "No flagship development initiatives are currently published.",
    emptyServicesText: "No public e-services are currently published.",
    emptyGalleryText: "No gallery images published yet.",
    emptyTourismText: "No tourism destinations are published yet.",
    emptyDocumentsText: "No published public documents are currently available.",
  },
  "አማ": {
    brandZone: "ሀዲያ ዞን",
    brandSub: "አስተዳደር",
    navHome: "መነሻ",
    navAbout: "ስለ እኛ",
    navInitiatives: "ኢኒሼቲቮች",
    navNews: "ዜና",
    navOfficialNews: "ይፋዊ ዜናዎች",
    navOfficialNewsDesc: "የተረጋገጡ መግለጫዎች እና የዞን ሪፖርቶች",
    navEvents: "ሁነቶች",
    navEventsDesc: "ሕዝባዊ መድረኮች እና ኤግዚቢሽኖች",
    navAnnouncements: "ማስታወቂያዎች",
    navAnnouncementsDesc: "ይፋዊ ማስታወቂያዎች እና የጨረታ ጥሪዎች",
    navProcurement: "ግዥ እና ጨረታዎች",
    navVacancies: "ክፍት የሥራ ቦታዎች",
    navVacanciesDesc: "የሥራ ማስታወቂያዎች እና የመስመር ላይ ማመልከቻ",
    navOffices: "መሥሪያ ቤቶች",
    navSectorOffices: "የሴክተር መምሪያዎች",
    navSectorOfficesDesc: "የዞን መምሪያዎች፣ አድራሻ እና የመገኛ መረጃ",
    navServices: "አገልግሎቶች",
    navWoredas: "ወረዳዎች",
    navWoredasDesc: "የወረዳዎችና ከተማ አስተዳደሮች ማውጫ",
    navTrack: "ጉዳይ መከታተያ",
    navTrackDesc: "የአገልግሎት ማመልከቻና ቅሬታ ሁኔታ ይከታተሉ",
    navExplore: "ያስሱ",
    navTourism: "ቱሪዝም",
    navTourismDesc: "የቅርስ ቦታዎች እና የቱሪዝም መዳረሻዎች",
    navDocuments: "ሰነዶች",
    navDocumentsDesc: "መመሪያዎች፣ ቅጾች እና ሪፖርቶች",
    navGallery: "ማዕከለ-ስዕላት",
    navGalleryDesc: "የፎቶ ማህደር",
    navContact: "ያግኙን",
    navLogin: "ግባ",
    navAdminLogin: "የአስተዳዳሪ መግቢያ",
    navSearchLabel: "ድረ-ገጹን ፈልግ",
    navLanguage: "ቋንቋ",
    heroWelcomePrefix: "እንኳን በደህና መጡ ወደ",
    heroBrandHighlight: "ሀዲያ ዞን",
    heroPhrases: [
      "ግልጽ አስተዳደርና ቀልጣፋ የሕዝብ አገልግሎቶች።",
      "የተረጋገጡ ዜናዎች፣ ጨረታዎችና የልማት ፕሮጀክቶች።",
      "ሁሉንም 13 ወረዳዎችና ከተማ አስተዳደሮችን በዲጂታል እናገናኛለን።",
      "የመስመር ላይ የአገልግሎት ማመልከቻና የቀጠሮ መመዝገቢያ።",
    ],
    heroDefaultDesc:
      "በሁሉም 13 ወረዳዎችና ከተማ አስተዳደሮች የተረጋገጡ የሕዝብ አገልግሎቶችን፣ የልማት ፕሮጀክቶችንና ይፋዊ መረጃዎችን የሚያገኙበት የሀዲያ ዞን ኦፊሴላዊ ፖርታል።",
    heroAboutBtn: "ስለ ሀዲያ ዞን",
    heroApplyBtn: "የመስመር ላይ አገልግሎት",
    heroTrackBtn: "ጉዳይ ይከታተሉ",
    chiefMsgTitle1: "የዋና አስተዳዳሪው",
    chiefMsgTitle2: "መልዕክት",
    chiefDefaultMsg:
      "ወደ ሀዲያ ዞን አስተዳደር ይፋዊ ድረ-ገጽ እንኳን በደህና መጡ። አስተዳደራችን የከተማና የገጠር መሰረተ ልማትን ለማዘመን፣ የግብርና ምርታማነትን ለማሳደግ እና ዜጎች የተረጋገጡ የመንግስት አገልግሎቶችን በመስመር ላይ እንዲያገኙ በቁርጠኝነት ይሰራል።",
    chiefSecondaryParagraph:
      "ከአገር ሽማግሌዎች፣ ከመንግስት ሠራተኞች፣ ከወጣቶችና ከልማት አጋሮች ጋር በመሆን ፍትሃዊ የኢኮኖሚ ዕድገትን ለማረጋገጥ እና የሕዝባችንን ባህላዊ ቅርሶች ለመጠበቅ እንተጋለን።",
    chiefRoleSubtitle: "ዋና አስተዳዳሪ፣ የሀዲያ ዞን አስተዳደር • ሆሳዕና",
    latestNewsTitle1: "የቅርብ ጊዜ",
    latestNewsTitle2: "ዜናዎች",
    allNewsArchives: "ሁሉንም ዜናዎች ይመልከቱ",
    eventsTitle1: "ይፋዊ ሁነቶች እና",
    eventsTitle2: "የባህል መድረኮች",
    eventsSub: "የሕዝብ መድረኮች፣ የኢንቨስትመንት ሲምፖዚየሞች እና የባህል ኤግዚቢሽኖች።",
    allEventsCalendar: "የሁነቶች የቀን መቁጠሪያ",
    initiativesTitle1: "ዋና ዋና",
    initiativesTitle2: "የልማት ኢኒሼቲቮች",
    viewAllInitiatives: "ሁሉንም ኢኒሼቲቮች ይመልከቱ",
    officesTitle1: "የሴክተር መምሪያዎች እና",
    officesTitle2: "መሥሪያ ቤቶች",
    officesSub: "ከመምሪያ ኃላፊዎችና ከአገልግሎት መስጫ ቢሮዎች ጋር በቀጥታ ይገናኙ።",
    allGovOffices: "ሁሉም መሥሪያ ቤቶች",
    viewDeptProfile: "የመሥሪያ ቤቱን መረጃ ይመልከቱ",
    servicesTitle1: "የሕዝብ አገልግሎቶች",
    servicesTitle2: "መመሪያ",
    allServices: "ሁሉም አገልግሎቶች",
    viewChecklist: "መስፈርቱን ይመልከቱ",
    bookAppointmentBtn: "ቀጠሮ ይያዙ",
    tourismTitle1: "የሀዲያን ድንቅ",
    tourismTitle2: "መዳረሻዎች ይጎብኙ",
    tourismSub: "ከቦዮ ሐይቅ እርጥበታማ መሬቶች እስከ ደጋማ ፏፏቴዎችና የያሆዴ ባህላዊ በዓል።",
    exploreAllDestinations: "ሁሉንም መዳረሻዎች ይመልከቱ",
    exploreDestination: "መዳረሻውን ይመልከቱ",
    galleryTitle1: "የፎቶ ማህደር እና",
    galleryTitle2: "ማዕከለ-ስዕላት",
    gallerySub: "የሀዲያ ዞን የአስተዳደር፣ የባህል በዓላትና የተፈጥሮ ፎቶ ማህደሮች።",
    fullGalleryArchives: "ሙሉ የፎቶ ማህደር",
    docsTitle1: "ይፋዊ",
    docsTitle2: "ሰነዶች",
    allDocuments: "ሁሉም ሰነዶች",
    locationTitle1: "የሀዲያ",
    locationTitle2: "አድራሻ",
    locationBadge: "የአስተዳደር መቀመጫ እና መገኛ",
    locationHeading: "የሆሳዕና ዋና አስተዳደር ጽ/ቤት",
    locationDesc: "በማዕከላዊ ኢትዮጵያ ክልላዊ መንግስት በሆሳዕና ከተማ (ከአዲስ አበባ 232 ኪ.ሜ በደቡብ ምዕራብ) የሚገኝ።",
    contactFormBtn: "የመልዕክት ቅጽ",
    officeLocationsBtn: "የቢሮ አድራሻዎች",
    footerContacts: "አድራሻችን",
    footerOffices: "መሥሪያ ቤቶች",
    footerChannels: "ይፋዊ ቻናሎች",
    footerPrivacy: "ግላዊነት እና ተደራሽነት",
    allCategories: "ሁሉም",
    allSectors: "ሁሉም ዘርፎች",
    searchServicesPlaceholder: "አገልግሎቶችን፣ መሥሪያ ቤቶችን ወይም መስፈርቶችን ይፈልጉ...",
    searchDocumentsPlaceholder: "ሪፖርቶችን፣ ቅጾችን ወይም መለያ ቁጥር ይፈልጉ...",
    searchOfficesPlaceholder: "የመሥሪያ ቤት ስም ወይም ኃላፊ ይፈልጉ...",
    searchWoredasPlaceholder: "ወረዳ፣ ከተማ ወይም ዋና ከተማ ይፈልጉ...",
    searchGlobalPlaceholder: "አገልግሎቶችን፣ ቢሮዎችን፣ ዜናዎችን ወይም ወረዳዎችን ይፈልጉ...",
    readFullStory: "ሙሉውን ታሪክ ያንብቡ",
    readDetails: "ዝርዝር ይመልከቱ",
    openProfile: "መገለጫ ክፈት",
    checklistBtn: "መስፈርቶች",
    applyOnlineBtn: "ያመልክቱ / ቀጠሮ ይያዙ",
    downloadBtn: "አውርድ",
    contactPageTitle: "ያግኙን እና የዜጎች አስተያየት",
    contactPageSub:
      "ሆሳዕና የሚገኘውን የሀዲያ ዞን አስተዳደር ዋና መሥሪያ ቤት ያግኙ ወይም ጥያቄ፣ አስተያየት እና ቅሬታ ያቅርቡ።",
    submitFeedbackBtn: "አስተያየት ላክ",
    submittingBtn: "በመላክ ላይ...",
    privacyTitle: "የግላዊነት እና የተደራሽነት መግለጫ",
    privacySubtitle:
      "የሀዲያ ዞን አስተዳደር የዜጎችን መረጃ እንዴት እንደሚጠብቅ እና የዲጂታል አገልግሎት ተደራሽነትን እንዴት እንደሚያረጋግጥ።",
    woredasHeroTitle: "ወረዳዎች እና ከተማ አስተዳደሮች",
    woredasHeroSub:
      "የሀዲያ ዞንን 13 ወረዳዎችና ከተማ አስተዳደሮች፣ የአድራሻ መረጃዎችንና የወረዳ ፕሮጀክቶችን ይመልከቱ።",
    trackHeroTitle: "የአገልግሎትና የቅሬታ መከታተያ",
    trackHeroSub:
      "የማመልከቻ፣ የሥራ ማመልከቻ፣ የቀጠሮ ወይም የአስተያየት መለያ ቁጥርዎን (HZ-SRV-..., HZ-JOB-..., HZ-FDB-..., HZ-APT-...) በማስገባት ያለበትን ደረጃ ይመልከቱ።",
    trackInputPlaceholder: "መለያ ቁጥር ያስገቡ (ለምሳሌ HZ-JOB-20260001)",
    trackSearchBtn: "ሁኔታውን ፈልግ",
    vacanciesHeroTitle: "ክፍት የሥራ ቦታዎች እና ቅጥር",
    vacanciesHeroSub:
      "በሀዲያ ዞን አስተዳደር መሥሪያ ቤቶች የወጡ ክፍት የሥራ መደቦችን ይመልከቱና 100% በመስመር ላይ ያመልክቱ።",
    aboutHeroTitle: "ስለ ሀዲያ ዞን",
    aboutHeroSub:
      "በማዕከላዊ ኢትዮጵያ ክልላዊ መንግስት የሚገኝ ታሪካዊ የደጋ ዞን፣ በባህላዊ እሴቶቹ፣ በለም አፈሩና በሕዝብ አገልግሎት ልቀቱ የሚታወቅ።",
    emptyNewsText: "እስካሁን የታተመ ዜና የለም።",
    emptyInitiativesText: "እስካሁን የታተመ የልማት ኢኒሼቲቭ የለም።",
    emptyServicesText: "እስካሁን የታተመ አገልግሎት የለም።",
    emptyGalleryText: "እስካሁን የታተመ ፎቶ የለም።",
    emptyTourismText: "እስካሁን የታተመ የቱሪዝም መዳረሻ የለም።",
    emptyDocumentsText: "እስካሁን የታተመ ሰነድ የለም።",
  },
  HD: {
    brandZone: "HADIYYI ZOONI",
    brandSub: "GASHSHOOMA",
    navHome: "Mine",
    navAbout: "Nees xaa'm",
    navInitiatives: "Mixxi loossa",
    navNews: "Ooddo",
    navOfficialNews: "Wogga ooddo",
    navOfficialNewsDesc: "Zooni woroonni iittammo ooddoonni",
    navEvents: "Koora",
    navEventsDesc: "Uulli kooraanne xiqquwa",
    navAnnouncements: "Eeggincha",
    navAnnouncementsDesc: "Wogga eegginchaanne charaata",
    navProcurement: "Charaataanne Gashshooma",
    navVacancies: "Loosi Bayyuwa",
    navVacanciesDesc: "Gashshoomi loosi bayyuwaanne dijitaali shiqisha",
    navOffices: "Biiro",
    navSectorOffices: "Sector Biiroonne",
    navSectorOfficesDesc: "Zooni biiroonne xaa'misha",
    navServices: "Shiqisha",
    navWoredas: "Woraduwa",
    navWoredasDesc: "Woraduwaanne katami gashshooma",
    navTrack: "Soora Moo'e",
    navTrackDesc: "Shiqishaanne hedo dooyya moo'e",
    navExplore: "Moo'e",
    navTourism: "Daawato",
    navTourismDesc: "Daawato bayyuwaanne hoteeluwa",
    navDocuments: "Woraqata",
    navDocumentsDesc: "Seera, foormuwaanne rippoorta",
    navGallery: "Misilla",
    navGalleryDesc: "Misilli kuusima",
    navContact: "Xaa'me",
    navLogin: "AGURE",
    navAdminLogin: "Gashshaancho Agure",
    navSearchLabel: "Kukkise",
    navLanguage: "Suume",
    heroWelcomePrefix: "Baga nagaan waatto",
    heroBrandHighlight: "Hadiyyi Zoona",
    heroPhrases: [
      "Xaa'moonna Awwadi Biiro Shiqisha.",
      "Wogga Ooddo, Charaataanne Lophphi Mixxo.",
      "Hundinka 13 Woraduwaanne Katamuwa Awwaado.",
      "Dijitaali Shiqishaanne Biiro Balli Qaxaro.",
    ],
    heroDefaultDesc:
      "Hundinka 13 woraduwaanne katami gashshooma wogga shiqisha, lophphi mixxoonne uulli ooddo afi'raanchimmi wogga poortaala.",
    heroAboutBtn: "Hadiyyi Zoona Xaa'm",
    heroApplyBtn: "Shiqisha Shiqishe",
    heroTrackBtn: "Soora Moo'e",
    chiefMsgTitle1: "Qara Gashshaancho",
    chiefMsgTitle2: "Sokko",
    chiefDefaultMsg:
      "Hadiyyi Zooni Gashshooma wogga dabalsha poortaali baga nagaan waatto. Gashshoominke katamaanne baadi meessa-lophpho harisimmanna uulli manni wogga shiqisha dijitaaline afi'ranno gede qara loosonni loosoohaa.",
    chiefSecondaryParagraph:
      "Lommanna, gashshi loosaasinchonne wodanichinne lophphimma keenoonni mirimmaanne buddanke eeggaanchimmi loosoohaa.",
    chiefRoleSubtitle: "Qara Gashshaancho, Hadiyyi Zooni Gashshooma • Hosa'ina",
    latestNewsTitle1: "Haaro",
    latestNewsTitle2: "Ooddo",
    allNewsArchives: "Hunda Ooddo Moo'e",
    eventsTitle1: "Wogga Kooraanne",
    eventsTitle2: "Hadiyyi Budda",
    eventsSub: "Zoonoone iillammo kooraanne buddaanxichi xiqquwa.",
    allEventsCalendar: "Hunda Koora Moo'e",
    initiativesTitle1: "Qara",
    initiativesTitle2: "Lophphi Mixxo",
    viewAllInitiatives: "Hunda Mixxo Moo'e",
    officesTitle1: "Sector Biiroonne",
    officesTitle2: "Gashshi Bayyuwa",
    officesSub: "Sector biiro qaraannanne awwadi bayyuwanni xaa'me.",
    allGovOffices: "Hunda Biiro Moo'e",
    viewDeptProfile: "Biiro Woraqata Moo'e",
    servicesTitle1: "Uulli Shiqisha",
    servicesTitle2: "Dabbalsha",
    allServices: "Hunda Shiqisha",
    viewChecklist: "Hasiisanno Woraqata",
    bookAppointmentBtn: "Ballo Amade",
    tourismTitle1: "Hadiyyi Zooni",
    tourismTitle2: "Daawato Bayyuwa",
    tourismSub: "Booyyo baaroone iittammo daawato bayyuwaanne Yahoode buddi awwado.",
    exploreAllDestinations: "Hunda Daawato Moo'e",
    exploreDestination: "Bayyo Moo'e",
    galleryTitle1: "Misilli Kuusimaanne",
    galleryTitle2: "Gaaleri",
    gallerySub: "Hadiyyi Zooni gashshooma, buddaanne uulli misilla.",
    fullGalleryArchives: "Hunda Misilla",
    docsTitle1: "Wogga",
    docsTitle2: "Woraqata",
    allDocuments: "Hunda Woraqata",
    locationTitle1: "Hadiyyi",
    locationTitle2: "Bayyo",
    locationBadge: "GASHSHI BAYYONNE KOORDINEETUWA",
    locationHeading: "Hosa'ina Qara Gashshi Biiro",
    locationDesc: "Centraali Itiyoophphiya Zoonoone Hosa'ini Katamoonni afamanno (Addis Ababii 232 km).",
    contactFormBtn: "Sokki Foorme",
    officeLocationsBtn: "Biiro Bayyuwa",
    footerContacts: "Ni Xaa'misha",
    footerOffices: "Biiro",
    footerChannels: "Wogga Kanaaluwa",
    footerPrivacy: "Do'aanchimmaanne Awwado",
    allCategories: "Hunda",
    allSectors: "Hunda Sectoruwa",
    searchServicesPlaceholder: "Shiqisha, biiro woy woraqata kukkise...",
    searchDocumentsPlaceholder: "Rippoorta woy foorme kukkise...",
    searchOfficesPlaceholder: "Biiro su'ma woy qara kukkise...",
    searchWoredasPlaceholder: "Worada woy qara katama kukkise...",
    searchGlobalPlaceholder: "Shiqisha, biiro, ooddo, worada kukkise...",
    readFullStory: "Wo'ma Ooddo Qanaa'e",
    readDetails: "Wo'ma Moo'e",
    openProfile: "Biiro Moo'e",
    checklistBtn: "Hasiissanno",
    applyOnlineBtn: "Shiqishe / Ballo Amade",
    downloadBtn: "Diri",
    contactPageTitle: "Xaa'meenne Uulli Hedo",
    contactPageSub:
      "Hosa'ina Hadiyyi Zooni Gashshooma xaa'me woy hedo, xaa'michchaanne komo shiqishe.",
    submitFeedbackBtn: "Hedo Sokke",
    submittingBtn: "Sokkamohaa...",
    privacyTitle: "Do'aanchimmaanne Awwadi Woraqata",
    privacySubtitle:
      "Hadiyyi Zooni Gashshoomi uulli woraqata eeggannohanne dijitaali shiqisha uullina iillishannoha.",
    woredasHeroTitle: "Woraduwaanne Katami Gashshooma",
    woredasHeroSub:
      "Hadiyyi zooni woraduwi xaa'misha, qara katamuwaanne mixxi loossa moo'e.",
    trackHeroTitle: "Shiqishaanne Hedo Soora Moo'e",
    trackHeroSub:
      "Refeeraansi kooda (HZ-SRV-..., HZ-JOB-..., HZ-FDB-..., HZ-APT-...) giddo afammi soora moo'e.",
    trackInputPlaceholder: "Refeeraansi kooda giddi (e.g. HZ-JOB-20260001)",
    trackSearchBtn: "Soora Moo'e",
    vacanciesHeroTitle: "Loosi Bayyuwaanne Qaxaro",
    vacanciesHeroSub:
      "Hadiyyi Zooni Gashshooma biiroone fanammo loosi bayyuwa moo'eera 100% dijitaaline shiqishe.",
    aboutHeroTitle: "Hadiyyi Zoona Xaa'm",
    aboutHeroSub:
      "Centraali Itiyoophphiya kililoone Seera buddoonna xaa'mmi lophpho afamanno zoone.",
    emptyNewsText: "Taakko haaro ooddo afamoyyo.",
    emptyInitiativesText: "Taakko mixxi loossa afamoyyo.",
    emptyServicesText: "Taakko shiqisha afamoyyo.",
    emptyGalleryText: "Taakko misilla afamoyyo.",
    emptyTourismText: "Taakko daawato bayyuwa afamoyyo.",
    emptyDocumentsText: "Taakko woraqata afamoyyo.",
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return TRANSLATIONS[saved] ? saved : "EN";
    } catch {
      return "EN";
    }
  });

  const setLanguage = useCallback((code) => {
    const validCode = TRANSLATIONS[code] ? code : "EN";
    setLanguageState(validCode);
    try {
      localStorage.setItem(STORAGE_KEY, validCode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const langMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    document.documentElement.lang = langMeta.htmlLang;
  }, [langMeta.htmlLang]);

  const t = useCallback(
    (key, fallback) => {
      return (
        TRANSLATIONS[language]?.[key] ??
        TRANSLATIONS.EN[key] ??
        fallback ??
        key
      );
    },
    [language],
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        apiLang: langMeta.apiCode,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: "EN",
      apiLang: "en",
      setLanguage: () => {},
      t: (key, fallback) => TRANSLATIONS.EN[key] ?? fallback ?? key,
    };
  }
  return ctx;
}
