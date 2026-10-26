import { normalizeName } from "../normalize/arabic"
import { EXTRA_KEYWORDS } from "./keywords"

/**
 * Business category taxonomy: groups (like "Food & drink") with business
 * types under them, each with Arabic/English synonyms. `providerTerms` are
 * the default search phrases sent to discovery providers (EN + AR);
 * `keywords` are extra Google Maps search phrases offered as suggestions.
 *
 * Keys are stored on jobs, profiles and businesses — never rename or remove one.
 */
export interface CategoryGroup {
  key: string
  ar: string
  en: string
}

export interface Category {
  key: string
  ar: string
  en: string
  synonyms: string[]
  providerTerms: { ar: string; en: string }
  group: string
  /** A narrower type of this broader one (e.g. fast food → restaurants). */
  parent?: string
  keywords: string[]
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  { key: "food", ar: "أكل ومشروبات", en: "Food & drink" },
  { key: "retail", ar: "محلات وتجارة", en: "Shopping & retail" },
  { key: "health", ar: "صحة وطب", en: "Health & medical" },
  { key: "beauty", ar: "تجميل وعناية شخصية", en: "Beauty & personal care" },
  { key: "fitness", ar: "رياضة ولياقة", en: "Sports & fitness" },
  { key: "education", ar: "تعليم وتدريب", en: "Education & training" },
  { key: "professional", ar: "خدمات مهنية واستشارات", en: "Professional services" },
  { key: "tech", ar: "تكنولوجيا واتصالات", en: "Technology & IT" },
  { key: "marketing", ar: "تسويق وإعلام وتصميم", en: "Marketing, media & design" },
  { key: "realestate", ar: "عقارات ومقاولات وتشطيبات", en: "Real estate & construction" },
  { key: "industry", ar: "مصانع وجملة", en: "Manufacturing & wholesale" },
  { key: "auto", ar: "عربيات وموتوسيكلات", en: "Automotive" },
  { key: "transport", ar: "شحن ونقل", en: "Logistics & transport" },
  { key: "travel", ar: "سياحة وفنادق", en: "Travel & hospitality" },
  { key: "events", ar: "مناسبات وترفيه", en: "Events & entertainment" },
  { key: "home", ar: "خدمات وصيانة منزلية", en: "Home services" },
  { key: "finance", ar: "بنوك وتأمين وتمويل", en: "Finance & insurance" },
  { key: "agriculture", ar: "زراعة وحيوانات", en: "Agriculture & animals" },
  { key: "community", ar: "جمعيات وجهات", en: "Organizations & community" },
]

type Row = [key: string, ar: string, en: string, terms: [ar: string, en: string], synonyms: string[], keywords: string[], parent?: string]

const group = (g: string, rows: Row[]): Category[] =>
  rows.map(([key, ar, en, [tAr, tEn], synonyms, keywords, parent]) => ({ key, ar, en, synonyms, providerTerms: { ar: tAr, en: tEn }, group: g, ...(parent ? { parent } : {}), keywords }))

export const CATEGORIES: Category[] = [
  ...group("food", [
    ["restaurants", "مطاعم", "Restaurants", ["مطعم", "restaurant"], ["مطعم", "اكل", "restaurant", "food", "فود"], ["مطاعم", "مطعم مأكولات شرقية", "مطعم عائلي"]],
    ["cafes", "كافيهات", "Cafes", ["كافيه", "cafe"], ["كافيه", "قهوة", "كافية", "cafe", "coffee shop"], ["coffee shop", "قهوة", "كافيه ومطعم"]],
    ["fast-food", "مطاعم وجبات سريعة", "Fast food", ["مطعم وجبات سريعة", "fast food restaurant"], ["وجبات سريعة", "fast food", "برجر", "burger"], ["برجر", "فرايد تشيكن", "شاورما"], "restaurants"],
    ["grills", "مطاعم مشويات وكباب", "Grills & kebab", ["مطعم مشويات", "grill restaurant"], ["مشويات", "كباب", "كبابجي", "grill", "kebab"], ["كبابجي", "مشويات", "حواوشي"], "restaurants"],
    ["seafood-restaurants", "مطاعم أسماك", "Seafood restaurants", ["مطعم أسماك", "seafood restaurant"], ["مطعم سمك", "اسماك", "seafood"], ["مطعم سمك", "مأكولات بحرية"], "restaurants"],
    ["pizza", "مطاعم بيتزا وفطير", "Pizza & pies", ["مطعم بيتزا", "pizza restaurant"], ["بيتزا", "فطاطري", "pizza"], ["بيتزا", "فطاطري", "فطير مشلتت"], "restaurants"],
    ["foul-koshary", "فول وطعمية وكشري", "Foul, falafel & koshary", ["مطعم فول وطعمية", "falafel restaurant"], ["فول وطعمية", "كشري", "koshary", "falafel"], ["كشري", "فول وطعمية"], "restaurants"],
    ["bakeries", "مخابز وأفران", "Bakeries", ["مخبز", "bakery"], ["مخبز", "فرن عيش", "مخبوزات", "bakery"], ["فرن عيش", "فرن أفرنجي", "مخبوزات"]],
    ["pastry-shops", "محلات حلويات", "Pastry & dessert shops", ["محل حلويات", "dessert shop"], ["حلواني", "حلويات", "جاتوه", "pastry", "dessert", "cake shop"], ["حلواني", "حلويات شرقية", "جاتوه وتورت"]],
    ["juice-shops", "محلات عصير", "Juice shops", ["محل عصير", "juice shop"], ["عصير", "عصاير", "juice"], ["عصاير فريش", "كوكتيل فواكه"]],
    ["catering", "كيترنج وتجهيز ولائم", "Catering", ["كيترنج", "catering"], ["كاترينج", "تموين", "catering"], ["تجهيز ولائم", "تموين حفلات", "بوفيه مفتوح"]],
    ["home-kitchens", "مطابخ وأكل بيتي", "Home & cloud kitchens", ["أكل بيتي", "home food"], ["اكل بيتي", "cloud kitchen"], ["أكل بيتي", "مطبخ مركزي", "أكل دايت"]],
    ["butchers", "جزارة ولحوم", "Butchers", ["جزارة", "butcher shop"], ["جزار", "جزارة", "لحوم", "butcher"], ["جزار", "لحوم بلدي"]],
    ["poultry-shops", "محلات فراخ وطيور", "Poultry shops", ["محل فراخ", "poultry shop"], ["فراخ", "دواجن", "poultry"], ["فراخ بلدي", "طيور"]],
    ["roasteries", "محامص وبن ومكسرات", "Roasteries & nuts", ["محمصة", "coffee roaster"], ["محمصة", "مكسرات", "roastery"], ["محمصة بن", "مكسرات", "عطارة"]],
  ]),
  ...group("retail", [
    ["supermarkets", "سوبر ماركت", "Supermarkets", ["سوبر ماركت", "supermarket"], ["ماركت", "هايبر", "supermarket", "grocery"], ["هايبر ماركت", "ماركت", "بقالة"]],
    ["groceries", "بقالة", "Grocery stores", ["بقالة", "grocery store"], ["بقال", "بقالة", "grocery store"], ["بقالة", "منتجات ألبان"], "supermarkets"],
    ["clothing-stores", "محلات ملابس", "Clothing stores", ["محل ملابس", "clothing store"], ["ملابس", "هدوم", "بوتيك", "clothing", "fashion", "boutique"], ["بوتيك", "ملابس حريمي", "ملابس رجالي", "ملابس أطفال"]],
    ["shoe-stores", "أحذية وشنط", "Shoes & bags", ["محل أحذية", "shoe store"], ["احذية", "جزم", "شنط", "shoes"], ["أحذية", "شنط حريمي"]],
    ["jewelry", "ذهب ومجوهرات", "Jewelry", ["محل ذهب", "jewelry store"], ["ذهب", "صاغة", "صايغ", "مجوهرات", "jewelry", "jeweler"], ["صايغ", "مجوهرات", "فضة"]],
    ["electronics-stores", "محلات إلكترونيات", "Electronics stores", ["محل إلكترونيات", "electronics store"], ["الكترونيات", "electronics"], ["إلكترونيات", "سماعات", "شاشات"]],
    ["mobile-shops", "محلات موبايلات", "Mobile phone shops", ["محل موبايلات", "mobile phone store"], ["موبايل", "موبايلات", "mobile shop", "cell phone store"], ["موبايلات", "إكسسوارات موبايل", "صيانة موبايلات"]],
    ["computer-shops", "كمبيوتر ولاب توب", "Computer shops", ["محل كمبيوتر", "computer store"], ["كمبيوتر", "لاب توب", "computer shop", "laptop"], ["لاب توب", "كمبيوتر", "طابعات"]],
    ["home-appliances", "أجهزة منزلية", "Home appliances", ["معرض أجهزة كهربائية", "home appliance store"], ["اجهزة منزلية", "اجهزة كهربائية", "appliances"], ["أجهزة كهربائية", "تكييفات", "غسالات وتلاجات"]],
    ["furniture-stores", "معارض أثاث", "Furniture stores", ["معرض أثاث", "furniture store"], ["اثاث", "موبيليا", "furniture"], ["موبيليا", "أثاث مكتبي", "غرف نوم"]],
    ["home-decor", "مفروشات وديكور منزلي", "Home decor & furnishings", ["محل مفروشات", "home decor store"], ["مفروشات", "ديكور منزلي", "ستاير", "home decor", "curtains"], ["مفروشات", "ستاير", "سجاد", "إكسسوارات ديكور"]],
    ["bookstores", "مكتبات وأدوات مكتبية", "Bookstores & stationery", ["مكتبة", "bookstore"], ["مكتبة", "ادوات مكتبية", "stationery", "bookstore"], ["أدوات مكتبية", "أدوات مدرسية", "كتب"]],
    ["toy-stores", "لعب ومستلزمات أطفال", "Toys & baby stores", ["محل لعب أطفال", "toy store"], ["لعب اطفال", "مستلزمات اطفال", "toys"], ["لعب أطفال", "مستلزمات بيبي"]],
    ["perfume-shops", "محلات عطور", "Perfume shops", ["محل عطور", "perfume shop"], ["عطور", "برفانات", "perfume"], ["عطور", "بخور", "برفانات"]],
    ["cosmetics-stores", "مستحضرات تجميل", "Cosmetics stores", ["محل مستحضرات تجميل", "cosmetics store"], ["مستحضرات تجميل", "ميكب", "cosmetics", "makeup store"], ["ميكب", "عناية بالبشرة"]],
    ["optical-shops", "محلات نظارات", "Optical shops", ["محل نظارات", "optician"], ["نظارات", "بصريات", "optician", "optical"], ["نظارات طبية", "نظارات شمس", "عدسات"]],
    ["hardware-stores", "عدد وأدوات وخردوات", "Hardware stores", ["محل عدد وأدوات", "hardware store"], ["عدد وادوات", "خردوات", "hardware"], ["خردوات", "أدوات كهربائية", "عدد يدوية"]],
    ["paint-stores", "بويات ودهانات", "Paint stores", ["محل بويات", "paint store"], ["بويات", "دهانات", "paint"], ["دهانات", "بويات"]],
    ["flower-shops", "محلات ورد", "Florists", ["محل ورد", "florist"], ["زهور", "بوكيهات", "florist"], ["بوكيهات ورد", "ورد طبيعي"]],
    ["gift-shops", "هدايا وإكسسوارات", "Gift shops", ["محل هدايا", "gift shop"], ["هدايا", "gifts"], ["هدايا", "تغليف هدايا", "إكسسوارات"]],
    ["sports-stores", "أدوات وملابس رياضية", "Sporting goods", ["محل أدوات رياضية", "sporting goods store"], ["ادوات رياضية", "sportswear"], ["ملابس رياضية", "أجهزة رياضية"]],
    ["malls", "مولات ومراكز تجارية", "Shopping malls", ["مول", "shopping mall"], ["مول", "مركز تجاري", "mall"], ["مول تجاري", "سنتر تجاري"]],
  ]),
  ...group("health", [
    ["clinics", "عيادات", "Clinics", ["عيادة", "clinic"], ["عيادة", "clinic", "دكتور", "medical center", "مركز طبي"], ["مركز طبي", "مجمع عيادات", "عيادة خاصة"]],
    ["dental-clinics", "عيادات أسنان", "Dental clinics", ["عيادة أسنان", "dental clinic"], ["اسنان", "عيادة اسنان", "dentist", "dental", "dental clinic"], ["دكتور أسنان", "تقويم أسنان", "زراعة أسنان"], "clinics"],
    ["eye-clinics", "عيادات ومراكز عيون", "Eye clinics", ["مركز عيون", "eye clinic"], ["عيون", "رمد", "ophthalmologist", "eye clinic"], ["دكتور عيون", "ليزك"], "clinics"],
    ["dermatology", "جلدية وتجميل وليزر", "Dermatology & laser", ["عيادة جلدية", "dermatology clinic"], ["جلدية", "dermatologist", "تجميل وليزر"], ["جلدية وتجميل", "ليزر إزالة شعر", "فيلر وبوتوكس"], "clinics"],
    ["pediatric-clinics", "عيادات أطفال", "Pediatric clinics", ["عيادة أطفال", "pediatric clinic"], ["دكتور اطفال", "pediatrician"], ["دكتور أطفال", "حديثي الولادة"], "clinics"],
    ["obgyn", "نسا وتوليد", "OB-GYN", ["عيادة نساء وتوليد", "gynecologist"], ["نسا وتوليد", "نساء وتوليد", "gynecology"], ["نسا وتوليد", "حقن مجهري"], "clinics"],
    ["physiotherapy", "علاج طبيعي", "Physiotherapy", ["مركز علاج طبيعي", "physiotherapy center"], ["علاج طبيعي", "physiotherapy", "physical therapy"], ["علاج طبيعي", "تأهيل حركي"], "clinics"],
    ["psychology", "طب نفسي", "Psychiatry & therapy", ["عيادة نفسية", "psychiatrist"], ["طب نفسي", "عيادة نفسية", "psychologist", "psychiatrist"], ["دكتور نفسي", "علاج إدمان"], "clinics"],
    ["nutrition", "تغذية وتخسيس", "Nutrition clinics", ["عيادة تغذية", "nutritionist"], ["تغذية علاجية", "تخسيس", "nutritionist", "dietitian"], ["تخسيس", "دايت"], "clinics"],
    ["hospitals", "مستشفيات", "Hospitals", ["مستشفى", "hospital"], ["مستشفى", "مستشفي", "hospital"], ["مستشفى خاص", "مستشفى تخصصي"]],
    ["labs", "معامل تحاليل", "Medical labs", ["معمل تحاليل", "medical laboratory"], ["تحاليل", "معمل تحاليل", "medical lab", "laboratory"], ["تحاليل طبية", "معمل تحاليل"]],
    ["radiology", "مراكز أشعة", "Radiology centers", ["مركز أشعة", "radiology center"], ["اشعة", "radiology", "x-ray"], ["أشعة", "رنين مغناطيسي", "أشعة مقطعية"]],
    ["pharmacies", "صيدليات", "Pharmacies", ["صيدلية", "pharmacy"], ["صيدلية", "pharmacy"], ["صيدلية ٢٤ ساعة", "drugstore"]],
    ["medical-supplies", "مستلزمات وأجهزة طبية", "Medical supplies", ["مستلزمات طبية", "medical supply store"], ["مستلزمات طبية", "اجهزة طبية", "medical equipment"], ["أجهزة طبية", "مستلزمات طبية"]],
    ["home-care", "تمريض ورعاية منزلية", "Home nursing & elderly care", ["تمريض منزلي", "home care"], ["تمريض منزلي", "رعاية مسنين", "دار مسنين", "home nursing"], ["رعاية مسنين", "دار مسنين"]],
  ]),
  ...group("beauty", [
    ["beauty-salons", "صالونات تجميل", "Beauty salons", ["صالون تجميل", "beauty salon"], ["كوافير", "بيوتي", "salon", "beauty center", "spa"], ["كوافير حريمي", "بيوتي سنتر", "ميكب أرتيست"]],
    ["barbershops", "حلاقين وصالونات رجالي", "Barbershops", ["حلاق", "barber shop"], ["حلاق", "كوافير رجالي", "barber"], ["حلاق رجالي", "باربر شوب"]],
    ["spas", "سبا ومساج", "Spas & massage", ["سبا", "spa center"], ["مساج", "spa center", "massage"], ["مساج", "حمام مغربي"], "beauty-salons"],
    ["nail-salons", "مانيكير وباديكير", "Nail salons", ["صالون أظافر", "nail salon"], ["مانيكير", "باديكير", "nail salon"], ["مانيكير وباديكير", "نيل آرت"], "beauty-salons"],
    ["tailors", "ترزية وتفصيل", "Tailors", ["ترزي", "tailor"], ["ترزي", "خياط", "تفصيل", "tailor"], ["ترزي رجالي", "تفصيل فساتين"]],
    ["laundries", "مغاسل ودراي كلين", "Laundry & dry cleaning", ["مغسلة", "laundry"], ["مغسلة", "دراي كلين", "مكوجي", "laundry", "dry cleaning"], ["دراي كلين", "مكوجي"]],
    ["bridal", "فساتين زفاف وسواريه", "Bridal & evening wear", ["فساتين زفاف", "bridal shop"], ["فساتين فرح", "سواريه", "bridal", "wedding dress"], ["فساتين سواريه", "فساتين فرح", "تأجير فساتين"]],
  ]),
  ...group("fitness", [
    ["gyms", "جيمات", "Gyms", ["جيم", "gym"], ["جيم", "gym", "fitness", "نادي رياضي"], ["جيم", "فيتنس", "نادي صحي"]],
    ["yoga", "يوجا وبيلاتس", "Yoga & pilates", ["يوجا", "yoga studio"], ["يوجا", "بيلاتس", "yoga", "pilates"], ["يوجا", "زومبا"], "gyms"],
    ["sports-clubs", "نوادي", "Sports & social clubs", ["نادي", "sports club"], ["نادي اجتماعي", "sports club", "social club"], ["نادي رياضي", "نادي اجتماعي"]],
    ["sports-academies", "أكاديميات رياضية", "Sports academies", ["أكاديمية رياضية", "sports academy"], ["اكاديمية كرة", "sports academy", "football academy"], ["أكاديمية كرة قدم", "تنس", "جمباز"]],
    ["martial-arts", "فنون قتالية", "Martial arts", ["أكاديمية كاراتيه", "martial arts school"], ["كاراتيه", "كونغ فو", "تايكوندو", "martial arts"], ["كاراتيه", "كيك بوكسينج", "جودو"]],
    ["swimming", "سباحة وحمامات سباحة", "Swimming", ["أكاديمية سباحة", "swimming academy"], ["سباحة", "حمام سباحة", "swimming pool"], ["تعليم سباحة", "حمام سباحة"]],
    ["football-fields", "ملاعب كورة", "Football pitches", ["ملعب كرة", "football field"], ["ملعب خماسي", "ملاعب", "football pitch"], ["ملعب خماسي", "نجيل صناعي"]],
  ]),
  ...group("education", [
    ["schools", "مدارس", "Schools", ["مدرسة", "school"], ["مدرسة", "school", "international school"], ["مدرسة خاصة", "مدرسة دولية", "مدرسة لغات"]],
    ["nurseries", "حضانات", "Nurseries & preschools", ["حضانة", "nursery"], ["حضانة", "kindergarten", "preschool"], ["حضانة أطفال", "كي جي"]],
    ["universities", "جامعات ومعاهد", "Universities & institutes", ["جامعة", "university"], ["جامعة", "معهد عالي", "university", "college"], ["جامعة خاصة", "معهد"]],
    ["training-centers", "مراكز تدريب", "Training centers", ["مركز تدريب", "training center"], ["كورسات", "سنتر", "training center", "academy", "اكاديمية"], ["سنتر تعليمي", "كورسات", "أكاديمية"]],
    ["language-centers", "مراكز لغات", "Language centers", ["مركز لغات", "language school"], ["كورسات انجليزي", "language center", "english course"], ["كورسات إنجليزي", "تعليم لغات"], "training-centers"],
    ["tutoring-centers", "سناتر دروس", "Tutoring centers", ["سنتر دروس", "tutoring center"], ["دروس خصوصية", "سنتر دروس", "tutoring"], ["سنتر ثانوية عامة", "دروس خصوصية"], "training-centers"],
    ["coding-academies", "أكاديميات برمجة", "Coding academies", ["أكاديمية برمجة", "coding school"], ["تعليم برمجة", "coding school", "coding academy"], ["كورسات برمجة", "روبوتكس"], "training-centers"],
    ["arts-music", "فنون وموسيقى وباليه", "Arts & music schools", ["مركز تعليم موسيقى", "music school"], ["تعليم موسيقى", "باليه", "music school", "art school"], ["تعليم موسيقى", "باليه", "رسم"], "training-centers"],
    ["driving-schools", "تعليم قيادة", "Driving schools", ["تعليم قيادة", "driving school"], ["تعليم سواقة", "driving school"], ["تعليم سواقة"]],
  ]),
  ...group("professional", [
    ["law-firms", "مكاتب محاماة", "Law firms", ["مكتب محاماة", "law firm"], ["محامي", "محاماة", "law firm", "lawyer"], ["محامي", "استشارات قانونية"]],
    ["accounting-firms", "مكاتب محاسبة", "Accounting firms", ["مكتب محاسبة", "accounting firm"], ["محاسب", "محاسبة", "accounting", "audit"], ["محاسب قانوني", "مراجعة حسابات", "ضرائب"]],
    ["consulting", "استشارات إدارية", "Consulting firms", ["شركة استشارات", "consulting firm"], ["استشارات", "consulting", "consultancy"], ["استشارات إدارية", "دراسات جدوى"]],
    ["recruitment", "توظيف وموارد بشرية", "Recruitment & HR", ["شركة توظيف", "recruitment agency"], ["توظيف", "موارد بشرية", "recruitment", "staffing"], ["مكتب توظيف", "موارد بشرية"]],
    ["translation", "مكاتب ترجمة", "Translation offices", ["مكتب ترجمة", "translation office"], ["ترجمة", "ترجمة معتمدة", "translation"], ["ترجمة معتمدة"]],
    ["engineering-offices", "مكاتب هندسية", "Engineering & architecture", ["مكتب هندسي", "engineering consultant"], ["مكتب هندسي", "مهندس استشاري", "engineering office", "architect"], ["مكتب استشاري", "تصميم معماري"]],
    ["interior-design", "تصميم داخلي", "Interior design", ["شركة ديكور", "interior design company"], ["تصميم داخلي", "شركة ديكور", "interior design", "interior designer"], ["ديكورات", "تصميم داخلي"]],
    ["security-companies", "أمن وحراسة", "Security & guarding", ["شركة أمن", "security company"], ["امن وحراسة", "حراسة", "security services", "security guard"], ["أمن وحراسة", "حراسات"]],
    ["coworking", "مساحات عمل مشتركة", "Coworking spaces", ["مساحة عمل مشتركة", "coworking space"], ["كو ووركينج", "coworking", "مساحة عمل"], ["coworking space", "مكاتب مفروشة"]],
  ]),
  ...group("tech", [
    ["software-companies", "شركات برمجيات", "Software companies", ["شركة برمجيات", "software company"], ["برمجة", "سوفت وير", "software", "it company", "تكنولوجيا", "شركة برمجة", "تطوير تطبيقات", "web development"], ["تطوير تطبيقات", "تصميم مواقع", "software house"]],
    ["web-design", "تصميم مواقع", "Web design", ["شركة تصميم مواقع", "web design company"], ["تصميم مواقع", "web design", "website design"], ["تصميم مواقع", "استضافة مواقع"], "software-companies"],
    ["it-services", "شبكات وحلول IT", "IT services & networks", ["شركة شبكات", "it services"], ["شبكات", "it services", "حلول تقنية"], ["شبكات", "دعم فني"], "software-companies"],
    ["telecom", "اتصالات وإنترنت", "Telecom & internet", ["شركة اتصالات", "telecommunications company"], ["شركة اتصالات", "شركة انترنت", "telecom", "internet provider"], ["إنترنت", "سنترال"]],
    ["cctv", "كاميرات مراقبة وأنظمة أمان", "CCTV & security systems", ["كاميرات مراقبة", "security system supplier"], ["كاميرات مراقبة", "cctv", "انظمة امان", "security cameras"], ["كاميرات مراقبة", "إنذار حريق", "بصمة وأكسس"]],
    ["electronics-repair", "صيانة أجهزة", "Electronics repair", ["صيانة أجهزة", "electronics repair"], ["صيانة اجهزة", "electronics repair", "repair shop"], ["صيانة موبايل", "صيانة لاب توب"]],
    ["office-equipment", "أجهزة ومعدات مكتبية", "Office equipment", ["أجهزة مكتبية", "office equipment supplier"], ["ماكينات تصوير", "اجهزة مكتبية", "office equipment"], ["ماكينات تصوير", "أحبار"]],
  ]),
  ...group("marketing", [
    ["marketing-agencies", "وكالات تسويق", "Marketing agencies", ["وكالة تسويق", "marketing agency"], ["تسويق", "ديجيتال ماركتنج", "marketing agency", "advertising agency", "اعلان"], ["وكالة إعلانات", "ديجيتال ماركتنج", "سوشيال ميديا"]],
    ["graphic-design", "جرافيك وبراندينج", "Graphic design & branding", ["تصميم جرافيك", "graphic design studio"], ["جرافيك", "براندينج", "graphic design", "branding"], ["تصميم لوجو", "براندينج"], "marketing-agencies"],
    ["printing", "مطابع", "Printing", ["مطبعة", "printing press"], ["مطبعة", "طباعة", "printing", "print shop"], ["طباعة أوفست", "طباعة ديجيتال", "دعاية مطبوعة"]],
    ["signage", "يافطات ولافتات", "Signs & signage", ["يافطات", "sign shop"], ["يافطات", "لافتات", "sign shop", "signage"], ["يافطات", "ستاندات", "حروف بارزة"]],
    ["photography", "استوديوهات تصوير", "Photography studios", ["استوديو تصوير", "photography studio"], ["مصور", "استوديو تصوير", "photographer", "photo studio"], ["مصور", "تصوير منتجات", "تصوير أفراح"]],
    ["video-production", "إنتاج فيديو", "Video production", ["إنتاج فيديو", "video production company"], ["انتاج فني", "انتاج فيديو", "video production"], ["مونتاج", "موشن جرافيك"]],
    ["media", "صحف وقنوات ومواقع", "Media & publishing", ["جريدة", "media company"], ["جريدة", "مجلة", "راديو", "media company", "newspaper"], ["جريدة", "دار نشر"]],
  ]),
  ...group("realestate", [
    ["real-estate", "شركات عقارات", "Real estate", ["شركة عقارات", "real estate agency"], ["عقارات", "تسويق عقاري", "real estate", "مطور عقاري", "real estate developer", "سمسار"], ["تسويق عقاري", "مكتب عقارات", "سمسار"]],
    ["real-estate-developers", "تطوير عقاري", "Real estate developers", ["شركة تطوير عقاري", "property developer"], ["تطوير عقاري", "شركة تطوير عقاري", "property developer"], ["كمبوند", "مشروع سكني"], "real-estate"],
    ["construction", "شركات مقاولات", "Construction", ["شركة مقاولات", "construction company"], ["مقاولات", "مقاول", "contracting", "construction company"], ["مقاولات عامة", "مقاول"]],
    ["finishing", "تشطيبات", "Finishing contractors", ["شركة تشطيبات", "finishing contractor"], ["تشطيبات", "تشطيب", "finishing"], ["تشطيب شقق", "ديكورات"], "construction"],
    ["building-materials", "مواد بناء", "Building materials", ["مواد بناء", "building materials supplier"], ["مواد بناء", "حديد واسمنت", "building materials"], ["حديد وأسمنت", "طوب"]],
    ["ceramics", "سيراميك وأدوات صحية", "Tiles & sanitary ware", ["معرض سيراميك", "tile store"], ["سيراميك", "بورسلين", "ادوات صحية", "ceramic", "tiles"], ["سيراميك", "بورسلين", "أدوات صحية"]],
    ["aluminum-glass", "ألوميتال وزجاج", "Aluminum & glass", ["ألوميتال", "aluminum and glass"], ["الوميتال", "زجاج سيكوريت", "aluminum"], ["شبابيك ألوميتال", "سيكوريت"]],
    ["carpentry", "نجارة", "Carpentry", ["نجار", "carpenter"], ["نجارة", "نجار", "carpentry", "woodwork"], ["نجارة أثاث", "أبواب خشب"]],
    ["kitchens", "مطابخ", "Kitchen companies", ["مطابخ", "kitchen company"], ["مطابخ", "kitchen cabinets"], ["مطابخ ألوميتال", "مطابخ خشب"]],
    ["elevators", "مصاعد", "Elevators", ["مصاعد", "elevator company"], ["اسانسير", "مصاعد", "elevator"], ["صيانة أسانسير"]],
  ]),
  ...group("industry", [
    ["factories", "مصانع", "Factories", ["مصنع", "factory"], ["مصنع", "factory", "manufacturer", "تصنيع", "manufacturing"], ["مصانع", "منطقة صناعية"]],
    ["garment-factories", "مصانع ملابس ونسيج", "Garment & textile factories", ["مصنع ملابس", "garment factory"], ["مصنع ملابس", "مصنع نسيج", "garment factory", "textile"], ["مصنع ملابس جاهزة", "نسيج"], "factories"],
    ["food-factories", "مصانع أغذية", "Food factories", ["مصنع أغذية", "food factory"], ["مصنع اغذية", "food manufacturer", "food processing"], ["مصنع مواد غذائية", "تعبئة مواد غذائية"], "factories"],
    ["plastic-factories", "مصانع بلاستيك", "Plastic factories", ["مصنع بلاستيك", "plastic factory"], ["مصنع بلاستيك", "plastic manufacturer"], ["بلاستيك", "حقن بلاستيك"], "factories"],
    ["packaging", "تغليف وكرتون", "Packaging", ["مصنع كرتون", "packaging company"], ["تغليف", "كرتون", "packaging"], ["علب كرتون", "أكياس"], "factories"],
    ["chemicals", "منظفات وكيماويات", "Chemicals & detergents", ["مصنع منظفات", "chemical company"], ["منظفات", "كيماويات", "detergents", "chemicals"], ["منظفات", "كيماويات"], "factories"],
    ["metal-workshops", "ورش حدادة ومعادن", "Metal workshops", ["ورشة حدادة", "metal workshop"], ["حدادة", "حداد", "metal fabrication"], ["حدادة", "لحام", "كريتال"]],
    ["industrial-equipment", "ماكينات ومعدات صناعية", "Industrial equipment", ["ماكينات صناعية", "industrial equipment supplier"], ["معدات صناعية", "ماكينات صناعية", "industrial machinery"], ["معدات", "قطع غيار ماكينات"]],
    ["solar-energy", "طاقة شمسية", "Solar energy", ["طاقة شمسية", "solar energy company"], ["طاقة شمسية", "solar", "الواح شمسية"], ["ألواح شمسية", "سخانات شمسية"]],
    ["wholesalers", "تجار جملة وموزعين", "Wholesalers & distributors", ["تاجر جملة", "wholesaler"], ["تاجر جملة", "تجارة جملة", "wholesale", "distributor"], ["تجارة جملة", "موزع معتمد"]],
    ["import-export", "استيراد وتصدير", "Import & export", ["استيراد وتصدير", "import export company"], ["استيراد", "تصدير", "import", "export"], ["استيراد وتصدير"]],
  ]),
  ...group("auto", [
    ["car-services", "مراكز صيانة سيارات", "Car services", ["مركز صيانة سيارات", "car repair"], ["ميكانيكي", "صيانة سيارات", "car repair", "auto service"], ["ميكانيكي", "كهربائي سيارات", "سمكري"]],
    ["car-dealers", "معارض سيارات", "Car dealers", ["معرض سيارات", "car dealer"], ["معرض سيارات", "توكيل", "car dealer", "car showroom"], ["معرض سيارات", "توكيل سيارات"]],
    ["car-parts", "قطع غيار سيارات", "Auto parts", ["قطع غيار سيارات", "auto parts store"], ["قطع غيار", "اسبير", "auto parts", "spare parts"], ["قطع غيار", "زيوت وفلاتر"]],
    ["tires", "كاوتش وبطاريات", "Tires & batteries", ["كاوتش", "tire shop"], ["كاوتش", "اطارات", "بطاريات", "tire shop"], ["كاوتش", "بطاريات سيارات"], "car-services"],
    ["car-wash", "مغاسل سيارات", "Car wash & detailing", ["مغسلة سيارات", "car wash"], ["غسيل سيارات", "مغسلة سيارات", "car wash"], ["غسيل وتلميع", "عناية بالسيارات"]],
    ["car-rental", "تأجير سيارات", "Car rental", ["تأجير سيارات", "car rental"], ["ايجار سيارات", "تأجير سيارات", "car rental", "rent a car"], ["ليموزين", "إيجار عربيات"]],
    ["gas-stations", "محطات بنزين", "Gas stations", ["محطة بنزين", "gas station"], ["بنزينة", "محطة وقود", "gas station", "petrol station"], ["محطة وقود"]],
    ["motorcycles", "موتوسيكلات", "Motorcycles", ["موتوسيكلات", "motorcycle dealer"], ["موتوسيكل", "سكوتر", "motorcycle"], ["موتوسيكلات", "سكوتر"]],
  ]),
  ...group("transport", [
    ["logistics", "شركات شحن ولوجستيات", "Logistics & shipping", ["شركة شحن", "logistics company"], ["شحن", "لوجستيات", "shipping", "logistics", "courier"], ["شحن سريع", "لوجستيات"]],
    ["delivery", "شركات توصيل", "Delivery companies", ["شركة توصيل", "delivery service"], ["شركة توصيل", "delivery company", "delivery service"], ["توصيل طلبات", "مناديب"], "logistics"],
    ["freight", "نقل بضائع وتخليص جمركي", "Freight & customs", ["نقل بضائع", "freight company"], ["نقل بضائع", "تخليص جمركي", "freight", "customs broker"], ["تخليص جمركي", "نقل ثقيل"], "logistics"],
    ["warehouses", "مخازن ومستودعات", "Warehouses & storage", ["مخازن", "warehouse"], ["مخزن", "مستودع", "warehouse", "storage"], ["تخزين", "مستودعات"], "logistics"],
    ["moving", "نقل عفش", "Movers", ["نقل عفش", "moving company"], ["نقل عفش", "نقل اثاث", "movers", "moving company"], ["نقل أثاث", "ونش"]],
  ]),
  ...group("travel", [
    ["hotels", "فنادق", "Hotels", ["فندق", "hotel"], ["فندق", "hotel"], ["أوتيل", "فندق"]],
    ["serviced-apartments", "شقق فندقية وهوستل", "Serviced apartments & hostels", ["شقق فندقية", "serviced apartments"], ["شقق فندقية", "هوستل", "hostel", "serviced apartment"], ["شقق مفروشة", "هوستل"], "hotels"],
    ["resorts", "قرى سياحية ومنتجعات", "Resorts", ["قرية سياحية", "resort"], ["منتجع", "قرية سياحية", "resort"], ["منتجع", "شاليهات"], "hotels"],
    ["travel-agencies", "سياحة وسفر", "Travel agencies", ["شركة سياحة", "travel agency"], ["شركة سياحة", "حج وعمرة", "travel agency", "tourism"], ["حج وعمرة", "رحلات", "تذاكر طيران"]],
  ]),
  ...group("events", [
    ["event-venues", "قاعات أفراح ومناسبات", "Event & wedding venues", ["قاعة أفراح", "wedding venue"], ["قاعة افراح", "قاعات مناسبات", "wedding hall", "event venue"], ["قاعة أفراح", "قاعة مؤتمرات"]],
    ["event-planners", "تنظيم حفلات ومؤتمرات", "Event planners", ["تنظيم حفلات", "event planner"], ["تنظيم مناسبات", "تنظيم حفلات", "event planner", "event management"], ["تنظيم مؤتمرات", "ويدنج بلانر"]],
    ["sound-lighting", "صوت وإضاءة ودي جي", "Sound, lighting & DJs", ["دي جي", "dj service"], ["دي جي", "صوت واضاءة", "dj", "sound system"], ["صوت وإضاءة", "فرقة زفة"]],
    ["entertainment", "ملاهي وأماكن ترفيه", "Entertainment centers", ["ملاهي", "amusement center"], ["ملاهي", "العاب اطفال", "بلايستيشن", "entertainment center"], ["ملاهي أطفال", "بلايستيشن"]],
    ["cinemas", "سينمات ومسارح", "Cinemas & theaters", ["سينما", "cinema"], ["سينما", "مسرح", "cinema", "theater"], ["سينما", "مسرح"]],
  ]),
  ...group("home", [
    ["cleaning", "شركات تنظيف", "Cleaning companies", ["شركة تنظيف", "cleaning company"], ["شركة تنظيف", "خدمات تنظيف", "cleaning services"], ["تنظيف شقق", "تنظيف سجاد"]],
    ["pest-control", "مكافحة حشرات", "Pest control", ["مكافحة حشرات", "pest control"], ["مكافحة حشرات", "رش مبيدات", "pest control"], ["رش مبيدات", "مكافحة قوارض"]],
    ["ac-services", "تكييف وتبريد", "AC & refrigeration", ["صيانة تكييف", "air conditioning contractor"], ["تكييف", "تبريد", "hvac", "air conditioning"], ["تركيب تكييف", "صيانة تكييف"]],
    ["plumbing-electric", "سباكة وكهرباء", "Plumbing & electrical", ["سباك", "plumber"], ["سباك", "سباكة", "كهربائي", "plumber", "electrician"], ["سباك", "كهربائي منازل"]],
    ["water-filters", "فلاتر مياه", "Water filters", ["فلاتر مياه", "water filter"], ["فلتر مياه", "فلاتر مياه", "water filter"], ["فلاتر مياه", "تنقية مياه"]],
    ["landscaping", "لاندسكيب وحدائق", "Landscaping & gardens", ["لاندسكيب", "landscaping"], ["لاندسكيب", "تنسيق حدائق", "landscaping", "gardening"], ["تنسيق حدائق", "نجيل صناعي"]],
  ]),
  ...group("finance", [
    ["banks", "بنوك", "Banks", ["بنك", "bank"], ["بنك", "مصرف", "bank"], ["فرع بنك"]],
    ["insurance", "شركات تأمين", "Insurance", ["شركة تأمين", "insurance company"], ["شركة تأمين", "insurance"], ["تأمين طبي", "تأمين سيارات"]],
    ["financing", "تمويل وتقسيط", "Financing & installments", ["شركة تمويل", "finance company"], ["شركة تمويل", "تقسيط", "financing", "installments"], ["تقسيط", "تمويل استهلاكي"]],
    ["exchange", "صرافة", "Currency exchange", ["صرافة", "currency exchange"], ["صرافة", "exchange office"], ["صرافة"]],
  ]),
  ...group("agriculture", [
    ["vets", "عيادات بيطرية", "Veterinary clinics", ["عيادة بيطرية", "veterinarian"], ["بيطري", "دكتور بيطري", "vet", "veterinary"], ["دكتور بيطري", "مستشفى بيطري"]],
    ["pet-shops", "مستلزمات حيوانات أليفة", "Pet shops", ["بت شوب", "pet store"], ["بت شوب", "حيوانات اليفة", "pet shop", "pet store"], ["أكل قطط وكلاب", "مستلزمات حيوانات"]],
    ["farms", "مزارع", "Farms", ["مزرعة", "farm"], ["مزرعة", "مزارع", "farm"], ["مزرعة دواجن", "مزرعة مواشي"]],
    ["agri-supplies", "مستلزمات زراعية وأسمدة", "Agricultural supplies", ["مستلزمات زراعية", "agricultural supply store"], ["اسمدة", "مبيدات زراعية", "تقاوي", "agricultural supplies"], ["أسمدة", "تقاوي"]],
    ["plant-nurseries", "مشاتل", "Plant nurseries", ["مشتل", "plant nursery"], ["مشتل", "نباتات زينة", "plant nursery"], ["مشتل نباتات", "نباتات زينة"]],
  ]),
  ...group("community", [
    ["charities", "جمعيات خيرية ومؤسسات", "Charities & NGOs", ["جمعية خيرية", "charity"], ["جمعية خيرية", "مؤسسة خيرية", "ngo", "charity", "non-profit"], ["جمعية خيرية", "مؤسسة تنموية"]],
    ["places-of-worship", "مساجد وكنائس", "Places of worship", ["مسجد", "mosque"], ["مسجد", "كنيسة", "mosque", "church"], ["مسجد", "كنيسة"]],
    ["government", "جهات حكومية", "Government offices", ["مصلحة حكومية", "government office"], ["مصلحة حكومية", "هيئة حكومية", "government office"], ["مصلحة", "هيئة"]],
  ]),
]

export function getCategory(key: string | null | undefined) {
  return CATEGORIES.find((c) => c.key === key) ?? null
}

export function getCategoryGroup(key: string | null | undefined) {
  return CATEGORY_GROUPS.find((g) => g.key === key) ?? null
}

/**
 * How two categories relate: the same type, one is a narrower type of the
 * other (fast food ↔ restaurants), or siblings in one group (bakeries ↔
 * restaurants). Null when unrelated or unknown.
 */
export function categoryRelation(a: string | null | undefined, b: string | null | undefined): "same" | "parent" | "group" | null {
  if (!a || !b) return null
  if (a === b) return "same"
  const ca = getCategory(a)
  const cb = getCategory(b)
  if (!ca || !cb) return null
  if (ca.parent === cb.key || cb.parent === ca.key || (!!ca.parent && ca.parent === cb.parent)) return "parent"
  return ca.group === cb.group ? "group" : null
}

/**
 * Google Maps search phrases suggested for a business type, most useful
 * first: the Arabic and English search terms, then the extra keywords.
 */
export function suggestedKeywords(key: string | null | undefined): string[] {
  const c = getCategory(key)
  if (!c) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const k of [c.providerTerms.ar, c.providerTerms.en, ...c.keywords, ...(EXTRA_KEYWORDS[c.key] ?? [])]) {
    const n = normalizeName(k)
    if (n && !seen.has(n)) {
      seen.add(n)
      out.push(k)
    }
  }
  return out
}

/** How many suggested keywords are selected by default when a type is picked. */
export const DEFAULT_KEYWORD_COUNT = 5

/** Most business types one campaign can target. */
export const MAX_TYPES = 5
/** Most search keywords one campaign can use (mirrors MAX_SEARCH_TERMS in server/search/query.ts). */
export const MAX_KEYWORDS = 15

/**
 * Hybrid keywords for several types: their suggestion lists interleaved
 * (1st of each type, then 2nd of each…) so every type's strongest phrases
 * come before anyone's weaker ones. Duplicates (Arabic-normalized) removed.
 */
export function hybridKeywords(keys: (string | null | undefined)[]): string[] {
  const lists = [...new Set(keys.filter((k): k is string => !!getCategory(k)))].map(suggestedKeywords)
  const out: string[] = []
  const seen = new Set<string>()
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const l of lists) {
      const k = l[i]
      const n = k ? normalizeName(k) : ""
      if (n && !seen.has(n)) {
        seen.add(n)
        out.push(k)
      }
    }
  }
  return out
}

/**
 * The keywords a campaign starts with: the customer's own words (if any),
 * then the strongest suggestions of every chosen type — more types, more
 * phrases (at least DEFAULT_KEYWORD_COUNT, about 3 per type, up to MAX_KEYWORDS).
 */
export function defaultSearchTermsFor(keys: (string | null | undefined)[], custom?: string | null): string[] {
  const types = keys.filter((k) => !!getCategory(k))
  const own = custom?.replace(/\s+/g, " ").trim().slice(0, 60)
  const n = Math.min(MAX_KEYWORDS, Math.max(DEFAULT_KEYWORD_COUNT, types.length * 3))
  const all = [...(own && own.length >= 2 ? [own] : []), ...hybridKeywords(types)]
  const seen = new Set<string>()
  return all.filter((k) => !seen.has(normalizeName(k)) && !!seen.add(normalizeName(k))).slice(0, n)
}

/** Single-type form (kept for callers with one type): its top suggestions, else the customer's own words. */
export function defaultSearchTerms(categoryKey: string | null | undefined, keywords?: string | null): string[] {
  return getCategory(categoryKey) ? defaultSearchTermsFor([categoryKey]) : defaultSearchTermsFor([], keywords)
}

/** Map free text (AR/EN, variants) to a category key, or null. */
export function resolveCategory(text: string | null | undefined): string | null {
  if (!text) return null
  const hay = ` ${normalizeName(text)} `
  let best: { key: string; len: number } | null = null
  for (const c of CATEGORIES) {
    for (const term of [c.ar, c.en, c.key.replace(/-/g, " "), ...c.synonyms]) {
      const t = normalizeName(term)
      if (t && hay.includes(` ${t} `) && (!best || t.length > best.len)) best = { key: c.key, len: t.length }
    }
  }
  return best?.key ?? null
}

/** Map provider category strings (e.g. Google types) to our taxonomy. */
export function mapProviderCategories(raw: string[]): string | null {
  for (const r of raw) {
    const k = resolveCategory(r.replace(/_/g, " "))
    if (k) return k
  }
  return null
}
