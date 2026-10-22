import { normalizeName } from "../normalize/arabic"

/**
 * Egypt geography taxonomy: 27 governorates plus major cities/districts for
 * the launch regions (Cairo, Giza, Alexandria). Keys are stable ASCII slugs.
 * `aliases` include Arabic spelling variants and English names.
 */
export interface GeoNode {
  key: string
  ar: string
  en: string
  aliases?: string[]
}

export interface Governorate extends GeoNode {
  cities: (GeoNode & { districts?: GeoNode[] })[]
}

export const GOVERNORATES: Governorate[] = [
  {
    key: "cairo", ar: "القاهرة", en: "Cairo", aliases: ["القاهره", "cairo governorate"],
    cities: [
      {
        key: "cairo-city", ar: "القاهرة", en: "Cairo",
        districts: [
          { key: "nasr-city", ar: "مدينة نصر", en: "Nasr City", aliases: ["مدينه نصر"] },
          { key: "heliopolis", ar: "مصر الجديدة", en: "Heliopolis", aliases: ["مصر الجديده", "masr el gedida"] },
          { key: "maadi", ar: "المعادي", en: "Maadi", aliases: ["معادي"] },
          { key: "downtown", ar: "وسط البلد", en: "Downtown", aliases: ["وسط القاهرة", "wust el balad"] },
          { key: "zamalek", ar: "الزمالك", en: "Zamalek" },
          { key: "shubra", ar: "شبرا", en: "Shubra" },
          { key: "ain-shams", ar: "عين شمس", en: "Ain Shams" },
          { key: "el-marg", ar: "المرج", en: "El Marg" },
          { key: "helwan", ar: "حلوان", en: "Helwan" },
          { key: "mokattam", ar: "المقطم", en: "Mokattam" },
          { key: "abbasia", ar: "العباسية", en: "Abbasia", aliases: ["العباسيه"] },
          { key: "el-sayeda-zeinab", ar: "السيدة زينب", en: "El Sayeda Zeinab" },
        ],
      },
      {
        key: "new-cairo", ar: "القاهرة الجديدة", en: "New Cairo", aliases: ["التجمع", "التجمع الخامس", "fifth settlement", "tagamoa"],
        districts: [
          { key: "fifth-settlement", ar: "التجمع الخامس", en: "Fifth Settlement" },
          { key: "first-settlement", ar: "التجمع الأول", en: "First Settlement" },
          { key: "rehab", ar: "الرحاب", en: "Al Rehab", aliases: ["مدينة الرحاب"] },
          { key: "madinaty", ar: "مدينتي", en: "Madinaty" },
        ],
      },
      { key: "shorouk", ar: "الشروق", en: "El Shorouk", aliases: ["مدينة الشروق"] },
      { key: "badr", ar: "بدر", en: "Badr City", aliases: ["مدينة بدر"] },
      { key: "new-capital", ar: "العاصمة الإدارية", en: "New Administrative Capital", aliases: ["العاصمه الاداريه"] },
      { key: "obour", ar: "العبور", en: "El Obour", aliases: ["مدينة العبور"] },
      { key: "15-may", ar: "15 مايو", en: "15th of May" },
    ],
  },
  {
    key: "giza", ar: "الجيزة", en: "Giza", aliases: ["الجيزه", "gizeh"],
    cities: [
      {
        key: "giza-city", ar: "الجيزة", en: "Giza",
        districts: [
          { key: "dokki", ar: "الدقي", en: "Dokki" },
          { key: "mohandessin", ar: "المهندسين", en: "Mohandessin", aliases: ["mohandeseen"] },
          { key: "agouza", ar: "العجوزة", en: "Agouza" },
          { key: "haram", ar: "الهرم", en: "Haram", aliases: ["al haram"] },
          { key: "faisal", ar: "فيصل", en: "Faisal" },
          { key: "imbaba", ar: "إمبابة", en: "Imbaba" },
          { key: "boulaq-dakrour", ar: "بولاق الدكرور", en: "Boulaq El Dakrour" },
        ],
      },
      { key: "6th-october", ar: "6 أكتوبر", en: "6th of October", aliases: ["السادس من أكتوبر", "اكتوبر", "october"] },
      { key: "sheikh-zayed", ar: "الشيخ زايد", en: "Sheikh Zayed", aliases: ["زايد"] },
      { key: "hadayek-october", ar: "حدائق أكتوبر", en: "Hadayek October" },
      { key: "badrashin", ar: "البدرشين", en: "Badrashin" },
      { key: "hawamdeya", ar: "الحوامدية", en: "Hawamdeya" },
    ],
  },
  {
    key: "alexandria", ar: "الإسكندرية", en: "Alexandria", aliases: ["اسكندرية", "الاسكندريه", "alex", "eskendereya"],
    cities: [
      {
        key: "alexandria-city", ar: "الإسكندرية", en: "Alexandria",
        districts: [
          { key: "smouha", ar: "سموحة", en: "Smouha" },
          { key: "sidi-gaber", ar: "سيدي جابر", en: "Sidi Gaber" },
          { key: "miami", ar: "ميامي", en: "Miami" },
          { key: "montaza", ar: "المنتزه", en: "Montaza" },
          { key: "sporting", ar: "سبورتنج", en: "Sporting" },
          { key: "stanley", ar: "ستانلي", en: "Stanley" },
          { key: "mandara", ar: "المندرة", en: "Mandara" },
          { key: "agami", ar: "العجمي", en: "Agami" },
          { key: "moharam-bek", ar: "محرم بك", en: "Moharam Bek" },
          { key: "el-manshia", ar: "المنشية", en: "El Manshia" },
        ],
      },
      { key: "borg-el-arab", ar: "برج العرب", en: "Borg El Arab" },
      { key: "new-borg-el-arab", ar: "برج العرب الجديدة", en: "New Borg El Arab" },
    ],
  },
  { key: "qalyubia", ar: "القليوبية", en: "Qalyubia", aliases: ["القليوبيه"], cities: [
    { key: "banha", ar: "بنها", en: "Banha" }, { key: "shubra-el-kheima", ar: "شبرا الخيمة", en: "Shubra El Kheima" }, { key: "qalyub", ar: "قليوب", en: "Qalyub" },
  ] },
  { key: "sharqia", ar: "الشرقية", en: "Sharqia", aliases: ["الشرقيه"], cities: [
    { key: "zagazig", ar: "الزقازيق", en: "Zagazig" }, { key: "10th-of-ramadan", ar: "العاشر من رمضان", en: "10th of Ramadan", aliases: ["العاشر"] },
  ] },
  { key: "dakahlia", ar: "الدقهلية", en: "Dakahlia", aliases: ["الدقهليه"], cities: [{ key: "mansoura", ar: "المنصورة", en: "Mansoura" }] },
  { key: "gharbia", ar: "الغربية", en: "Gharbia", aliases: ["الغربيه"], cities: [
    { key: "tanta", ar: "طنطا", en: "Tanta" }, { key: "mahalla", ar: "المحلة الكبرى", en: "El Mahalla El Kubra", aliases: ["المحله"] },
  ] },
  { key: "monufia", ar: "المنوفية", en: "Monufia", aliases: ["المنوفيه"], cities: [
    { key: "shebin-el-kom", ar: "شبين الكوم", en: "Shebin El Kom" }, { key: "sadat-city", ar: "مدينة السادات", en: "Sadat City" },
  ] },
  { key: "beheira", ar: "البحيرة", en: "Beheira", aliases: ["البحيره"], cities: [{ key: "damanhour", ar: "دمنهور", en: "Damanhour" }] },
  { key: "kafr-el-sheikh", ar: "كفر الشيخ", en: "Kafr El Sheikh", cities: [{ key: "kafr-el-sheikh-city", ar: "كفر الشيخ", en: "Kafr El Sheikh" }] },
  { key: "damietta", ar: "دمياط", en: "Damietta", cities: [
    { key: "damietta-city", ar: "دمياط", en: "Damietta" }, { key: "new-damietta", ar: "دمياط الجديدة", en: "New Damietta" },
  ] },
  { key: "port-said", ar: "بورسعيد", en: "Port Said", aliases: ["بور سعيد"], cities: [{ key: "port-said-city", ar: "بورسعيد", en: "Port Said" }] },
  { key: "ismailia", ar: "الإسماعيلية", en: "Ismailia", aliases: ["الاسماعيليه"], cities: [{ key: "ismailia-city", ar: "الإسماعيلية", en: "Ismailia" }] },
  { key: "suez", ar: "السويس", en: "Suez", cities: [{ key: "suez-city", ar: "السويس", en: "Suez" }] },
  { key: "faiyum", ar: "الفيوم", en: "Faiyum", aliases: ["fayoum"], cities: [{ key: "faiyum-city", ar: "الفيوم", en: "Faiyum" }] },
  { key: "beni-suef", ar: "بني سويف", en: "Beni Suef", cities: [{ key: "beni-suef-city", ar: "بني سويف", en: "Beni Suef" }] },
  { key: "minya", ar: "المنيا", en: "Minya", cities: [{ key: "minya-city", ar: "المنيا", en: "Minya" }] },
  { key: "asyut", ar: "أسيوط", en: "Asyut", aliases: ["assiut"], cities: [{ key: "asyut-city", ar: "أسيوط", en: "Asyut" }] },
  { key: "sohag", ar: "سوهاج", en: "Sohag", cities: [{ key: "sohag-city", ar: "سوهاج", en: "Sohag" }] },
  { key: "qena", ar: "قنا", en: "Qena", cities: [{ key: "qena-city", ar: "قنا", en: "Qena" }] },
  { key: "luxor", ar: "الأقصر", en: "Luxor", cities: [{ key: "luxor-city", ar: "الأقصر", en: "Luxor" }] },
  { key: "aswan", ar: "أسوان", en: "Aswan", cities: [{ key: "aswan-city", ar: "أسوان", en: "Aswan" }] },
  { key: "red-sea", ar: "البحر الأحمر", en: "Red Sea", cities: [{ key: "hurghada", ar: "الغردقة", en: "Hurghada" }] },
  { key: "south-sinai", ar: "جنوب سيناء", en: "South Sinai", cities: [{ key: "sharm-el-sheikh", ar: "شرم الشيخ", en: "Sharm El Sheikh" }] },
  { key: "north-sinai", ar: "شمال سيناء", en: "North Sinai", cities: [{ key: "arish", ar: "العريش", en: "Arish" }] },
  { key: "matrouh", ar: "مطروح", en: "Matrouh", cities: [{ key: "marsa-matrouh", ar: "مرسى مطروح", en: "Marsa Matrouh" }] },
  { key: "new-valley", ar: "الوادي الجديد", en: "New Valley", cities: [{ key: "kharga", ar: "الخارجة", en: "Kharga" }] },
]

export function getGovernorate(key: string | null | undefined) {
  return GOVERNORATES.find((g) => g.key === key) ?? null
}

export function getCity(govKey: string | null | undefined, cityKey: string | null | undefined) {
  return getGovernorate(govKey)?.cities.find((c) => c.key === cityKey) ?? null
}

export function getDistrict(govKey?: string | null, cityKey?: string | null, districtKey?: string | null) {
  return getCity(govKey, cityKey)?.districts?.find((d) => d.key === districtKey) ?? null
}

function names(n: GeoNode) {
  return [n.ar, n.en, ...(n.aliases ?? [])].map(normalizeName)
}

export interface ResolvedGeo {
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
}

/**
 * Resolve free-text address/location into taxonomy keys. Longest/most
 * specific match wins; returns nulls when nothing matches (never guesses).
 */
export function resolveGeoFromText(text: string | null | undefined): ResolvedGeo {
  const out: ResolvedGeo = { governorateKey: null, cityKey: null, districtKey: null }
  if (!text) return out
  const hay = ` ${normalizeName(text)} `
  const has = (n: GeoNode) => names(n).some((v) => v && hay.includes(` ${v} `))
  for (const g of GOVERNORATES) {
    for (const c of g.cities) {
      for (const d of c.districts ?? []) {
        if (has(d)) return { governorateKey: g.key, cityKey: c.key, districtKey: d.key }
      }
    }
  }
  for (const g of GOVERNORATES) {
    for (const c of g.cities) {
      // Skip cities that share the governorate name; handled below.
      if (normalizeName(c.ar) === normalizeName(g.ar)) continue
      if (has(c)) return { governorateKey: g.key, cityKey: c.key, districtKey: null }
    }
  }
  for (const g of GOVERNORATES) {
    if (has(g)) return { governorateKey: g.key, cityKey: null, districtKey: null }
  }
  return out
}

export function geoLabel(g: ResolvedGeo): string {
  const gov = getGovernorate(g.governorateKey)
  const city = getCity(g.governorateKey, g.cityKey)
  const dist = getDistrict(g.governorateKey, g.cityKey, g.districtKey)
  return [dist?.ar, city && city.ar !== gov?.ar ? city.ar : null, gov?.ar].filter(Boolean).join("، ")
}

export function geoQueryText(g: ResolvedGeo, lang: "ar" | "en"): string {
  const gov = getGovernorate(g.governorateKey)
  const city = getCity(g.governorateKey, g.cityKey)
  const dist = getDistrict(g.governorateKey, g.cityKey, g.districtKey)
  const parts = [dist?.[lang], city && city[lang] !== gov?.[lang] ? city[lang] : null, gov?.[lang]]
  return [...parts.filter(Boolean), lang === "ar" ? "مصر" : "Egypt"].join(", ")
}
