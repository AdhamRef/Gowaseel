import {
  AirVent, Baby, Banknote, Bath, Beef, Bike, BookOpen, Brain, Briefcase, Bug, Building, Building2, CakeSlice, Calculator, Camera, Car, Cctv, Church, Clapperboard,
  Code2, Coffee, Coins, Container, Cpu, Croissant, CupSoda, Droplets, Drumstick, Dumbbell, Factory, FlaskConical, Flower2, Footprints, Fuel, Gem, Gift, Glasses,
  Goal, GraduationCap, HandHeart, Hammer, HardHat, HeartPulse, Home, Hospital, Hotel, Landmark, Languages, Laptop, Megaphone, Mic, Monitor, Music, Newspaper,
  Package, PaintBucket, Palette, PartyPopper, PawPrint, Pill, Pizza, Plane, Popcorn, Printer, Scale, Scan, School, Scissors, Shield, ShieldCheck, Shirt,
  ShoppingBag, ShoppingCart, Signpost, Smartphone, Smile, Sofa, SprayCan, Sprout, Stethoscope, Store, Sun, Swords, Tractor, Truck, Users, UtensilsCrossed,
  Warehouse, Waves, Wifi, Wrench, type LucideIcon,
} from "lucide-react"
import { getCategory } from "@/server/taxonomy/categories"

/** Icon per business type (server/taxonomy category keys). Shared by /start and the campaign builder. */
export const CATEGORY_ICON: Record<string, LucideIcon> = {
  restaurants: UtensilsCrossed, cafes: Coffee, "software-companies": Code2, "marketing-agencies": Megaphone, "real-estate": Home, factories: Factory,
  clinics: Stethoscope, "dental-clinics": Smile, pharmacies: Pill, gyms: Dumbbell, schools: School, "training-centers": GraduationCap, "law-firms": Scale,
  "accounting-firms": Calculator, hotels: Hotel, "beauty-salons": Scissors, "car-services": Car, "furniture-stores": Sofa, logistics: Truck,
  printing: Printer, construction: HardHat, supermarkets: ShoppingCart,
  "fast-food": Drumstick, grills: Beef, pizza: Pizza, bakeries: Croissant, "pastry-shops": CakeSlice, "juice-shops": CupSoda, butchers: Beef, "poultry-shops": Drumstick,
  groceries: Store, "clothing-stores": Shirt, "shoe-stores": Footprints, jewelry: Gem, "mobile-shops": Smartphone, "computer-shops": Laptop,
  "electronics-stores": Monitor, "home-appliances": AirVent, bookstores: BookOpen, "toy-stores": Baby, "optical-shops": Glasses, "hardware-stores": Hammer,
  "paint-stores": PaintBucket, "flower-shops": Flower2, "gift-shops": Gift, malls: ShoppingBag,
  hospitals: Hospital, labs: FlaskConical, radiology: Scan, psychology: Brain, "home-care": HeartPulse, "eye-clinics": Glasses,
  barbershops: Scissors, spas: Waves, laundries: Shirt, tailors: Scissors,
  swimming: Waves, "football-fields": Goal, "martial-arts": Swords,
  "language-centers": Languages, "arts-music": Music, "coding-academies": Code2, "driving-schools": Car, nurseries: Baby,
  recruitment: Users, "engineering-offices": HardHat, "interior-design": Palette, "security-companies": Shield, coworking: Building2,
  telecom: Wifi, cctv: Cctv, "it-services": Cpu, "web-design": Code2, "office-equipment": Printer,
  "graphic-design": Palette, photography: Camera, "video-production": Clapperboard, media: Newspaper, signage: Signpost,
  ceramics: Bath, carpentry: Hammer, "building-materials": Container, "solar-energy": Sun, packaging: Package, wholesalers: Warehouse,
  "car-wash": Droplets, "gas-stations": Fuel, motorcycles: Bike, "car-rental": Car,
  warehouses: Warehouse, moving: Package, "travel-agencies": Plane,
  "event-venues": PartyPopper, "sound-lighting": Mic, entertainment: Popcorn, cinemas: Clapperboard,
  cleaning: SprayCan, "pest-control": Bug, "ac-services": AirVent, "plumbing-electric": Wrench, "water-filters": Droplets, landscaping: Sprout,
  banks: Landmark, insurance: ShieldCheck, financing: Coins, exchange: Banknote,
  vets: PawPrint, "pet-shops": PawPrint, farms: Tractor, "plant-nurseries": Sprout, "agri-supplies": Sprout,
  charities: HandHeart, "places-of-worship": Church, government: Landmark,
}

/** Fallback icon per category group (types without their own icon). */
export const GROUP_ICON: Record<string, LucideIcon> = {
  food: UtensilsCrossed, retail: ShoppingBag, health: Stethoscope, beauty: Scissors, fitness: Dumbbell, education: GraduationCap, professional: Briefcase,
  tech: Cpu, marketing: Megaphone, realestate: Building, industry: Factory, auto: Car, transport: Truck, travel: Plane, events: PartyPopper, home: Wrench,
  finance: Landmark, agriculture: Sprout, community: HandHeart,
}

export function categoryIcon(key: string | null | undefined): LucideIcon {
  if (!key) return Building2
  return CATEGORY_ICON[key] ?? GROUP_ICON[getCategory(key)?.group ?? ""] ?? Building2
}
