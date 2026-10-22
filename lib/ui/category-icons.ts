import {
  Building2, Calculator, Car, Code2, Coffee, Dumbbell, Factory, GraduationCap, HardHat, Home, Hotel, Megaphone, Pill, Printer, Scale, School, Scissors,
  ShoppingCart, Smile, Sofa, Stethoscope, Truck, UtensilsCrossed, type LucideIcon,
} from "lucide-react"

/** Icon per business type (server/taxonomy category keys). Shared by /start and the campaign builder. */
export const CATEGORY_ICON: Record<string, LucideIcon> = {
  restaurants: UtensilsCrossed, cafes: Coffee, "software-companies": Code2, "marketing-agencies": Megaphone, "real-estate": Home, factories: Factory,
  clinics: Stethoscope, "dental-clinics": Smile, pharmacies: Pill, gyms: Dumbbell, schools: School, "training-centers": GraduationCap, "law-firms": Scale,
  "accounting-firms": Calculator, hotels: Hotel, "beauty-salons": Scissors, "car-services": Car, "furniture-stores": Sofa, logistics: Truck,
  printing: Printer, construction: HardHat, supermarkets: ShoppingCart,
}

export function categoryIcon(key: string | null | undefined): LucideIcon {
  return (key && CATEGORY_ICON[key]) || Building2
}
