/**
 * Gowasel category → open-data vocabularies.
 *  - OSM: Overpass tag selectors (https://wiki.openstreetmap.org/wiki/Map_features)
 *  - Geoapify: Places API category keys (https://apidocs.geoapify.com/docs/places/)
 * Keys must match server/taxonomy/categories.ts.
 */

export const OSM_TAGS: Record<string, string[]> = {
  restaurants: ['["amenity"="restaurant"]', '["amenity"="fast_food"]'],
  cafes: ['["amenity"="cafe"]'],
  "software-companies": ['["office"="it"]', '["office"="software"]', '["office"="company"]["company"~"software|it",i]'],
  "marketing-agencies": ['["office"="advertising_agency"]', '["office"="marketing"]'],
  "real-estate": ['["office"="estate_agent"]', '["shop"="estate_agent"]'],
  factories: ['["man_made"="works"]', '["industrial"="factory"]', '["building"="industrial"]["name"]'],
  clinics: ['["amenity"="clinic"]', '["amenity"="doctors"]', '["healthcare"="clinic"]'],
  "dental-clinics": ['["amenity"="dentist"]', '["healthcare"="dentist"]'],
  pharmacies: ['["amenity"="pharmacy"]', '["healthcare"="pharmacy"]'],
  gyms: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]["sport"="fitness"]'],
  schools: ['["amenity"="school"]'],
  "training-centers": ['["amenity"="training"]', '["office"="educational_institution"]', '["amenity"="language_school"]'],
  "law-firms": ['["office"="lawyer"]'],
  "accounting-firms": ['["office"="accountant"]', '["office"="tax_advisor"]'],
  hotels: ['["tourism"="hotel"]', '["tourism"="guest_house"]'],
  "beauty-salons": ['["shop"="beauty"]', '["shop"="hairdresser"]'],
  "car-services": ['["shop"="car_repair"]', '["amenity"="car_wash"]'],
  "furniture-stores": ['["shop"="furniture"]', '["shop"="interior_decoration"]'],
  logistics: ['["office"="logistics"]', '["amenity"="courier"]', '["office"="courier"]'],
  printing: ['["craft"="printer"]', '["shop"="copyshop"]'],
  construction: ['["office"="construction_company"]', '["craft"="builder"]', '["office"="engineer"]'],
  supermarkets: ['["shop"="supermarket"]', '["shop"="convenience"]'],
}

/** Broad selectors used when the user searches by keywords only. */
export const OSM_ANY_BUSINESS = ['["amenity"]', '["shop"]', '["office"]', '["craft"]', '["tourism"]', '["healthcare"]', '["leisure"]']

export const GEOAPIFY_CATEGORIES: Record<string, string[]> = {
  restaurants: ["catering.restaurant", "catering.fast_food"],
  cafes: ["catering.cafe"],
  "software-companies": ["office.it", "office.company"],
  "marketing-agencies": ["office.advertising_agency", "service.advertising"],
  "real-estate": ["office.estate_agent", "service.estate_agent"],
  factories: ["production.factory", "building.industrial"],
  clinics: ["healthcare.clinic_or_praxis", "healthcare.hospital"],
  "dental-clinics": ["healthcare.dentist"],
  pharmacies: ["healthcare.pharmacy", "commercial.health_and_beauty.pharmacy"],
  gyms: ["sport.fitness"],
  schools: ["education.school"],
  "training-centers": ["office.educational_institution", "education.language_school", "education.college"],
  "law-firms": ["office.lawyer", "office.notary"],
  "accounting-firms": ["office.accountant", "office.tax_advisor", "office.financial"],
  hotels: ["accommodation.hotel", "accommodation.guest_house"],
  "beauty-salons": ["service.beauty"],
  "car-services": ["service.vehicle.repair.car", "service.vehicle.car_wash"],
  "furniture-stores": ["commercial.furniture_and_interior"],
  logistics: ["office.logistics", "service.post"],
  printing: ["commercial.stationery"],
  construction: ["commercial.houseware_and_hardware.building_materials"],
  supermarkets: ["commercial.supermarket", "commercial.convenience"],
}

export const GEOAPIFY_ANY_BUSINESS = ["commercial", "office", "catering", "service", "healthcare", "education", "accommodation", "production"]
