const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { makeSlug } = require("../utils/slugify");
const { AppError } = require("../middleware/error.middleware");
const { parsePositiveInt, resolveLang } = require("../utils/validators");

const ALLOWED_ABOUT_LAYOUTS = new Set([
  "IMAGE_RIGHT",
  "IMAGE_LEFT",
  "SPLIT_TWO_COLUMN",
  "TEXT_ONLY",
]);
const ALLOWED_ABOUT_STATUSES = new Set(["PUBLISHED", "DRAFT"]);

const DEFAULT_ABOUT_SECTIONS = [
  {
    sectionKey: "overview",
    layoutType: "IMAGE_RIGHT",
    sortOrder: 1,
    eyebrow: "Overview",
    title: "Heart of the Central Ethiopian Highlands",
    body: [
      "Hadiya Zone is a key administrative zone within Central Ethiopia Regional State, centered around the historic capital city of Hosaena. Located 232 km southwest of Addis Ababa along the prime trade artery, Hadiya is home to an energetic, hardworking population renowned for agrarian excellence, intellectual enterprise, and civic pride.",
      "The zone encompasses 13 woredas and municipal city administrations, functioning as an economic crossroads that connects the central rift valley plains with the western agricultural highlands.",
    ].join("\n\n"),
    highlights: [
      { value: "13", label: "Woredas & Cities" },
      { value: "Hosaena", label: "Zonal Capital" },
      { value: "2,177m", label: "Average Elevation" },
      { value: "232 km", label: "To Addis Ababa" },
    ],
    fallbackImageUrl: "/images/hosaena-hero-plaza.webp",
    translations: {
      am: {
        eyebrow: "አጠቃላይ እይታ",
        title: "የማዕከላዊ ኢትዮጵያ ደጋማ አካባቢዎች እምብርት",
        body: [
          "ሀዲያ ዞን በማዕከላዊ ኢትዮጵያ ክልላዊ መንግስት ውስጥ ዋና ከተማውን ሆሳዕናን ማዕከል ያደረገ ቁልፍ የአስተዳደር ዞን ነው። ከአዲስ አበባ በደቡብ ምዕራብ 232 ኪ.ሜ ርቀት ላይ በዋናው የንግድ መስመር የሚገኘው ሀዲያ በግብርና ልማት፣ በትምህርትና በዜጎች ተሳትፎ የሚታወቅ ታታሪ ሕዝብ መኖሪያ ነው።",
          "ዞኑ 13 ወረዳዎችንና ከተማ አስተዳደሮችን ያቀፈ ሲሆን፣ የመካከለኛውን ስምጥ ሸለቆ ከምዕራብ ግብርና ደጋማ አካባቢዎች ጋር የሚያገናኝ የኢኮኖሚ መስቀለኛ መንገድ ሆኖ ያገለግላል።",
        ].join("\n\n"),
        highlights: [
          { value: "13", label: "ወረዳዎችና ከተሞች" },
          { value: "ሆሳዕና", label: "የዞኑ ዋና ከተማ" },
          { value: "2,177 ሜ", label: "አማካይ ከፍታ" },
          { value: "232 ኪ.ሜ", label: "ከአዲስ አበባ" },
        ],
      },
      hdy: {
        eyebrow: "Xaa'mmi Illaage",
        title: "Centraali Itiyoophphiya Qaaqqi Waallicho",
        body: [
          "Hadiyyi Zoone Centraali Itiyoophphiya Kililoonni Hosa'ini katama giddo afamanno qara gashshi zoona. Addis Ababii 232 km dooyyoonni afamanno Hadiyyi uulla qoraanchimma, loosimmaanne rosaanchimma hundaanni egennamanno.",
          "Zoone 13 woraduwaanne katami gashshooma amadanno; qaaqqa uulla giddonni gabaayyaanne lophpho qinaawisanno.",
        ].join("\n\n"),
        highlights: [
          { value: "13", label: "Woraduwaanne Katamuwa" },
          { value: "Hosa'ina", label: "Zooni Qara Katama" },
          { value: "2,177m", label: "Uulli Qeera" },
          { value: "232 km", label: "Addis Ababii" },
        ],
      },
    },
  },
  {
    sectionKey: "vision-mission",
    layoutType: "SPLIT_TWO_COLUMN",
    sortOrder: 2,
    eyebrow: "Our Vision",
    title: "A Prosperous, Inclusive & Resilient Hadiya Zone",
    body: "To build a well-governed, economically vibrant, and resilient Hadiya Zone where modernized urban and rural infrastructure, sustainable agriculture, and accountable public institutions empower every citizen across all woredas and municipalities to thrive with dignity.",
    secondaryEyebrow: "Our Mission",
    secondaryTitle: "Transparent & Citizen-Centered Public Governance",
    secondaryBody: "To deliver accessible, timely, and equitable public services across all 13 woredas and municipal administrations; accelerate infrastructure modernization and agricultural transformation; safeguard cultural heritage and civic harmony; and uphold public trust through integrity and responsiveness.",
    translations: {
      am: {
        eyebrow: "ራዕያችን",
        title: "የበለጸገ፣ አካታችና ዘላቂ ሀዲያ ዞን",
        body: "ዘመናዊ የከተማና የገጠር መሰረተ ልማት፣ ዘላቂ ግብርና እና ተጠያቂነት ያላቸው የሕዝብ ተቋማት ተገንብተው በሁሉም ወረዳዎችና ከተሞች የሚኖሩ ዜጎች በክብር የሚበለጽጉባት በመልካም አስተዳደር የዳበረች ሀዲያ ዞንን መገንባት።",
        secondaryEyebrow: "ተልዕኳችን",
        secondaryTitle: "ግልጽና ዜጋ ተኮር የሕዝብ አስተዳደር",
        secondaryBody: "በሁሉም 13 ወረዳዎችና ከተማ አስተዳደሮች ተደራሽ፣ ፈጣንና ፍትሃዊ የሕዝብ አገልግሎት መስጠት፤ የመሰረተ ልማት ዘመናዊነትንና የግብርና ሽግግርን ማፋጠን፤ ባህላዊ ቅርሶችንና የሕዝብ ሰላምን መጠበቅ።",
      },
      hdy: {
        eyebrow: "Ni Moo'ichcha",
        title: "Lophphoo, Hunda Amadoo Hadiyyi Zoona",
        body: "Katamaanne baadi meessa-lophpho harisimmanna, qoraanchimmi shiqishaanne eeggamoo biiroonni hundinka woraduwaanne katamuwi manni qanaa'eera lophphanno gede Hadiyyi Zoona ijaara.",
        secondaryEyebrow: "Ni Looso",
        secondaryTitle: "Xaa'moonna Uullina Xiqoo Gashshooma",
        secondaryBody: "Hundinka 13 woraduwaanne katami gashshooma qixxaawoonna haquu shiqisha uullina iillisha; meessa-lophpho harisaanne buddanke eegga.",
      },
    },
  },
  {
    sectionKey: "heritage",
    layoutType: "IMAGE_LEFT",
    sortOrder: 3,
    eyebrow: "History & Culture",
    title: "Centuries of Heritage & The Seera System",
    body: [
      "The Hadiya people possess a storied heritage dating back centuries to the medieval kingdom of Hadiya, historically chronicled across the Horn of Africa for its organized agrarian settlements and trans-regional trade.",
      "At the bedrock of society lies Seera—the customary constitutional order and moral code arbitrated by the Yaa'a (Assembly of Elders). Seera regulates environmental protection, communal harmony, mutual support, and justice without rancor. This enduring tradition culminates annually in the grand Yahode Cultural Festival, featuring vibrant attire, equestrian displays, and communal thanksgiving.",
    ].join("\n\n"),
    fallbackImageUrl: "/images/hadiya-cultural-yahode.jpg",
    translations: {
      am: {
        eyebrow: "ታሪክና ባህል",
        title: "የዘመናት ቅርስና የሴራ (Seera) ባህላዊ ሥርዓት",
        body: [
          "የሀዲያ ሕዝብ ከመካከለኛው ዘመን የሀዲያ መንግስት ጀምሮ ለዘመናት የዘለቀ የታሪክ ባለቤት ሲሆን፣ በአፍሪካ ቀንድ በተደራጀ የግብርና ሕይወትና ንግድ ይታወቃል።",
          "በማኅበረሰቡ መሰረት ላይ በያዓ (የሽማግሌዎች ጉባኤ) የሚመራው የሴራ (Seera) ባህላዊ ሕግጋትና የሥነ-ምግባር ሥርዓት ይገኛል። ሴራ የአካባቢ ጥበቃን፣ የማኅበረሰብ አንድነትንና እርቅን ያረጋግጣል። ይህ ሕያው ባህል በየዓመቱ በታላቁ የያሆዴ (Yahode) በዓል በድምቀት ይከበራል።",
        ].join("\n\n"),
      },
      hdy: {
        eyebrow: "Taarikaanne Budda",
        title: "Zamanimmi Qirsaanne Seeri Biiro",
        body: [
          "Hadiyyi manni hundii zamaninni ka'eera Afiriki Qornnoone qoraanchimmanna gabaayyaanni egennamanno taarika amadanno.",
          "Uulli manni miqqoone Yaa'i (Lommanni) massaganno Seera (buddi seera) afamanno. Seeri uulli eeggaanchimma, nagaanne hasaawa harisanno; kunimmi wori-woraanni Yahoode buddi ayyaanaanni egennamanno.",
        ].join("\n\n"),
      },
    },
  },
  {
    sectionKey: "geography",
    layoutType: "IMAGE_RIGHT",
    sortOrder: 4,
    eyebrow: "Geography & Landscape",
    title: "Highland Terrains, Lake Boyo & Fertile Valleys",
    body: [
      "Rising between 1,500 and 2,900 meters above sea level, Hadiya enjoys a temperate Woina Dega to cool Dega climate with reliable bimodal rainfall. The volcanic highland soils foster prolific yields of wheat, barley, pulses, potatoes, honey, and the versatile enset tree.",
      "To the east lies Lake Boyo Wetland Sanctuary in the upper Gibe basin, a vital breeding and resting habitat for hundreds of resident and migratory bird species, including flamingos, wattled cranes, and pelicans. In the south and west, basalt rock cliffs give rise to spectacular natural waterfalls in Misha and Soro woredas.",
    ].join("\n\n"),
    links: [{ label: "Explore Natural Attractions & Tourism", url: "/tourism" }],
    fallbackImageUrl: "/images/lake-boyo-highlands.webp",
    translations: {
      am: {
        eyebrow: "መልክዓ ምድርና ተፈጥሮ",
        title: "ደጋማ አካባቢዎች፣ ቦዮ ሐይቅና ለም ሸለቆዎች",
        body: [
          "ከባህር ጠለል በላይ ከ1,500 እስከ 2,900 ሜትር ከፍታ ላይ የሚገኘው ሀዲያ፣ ለስንዴ፣ ለገብስ፣ ለጥራጥሬ፣ ለድንች፣ ለማርና ለእንሰት ምርት እጅግ ተስማሚ የሆነ ወይና ደጋና ደጋ የአየር ንብረት አለው።",
          "በምሥራቅ አቅጣጫ በላይኛው ግቤ ተፋሰስ የሚገኘው የቦዮ ሐይቅ ረግረጋማ ሥፍራ ለበርካታ ነዋሪና ተጓዥ አዕዋፍ መኖሪያ ነው። በሚሻና በሶሮ ወረዳዎች የሚገኙት የተፈጥሮ ፏፏቴዎችም የዞኑን የተፈጥሮ ውበት ያጎላሉ።",
        ].join("\n\n"),
        links: [{ label: "የተፈጥሮ መስህቦችንና ቱሪዝምን ይጎብኙ", url: "/tourism" }],
      },
      hdy: {
        eyebrow: "Uulli Qixxaanne Biiro",
        title: "Qaaqqa Uulla, Booyyo Baaroone & Lemmi Shallaqquwa",
        body: [
          "1,500-2,900 meetira qeeraancho uulloonni afamanno Hadiyyi qaaqqaanne woina-dega ayyeranne qoraanchimmanna weese, xawaaqqa, garbuwaanne maara iillishanno.",
          "Abbaa Booyyo Baari uulli weeshshuwaanne Misha-Soro woraduwi fafateewi zoone daawato bayyuwa qixxissanno.",
        ].join("\n\n"),
        links: [{ label: "Daawato Bayyuwa Moo'e", url: "/tourism" }],
      },
    },
  },
  {
    sectionKey: "governance",
    layoutType: "IMAGE_LEFT",
    sortOrder: 5,
    eyebrow: "Governance & Administration",
    title: "Transparent & Citizen-Centered Public Service",
    body: [
      "Under the governance framework of the Central Ethiopia Regional State, Hadiya Zone operates through the Zonal Council and the Office of the Chief Administrator. The administration leads executive sectoral bureaus covering agriculture, education, public health, trade and industry, communication, and infrastructural modernization.",
      "Citizens and businesses across all woredas and municipal centers can access verified directives, licensing checklists, public tender notifications, and office contact information directly through this portal.",
    ].join("\n\n"),
    links: [
      { label: "13 Woredas & City Directory", url: "/woredas" },
      { label: "Government Offices Directory", url: "/offices" },
      { label: "Public Services Guide", url: "/services" },
    ],
    fallbackImageUrl: "/images/hosaena-hero-plaza.webp",
    translations: {
      am: {
        eyebrow: "አስተዳደርና መልካም አስተዳደር",
        title: "ግልጽና ዜጋ ተኮር የሕዝብ አገልግሎት",
        body: [
          "በማዕከላዊ ኢትዮጵያ ክልላዊ መንግስት መዋቅር ስር የሚገኘው የሀዲያ ዞን በዞኑ ምክር ቤትና በዋና አስተዳዳሪ ጽ/ቤት አማካኝነት ይመራል። አስተዳደሩ የግብርና፣ የትምህርት፣ የጤና፣ የንግድና ኢንዱስትሪ፣ የኮሙዩኒኬሽንና የመሰረተ ልማት መምሪያዎችን ያስተባብራል።",
          "በሁሉም ወረዳዎችና ከተሞች የሚገኙ ዜጎችና ባለሀብቶች የተረጋገጡ መመሪያዎችን፣ የአገልግሎት መስፈርቶችን፣ የጨረታ ማስታወቂያዎችንና የቢሮ አድራሻዎችን በዚሁ ፖርታል በቀጥታ ማግኘት ይችላሉ።",
        ].join("\n\n"),
        links: [
          { label: "13 ወረዳዎችና ከተሞች", url: "/woredas" },
          { label: "የመንግሥት መሥሪያ ቤቶች", url: "/offices" },
          { label: "የሕዝብ አገልግሎቶች መመሪያ", url: "/services" },
        ],
      },
      hdy: {
        eyebrow: "Gashshoomaanne Seera",
        title: "Xaa'moonna Uullina Xiqoo Shiqisha",
        body: [
          "Centraali Itiyoophphiya Kilili gashshoomi woroonni Hadiyyi Zoone Zooni Kaansilaanne Qara Gashshaancho Biirooni massagamanno.",
          "Hundinka woraduwaanne katamuwi manni wogga seera, shiqishi woraqata, charaataanne biiro xaa'misha poortaaloone afi'ra dandaanno.",
        ].join("\n\n"),
        links: [
          { label: "13 Woraduwaanne Katamuwa", url: "/woredas" },
          { label: "Gashshi Biiroonne", url: "/offices" },
          { label: "Uulli Shiqisha Dabbalsha", url: "/services" },
        ],
      },
    },
  },
];

let initPromise = null;

function safeParseJsonArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeHighlights(list) {
  return safeParseJsonArray(list)
    .map((item) => ({
      value: String(item?.value || "").trim(),
      label: String(item?.label || "").trim(),
    }))
    .filter((item) => item.value || item.label);
}

function normalizeLinks(list) {
  return safeParseJsonArray(list)
    .map((item) => ({
      label: String(item?.label || "").trim(),
      url: String(item?.url || "").trim(),
    }))
    .filter((item) => item.label && item.url);
}

async function ensureAboutSchemaAndSeed() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS about_sections (
        id bigint unsigned NOT NULL AUTO_INCREMENT,
        section_key varchar(100) NOT NULL,
        layout_type enum('IMAGE_RIGHT','IMAGE_LEFT','SPLIT_TWO_COLUMN','TEXT_ONLY') NOT NULL DEFAULT 'IMAGE_RIGHT',
        sort_order int NOT NULL DEFAULT 0,
        eyebrow varchar(120) DEFAULT NULL,
        title varchar(255) NOT NULL,
        body longtext NOT NULL,
        secondary_eyebrow varchar(120) DEFAULT NULL,
        secondary_title varchar(255) DEFAULT NULL,
        secondary_body longtext,
        highlights_json json DEFAULT NULL,
        links_json json DEFAULT NULL,
        cover_media_id bigint unsigned DEFAULT NULL,
        fallback_image_url varchar(500) DEFAULT NULL,
        status enum('PUBLISHED','DRAFT') NOT NULL DEFAULT 'PUBLISHED',
        created_by bigint unsigned DEFAULT NULL,
        updated_by bigint unsigned DEFAULT NULL,
        created_at timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_about_section_key (section_key),
        KEY fk_about_cover_media (cover_media_id),
        KEY idx_about_status_order (status, sort_order),
        CONSTRAINT fk_about_cover_media FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
        CONSTRAINT fk_about_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
        CONSTRAINT fk_about_updater FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS about_section_translations (
        id bigint unsigned NOT NULL AUTO_INCREMENT,
        about_section_id bigint unsigned NOT NULL,
        lang_code enum('am','hdy') NOT NULL,
        eyebrow varchar(120) DEFAULT NULL,
        title varchar(255) NOT NULL DEFAULT '',
        body longtext,
        secondary_eyebrow varchar(120) DEFAULT NULL,
        secondary_title varchar(255) DEFAULT NULL,
        secondary_body longtext,
        highlights_json json DEFAULT NULL,
        links_json json DEFAULT NULL,
        updated_at timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_about_trans_lang (about_section_id, lang_code),
        CONSTRAINT fk_about_trans_section FOREIGN KEY (about_section_id) REFERENCES about_sections (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);

    const [[countRow]] = await pool.execute(
      `SELECT COUNT(*) AS cnt FROM about_sections`,
    );
    if (Number(countRow?.cnt || 0) === 0) {
      await withTransaction(async (conn) => {
        for (const sec of DEFAULT_ABOUT_SECTIONS) {
          const [ins] = await conn.execute(
            `INSERT INTO about_sections
              (section_key, layout_type, sort_order, eyebrow, title, body,
               secondary_eyebrow, secondary_title, secondary_body,
               highlights_json, links_json, fallback_image_url, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED')`,
            [
              sec.sectionKey,
              sec.layoutType,
              sec.sortOrder,
              sec.eyebrow || null,
              sec.title,
              sec.body,
              sec.secondaryEyebrow || null,
              sec.secondaryTitle || null,
              sec.secondaryBody || null,
              sec.highlights ? JSON.stringify(sec.highlights) : null,
              sec.links ? JSON.stringify(sec.links) : null,
              sec.fallbackImageUrl || null,
            ],
          );
          const sectionId = ins.insertId;
          for (const langCode of ["am", "hdy"]) {
            const tr = sec.translations?.[langCode];
            if (!tr) continue;
            await conn.execute(
              `INSERT INTO about_section_translations
                (about_section_id, lang_code, eyebrow, title, body,
                 secondary_eyebrow, secondary_title, secondary_body,
                 highlights_json, links_json)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                sectionId,
                langCode,
                tr.eyebrow || null,
                tr.title || "",
                tr.body || "",
                tr.secondaryEyebrow || null,
                tr.secondaryTitle || null,
                tr.secondaryBody || null,
                tr.highlights ? JSON.stringify(tr.highlights) : null,
                tr.links ? JSON.stringify(tr.links) : null,
              ],
            );
          }
        }
      });
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

async function generateUniqueSectionKey(conn, rawTitle, excludeId = null) {
  const base = makeSlug(rawTitle || "about-section") || "about-section";
  let candidate = base.slice(0, 80);
  let counter = 1;
  while (true) {
    const [rows] = await conn.execute(
      `SELECT id FROM about_sections WHERE section_key = ? ${excludeId ? "AND id <> ?" : ""} LIMIT 1`,
      excludeId ? [candidate, excludeId] : [candidate],
    );
    if (rows.length === 0) return candidate;
    candidate = `${base.slice(0, 72)}-${counter++}`;
  }
}

async function upsertSectionTranslations(conn, sectionId, translations) {
  if (!translations || typeof translations !== "object") return;
  for (const langCode of ["am", "hdy"]) {
    const tr = translations[langCode];
    if (!tr || typeof tr !== "object") continue;

    const eyebrow = String(tr.eyebrow || "").trim() || null;
    const title = String(tr.title || "").trim();
    const body = String(tr.body || "").trim();
    const secondaryEyebrow = String(tr.secondaryEyebrow ?? tr.secondary_eyebrow ?? "").trim() || null;
    const secondaryTitle = String(tr.secondaryTitle ?? tr.secondary_title ?? "").trim() || null;
    const secondaryBody = String(tr.secondaryBody ?? tr.secondary_body ?? "").trim() || null;
    const highlights = normalizeHighlights(tr.highlights ?? tr.highlights_json);
    const links = normalizeLinks(tr.links ?? tr.links_json);

    const hasAny =
      eyebrow ||
      title ||
      body ||
      secondaryEyebrow ||
      secondaryTitle ||
      secondaryBody ||
      highlights.length > 0 ||
      links.length > 0;

    if (!hasAny) {
      await conn.execute(
        `DELETE FROM about_section_translations WHERE about_section_id = ? AND lang_code = ?`,
        [sectionId, langCode],
      );
      continue;
    }

    await conn.execute(
      `INSERT INTO about_section_translations
        (about_section_id, lang_code, eyebrow, title, body,
         secondary_eyebrow, secondary_title, secondary_body,
         highlights_json, links_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         eyebrow = VALUES(eyebrow),
         title = VALUES(title),
         body = VALUES(body),
         secondary_eyebrow = VALUES(secondary_eyebrow),
         secondary_title = VALUES(secondary_title),
         secondary_body = VALUES(secondary_body),
         highlights_json = VALUES(highlights_json),
         links_json = VALUES(links_json)`,
      [
        sectionId,
        langCode,
        eyebrow,
        title,
        body,
        secondaryEyebrow,
        secondaryTitle,
        secondaryBody,
        highlights.length > 0 ? JSON.stringify(highlights) : null,
        links.length > 0 ? JSON.stringify(links) : null,
      ],
    );
  }
}

async function getPublicAboutSections(rawLang = "en") {
  await ensureAboutSchemaAndSeed();
  const lang = resolveLang(rawLang);
  const trJoin =
    lang === "am" || lang === "hdy"
      ? `LEFT JOIN about_section_translations ast ON ast.about_section_id = s.id AND ast.lang_code = ?`
      : `LEFT JOIN about_section_translations ast ON 1 = 0`;
  const params = lang === "am" || lang === "hdy" ? [lang] : [];

  const [rows] = await pool.execute(
    `SELECT s.id, s.section_key, s.layout_type, s.sort_order, s.cover_media_id, s.fallback_image_url,
            COALESCE(m.file_path, s.fallback_image_url, '') AS image_url,
            COALESCE(NULLIF(ast.eyebrow, ''), s.eyebrow) AS eyebrow,
            COALESCE(NULLIF(ast.title, ''), s.title) AS title,
            COALESCE(NULLIF(ast.body, ''), s.body) AS body,
            COALESCE(NULLIF(ast.secondary_eyebrow, ''), s.secondary_eyebrow) AS secondary_eyebrow,
            COALESCE(NULLIF(ast.secondary_title, ''), s.secondary_title) AS secondary_title,
            COALESCE(NULLIF(ast.secondary_body, ''), s.secondary_body) AS secondary_body,
            s.highlights_json AS base_highlights_json,
            ast.highlights_json AS tr_highlights_json,
            s.links_json AS base_links_json,
            ast.links_json AS tr_links_json
     FROM about_sections s
     ${trJoin}
     LEFT JOIN media_assets m ON s.cover_media_id = m.id
     WHERE s.status = 'PUBLISHED'
     ORDER BY s.sort_order ASC, s.id ASC`,
    params,
  );

  return rows.map((row) => {
    const trHighlights = normalizeHighlights(row.tr_highlights_json);
    const baseHighlights = normalizeHighlights(row.base_highlights_json);
    const trLinks = normalizeLinks(row.tr_links_json);
    const baseLinks = normalizeLinks(row.base_links_json);

    return {
      id: row.id,
      section_key: row.section_key,
      layout_type: row.layout_type,
      sort_order: row.sort_order,
      eyebrow: row.eyebrow || "",
      title: row.title || "",
      body: row.body || "",
      secondary_eyebrow: row.secondary_eyebrow || "",
      secondary_title: row.secondary_title || "",
      secondary_body: row.secondary_body || "",
      highlights: trHighlights.length > 0 ? trHighlights : baseHighlights,
      links: trLinks.length > 0 ? trLinks : baseLinks,
      image_url: row.image_url || "",
    };
  });
}

async function getAdminAboutSections() {
  await ensureAboutSchemaAndSeed();

  const [rows] = await pool.execute(
    `SELECT s.*,
            COALESCE(m.file_path, s.fallback_image_url, '') AS image_url,
            cu.full_name AS creator_name,
            uu.full_name AS updater_name
     FROM about_sections s
     LEFT JOIN media_assets m ON s.cover_media_id = m.id
     LEFT JOIN users cu ON s.created_by = cu.id
     LEFT JOIN users uu ON s.updated_by = uu.id
     ORDER BY s.sort_order ASC, s.id ASC`,
  );

  const [transRows] = await pool.execute(
    `SELECT * FROM about_section_translations`,
  );

  const transBySection = new Map();
  for (const tr of transRows) {
    const sid = Number(tr.about_section_id);
    if (!transBySection.has(sid)) {
      transBySection.set(sid, {});
    }
    transBySection.get(sid)[tr.lang_code] = {
      eyebrow: tr.eyebrow || "",
      title: tr.title || "",
      body: tr.body || "",
      secondaryEyebrow: tr.secondary_eyebrow || "",
      secondaryTitle: tr.secondary_title || "",
      secondaryBody: tr.secondary_body || "",
      highlights: normalizeHighlights(tr.highlights_json),
      links: normalizeLinks(tr.links_json),
    };
  }

  const emptyTrans = () => ({
    eyebrow: "",
    title: "",
    body: "",
    secondaryEyebrow: "",
    secondaryTitle: "",
    secondaryBody: "",
    highlights: [],
    links: [],
  });

  return rows.map((row) => {
    const trMap = transBySection.get(Number(row.id)) || {};
    return {
      ...row,
      highlights: normalizeHighlights(row.highlights_json),
      links: normalizeLinks(row.links_json),
      translations: {
        am: trMap.am || emptyTrans(),
        hdy: trMap.hdy || emptyTrans(),
      },
    };
  });
}

async function createAboutSection(payload, user, req) {
  await ensureAboutSchemaAndSeed();
  const title = String(payload?.title || "").trim();
  const body = String(payload?.body || "").trim();
  if (!title || !body) {
    throw new AppError("Section title and body content are required.", 400);
  }

  const layoutType = ALLOWED_ABOUT_LAYOUTS.has(payload?.layoutType)
    ? payload.layoutType
    : "IMAGE_RIGHT";
  const status = ALLOWED_ABOUT_STATUSES.has(payload?.status)
    ? payload.status
    : "PUBLISHED";
  const sortOrder = Number.isFinite(Number(payload?.sortOrder))
    ? Number(payload.sortOrder)
    : 10;
  const coverMediaId = parsePositiveInt(payload?.coverMediaId) || null;
  const fallbackImageUrl = String(payload?.fallbackImageUrl || "").trim() || null;
  const highlights = normalizeHighlights(payload?.highlights);
  const links = normalizeLinks(payload?.links);

  const created = await withTransaction(async (conn) => {
    const sectionKey = await generateUniqueSectionKey(conn, payload?.sectionKey || title);
    const [res] = await conn.execute(
      `INSERT INTO about_sections
        (section_key, layout_type, sort_order, eyebrow, title, body,
         secondary_eyebrow, secondary_title, secondary_body,
         highlights_json, links_json, cover_media_id, fallback_image_url,
         status, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sectionKey,
        layoutType,
        sortOrder,
        String(payload?.eyebrow || "").trim() || null,
        title,
        body,
        String(payload?.secondaryEyebrow || "").trim() || null,
        String(payload?.secondaryTitle || "").trim() || null,
        String(payload?.secondaryBody || "").trim() || null,
        highlights.length > 0 ? JSON.stringify(highlights) : null,
        links.length > 0 ? JSON.stringify(links) : null,
        coverMediaId,
        fallbackImageUrl,
        status,
        user.id,
        user.id,
      ],
    );
    await upsertSectionTranslations(conn, res.insertId, payload?.translations);
    return { id: res.insertId, sectionKey };
  });

  await logAudit({
    userId: user.id,
    action: "Created About Section",
    targetType: "ABOUT_SECTION",
    targetId: created.id,
    targetTitle: title,
    details: { layoutType, status },
    req,
  });

  const all = await getAdminAboutSections();
  return all.find((item) => Number(item.id) === Number(created.id)) || created;
}

async function updateAboutSection(rawId, payload, user, req) {
  await ensureAboutSchemaAndSeed();
  const id = parsePositiveInt(rawId);
  if (!id) {
    throw new AppError("Invalid About section ID.", 400);
  }

  const [existingRows] = await pool.execute(
    `SELECT * FROM about_sections WHERE id = ? LIMIT 1`,
    [id],
  );
  if (existingRows.length === 0) {
    throw new AppError("About section not found.", 404);
  }
  const current = existingRows[0];

  const nextTitle =
    payload?.title !== undefined ? String(payload.title).trim() : current.title;
  const nextBody =
    payload?.body !== undefined ? String(payload.body).trim() : current.body;
  if (!nextTitle || !nextBody) {
    throw new AppError("Section title and body content cannot be empty.", 400);
  }

  const nextLayout = ALLOWED_ABOUT_LAYOUTS.has(payload?.layoutType)
    ? payload.layoutType
    : current.layout_type;
  const nextStatus = ALLOWED_ABOUT_STATUSES.has(payload?.status)
    ? payload.status
    : current.status;
  const nextSortOrder =
    payload?.sortOrder !== undefined && Number.isFinite(Number(payload.sortOrder))
      ? Number(payload.sortOrder)
      : current.sort_order;
  const nextCoverId =
    payload?.coverMediaId === null || payload?.coverMediaId === ""
      ? null
      : parsePositiveInt(payload?.coverMediaId) ?? current.cover_media_id;
  const nextFallbackUrl =
    payload?.fallbackImageUrl !== undefined
      ? String(payload.fallbackImageUrl || "").trim() || null
      : current.fallback_image_url;
  const nextHighlights =
    payload?.highlights !== undefined
      ? normalizeHighlights(payload.highlights)
      : normalizeHighlights(current.highlights_json);
  const nextLinks =
    payload?.links !== undefined
      ? normalizeLinks(payload.links)
      : normalizeLinks(current.links_json);

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE about_sections
       SET layout_type = ?,
           sort_order = ?,
           eyebrow = ?,
           title = ?,
           body = ?,
           secondary_eyebrow = ?,
           secondary_title = ?,
           secondary_body = ?,
           highlights_json = ?,
           links_json = ?,
           cover_media_id = ?,
           fallback_image_url = ?,
           status = ?,
           updated_by = ?
       WHERE id = ?`,
      [
        nextLayout,
        nextSortOrder,
        payload?.eyebrow !== undefined
          ? String(payload.eyebrow || "").trim() || null
          : current.eyebrow,
        nextTitle,
        nextBody,
        payload?.secondaryEyebrow !== undefined
          ? String(payload.secondaryEyebrow || "").trim() || null
          : current.secondary_eyebrow,
        payload?.secondaryTitle !== undefined
          ? String(payload.secondaryTitle || "").trim() || null
          : current.secondary_title,
        payload?.secondaryBody !== undefined
          ? String(payload.secondaryBody || "").trim() || null
          : current.secondary_body,
        nextHighlights.length > 0 ? JSON.stringify(nextHighlights) : null,
        nextLinks.length > 0 ? JSON.stringify(nextLinks) : null,
        nextCoverId,
        nextFallbackUrl,
        nextStatus,
        user.id,
        id,
      ],
    );
    await upsertSectionTranslations(conn, id, payload?.translations);
  });

  await logAudit({
    userId: user.id,
    action: "Updated About Section",
    targetType: "ABOUT_SECTION",
    targetId: id,
    targetTitle: nextTitle,
    details: { layoutType: nextLayout, status: nextStatus },
    req,
  });

  const all = await getAdminAboutSections();
  return all.find((item) => Number(item.id) === Number(id));
}

async function deleteAboutSection(rawId, user, req) {
  await ensureAboutSchemaAndSeed();
  const id = parsePositiveInt(rawId);
  if (!id) {
    throw new AppError("Invalid About section ID.", 400);
  }
  const [rows] = await pool.execute(
    `SELECT id, title FROM about_sections WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) {
    throw new AppError("About section not found.", 404);
  }
  await pool.execute(`DELETE FROM about_sections WHERE id = ?`, [id]);

  await logAudit({
    userId: user.id,
    action: "Deleted About Section",
    targetType: "ABOUT_SECTION",
    targetId: id,
    targetTitle: rows[0].title,
    req,
  });

  return { message: "About section deleted successfully." };
}

module.exports = {
  ensureAboutSchemaAndSeed,
  getPublicAboutSections,
  getAdminAboutSections,
  createAboutSection,
  updateAboutSection,
  deleteAboutSection,
};
