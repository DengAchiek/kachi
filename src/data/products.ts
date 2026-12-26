export type Category = { slug: string; name: string; blurb: string; color: string; primary: boolean; parentSlug?: string };
export type Product = {
  slug: string; name: string; category: string; short: string; description: string; features: string[];
  price: number; priceVerified?: boolean; compareAt?: number; sku: string; variants: string[]; inStock: boolean; inventoryQty?: number;
  specs: { label: string; value: string }[]; shipping: string; returns: string;
  seoTitle: string; seoDescription: string; keywords: string[]; featured: boolean; published: boolean;
  image?: string; images?: string[]; imageAlt: string; video?: string;
};
type CategoryEntry = [slug: string, name: string, blurb: string];
const groupedCategories: { parentSlug: string; colors: string[]; entries: CategoryEntry[] }[] = [
  {
    parentSlug: 'home-kitchen',
    colors: ['#c9bba3', '#b9c3ad', '#aebecb', '#d4b5bb', '#bdc8c4'],
    entries: [
      ['cookware', 'Cookware', 'Pots, pans, woks, and vessels used for cooking food.'],
      ['kitchen-utensils', 'Kitchen Utensils', 'Handheld tools used during food preparation and cooking.'],
      ['kitchen-appliances', 'Kitchen Appliances', 'Electrical appliances for cooking, mixing, and food prep.'],
      ['bakeware', 'Bakeware', 'Pans, trays, moulds, and tools for baking and decorating.'],
      ['kitchen-storage-organisation', 'Kitchen Storage & Organisation', 'Containers, jars, organisers, and shelves for storing food.'],
      ['dinnerware-tableware', 'Dinnerware & Tableware', 'Plates, bowls, trays, and accessories for serving and dining.'],
      ['drinkware', 'Drinkware', 'Glasses, mugs, cups, bottles, and pitchers for beverages.'],
      ['cutlery-kitchen-knives', 'Cutlery & Kitchen Knives', 'Eating utensils, kitchen knives, sharpeners, and boards.'],
      ['kitchen-cleaning-supplies', 'Kitchen Cleaning Supplies', 'Liquids, sponges, racks, cloths, and waste management items.'],
      ['kitchen-textiles', 'Kitchen Textiles', 'Fabric essentials like aprons, oven mitts, towels, and tablecloths.'],
      ['food-preparation-tools', 'Food Preparation Tools', 'Equipment for slicing, measuring, mixing, and straining ingredients.'],
      ['kitchen-fixtures-fittings', 'Kitchen Fixtures & Fittings', 'Sinks, taps, cabinets, handles, and built-in hardware.'],
      ['food-beverage-preparation', 'Food & Beverage Preparation', 'Specialty tools for coffee, tea, juice, ice, pasta, and more.'],
      ['kitchen-safety', 'Kitchen Safety', 'Fire protection, thermometers, anti-slip mats, and child locks.'],
      ['outdoor-bbq-kitchen', 'Outdoor & BBQ Kitchen', 'Grills, portable stoves, skewers, and outdoor serving gear.'],
    ],
  },
  {
    parentSlug: 'travel-organization',
    colors: ['#a3acba', '#b5baa6', '#c9bba3', '#bdc8c4', '#c3b4c6'],
    entries: [
      ['luggage-suitcases', 'Luggage & Suitcases', 'Suitcases, duffel bags, backpacks, and bags for carrying belongings.'],
      ['travel-accessories', 'Travel Accessories', 'Tags, locks, passport holders, packing cubes, and small organisers.'],
      ['travel-comfort-convenience', 'Travel Comfort & Convenience', 'Pillows, eye masks, earplugs, blankets, and seat cushions.'],
      ['travel-toiletries-personal-care', 'Travel Toiletries & Personal Care', 'Travel-sized hygiene, skincare, oral care, and toiletry bags.'],
      ['travel-electronics-gadgets', 'Travel Electronics & Gadgets', 'Adapters, power banks, audio gear, trackers, and portable Wi-Fi.'],
      ['travel-clothing-footwear', 'Travel Clothing & Footwear', 'Comfortable apparel, rain gear, hats, sunglasses, and shoes.'],
      ['outdoor-adventure-travel', 'Outdoor & Adventure Travel', 'Camping, hiking, hydration, and outdoor exploration gear.'],
      ['travel-safety-security', 'Travel Safety & Security', 'Anti-theft bags, alarms, money belts, and emergency essentials.'],
      ['travel-health-wellness', 'Travel Health & Wellness', 'First-aid supplies, medicine organisers, repellents, and rehydration items.'],
      ['baby-kids-travel-essentials', 'Baby & Kids Travel Essentials', "Strollers, carriers, changing mats, and kids' travel gear."],
      ['beach-holiday-travel', 'Beach & Holiday Travel', 'Swimwear, towels, waterproof pouches, and snorkelling gear.'],
      ['travel-planning-documentation', 'Travel Planning & Documentation', 'Booking services, insurance, travel guides, maps, and planners.'],
      ['car-road-trip-travel', 'Car & Road Trip Travel', 'Car organisers, coolers, chargers, roof carriers, and emergency kits.'],
    ],
  },
  {
    parentSlug: 'pet-essentials',
    colors: ['#a9b0bd', '#b7c2b2', '#c9bba3', '#d4b5bb', '#b5baa6'],
    entries: [
      ['pet-food-nutrition', 'Pet Food & Nutrition', 'Daily diets, specialty nutrition, and meal replacements.'],
      ['pet-treats-chews', 'Pet Treats & Chews', 'Rewards, training snacks, and dental chews.'],
      ['feeding-watering-supplies', 'Feeding & Watering Supplies', 'Bowls, dispensers, fountains, and storage containers.'],
      ['pet-grooming-hygiene', 'Grooming & Hygiene', 'Shampoos, brushes, nail care, and dental hygiene products.'],
      ['litter-waste-management', 'Litter & Waste Management', 'Litter, boxes, poop bags, pads, and odour removers.'],
      ['pet-beds-crates-housing', 'Beds, Crates & Housing', 'Beds, crates, cages, playpens, and aquariums.'],
      ['collars-leashes-harnesses', 'Collars, Leashes & Harnesses', 'Walking gear, ID tags, muzzles, and reflective accessories.'],
      ['pet-toys-enrichment', 'Toys & Enrichment', 'Chew toys, fetch gear, puzzle feeders, and scratching posts.'],
      ['pet-health-wellness', 'Pet Health & Wellness', 'Flea/tick treatments, supplements, first-aid, and recovery items.'],
      ['pet-training-behaviour', 'Training & Behaviour', 'Clickers, treat pouches, gates, and deterrent sprays.'],
      ['pet-travel-outdoor-gear', 'Pet Travel & Outdoor Gear', 'Carriers, car seat covers, portable bowls, and life jackets.'],
      ['pet-clothing-accessories', 'Pet Clothing & Accessories', 'Jackets, boots, bandanas, cooling vests, and costumes.'],
      ['aquatics-reptiles-specialty-care', 'Aquatics, Reptiles & Specialty Care', 'Tank filters, heaters, lighting, and reptile habitat gear.'],
      ['pet-services', 'Pet Services', 'Vet care, grooming salons, boarding, daycare, and training classes.'],
    ],
  },
];
// Prices are PLACEHOLDERS, not verified supplier data. Configure real prices in the Phase 3 admin dashboard.
export const categories: Category[] = [
  { slug: 'beauty-personal-care', name: 'Beauty & Personal Care', blurb: 'Hair, skin and daily routine tools', color: '#cdb892', primary: true },
  { slug: 'pet-essentials', name: 'Pet Essentials', blurb: 'Grooming, feeding and walks', color: '#a9b0bd', primary: true },
  { slug: 'home-kitchen', name: 'Home & Kitchen', blurb: 'Prep, pour and clean with less effort', color: '#c9bba3', primary: true },
  { slug: 'travel-organization', name: 'Travel & Organization', blurb: 'Pack and carry in order', color: '#a3acba', primary: false },
  { slug: 'tech-everyday-accessories', name: 'Tech & Everyday Accessories', blurb: 'Desk and device helpers', color: '#b5baa6', primary: false },
  { slug: 'skincare', name: 'Skincare', blurb: 'Products and treatments for maintaining healthy skin.', color: '#d7bca7', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'makeup-cosmetics', name: 'Makeup / Cosmetics', blurb: 'Products used to enhance or add colour to the face.', color: '#d6a6a0', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'haircare', name: 'Haircare', blurb: 'Products and services for maintaining and styling hair.', color: '#c7ad8e', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'nail-care', name: 'Nail Care', blurb: 'Products and services for fingernails and toenails.', color: '#d4b5bb', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'fragrance', name: 'Fragrance', blurb: 'Scented products for the body.', color: '#d3bd99', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'bath-body-care', name: 'Bath & Body Care', blurb: 'Cleansing and body-care products.', color: '#b7c2b2', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'beauty-tools-accessories', name: 'Beauty Tools & Accessories', blurb: 'Appliances, brushes, and accessories used in beauty routines.', color: '#b8b1a7', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'eyebrow-eyelash-beauty', name: 'Eyebrow & Eyelash Beauty', blurb: 'Products and services focused on brows and lashes.', color: '#c1a99d', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'professional-beauty-services', name: 'Professional Beauty Services', blurb: 'Salon and spa treatments performed by professionals.', color: '#c3b4c6', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'personal-hygiene-feminine-care', name: 'Personal Hygiene & Feminine Care', blurb: 'Everyday cleanliness, intimate, oral, and sanitizing products.', color: '#bdc8c4', primary: false, parentSlug: 'beauty-personal-care' },
  { slug: 'mobile-phones-accessories', name: 'Mobile Phones & Accessories', blurb: 'Smartphones, basic phones, and mobile add-ons.', color: '#aebecb', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'computers-laptops', name: 'Computers & Laptops', blurb: 'Computers, tablets, monitors, storage, and peripherals.', color: '#aeb5c7', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'audio-sound-systems', name: 'Audio & Sound Systems', blurb: 'Headphones, earbuds, speakers, and home audio equipment.', color: '#b5acc5', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'television-home-entertainment', name: 'Television & Home Entertainment', blurb: 'TVs, projectors, streaming devices, and media accessories.', color: '#a7b9c6', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'photography-videography', name: 'Photography & Videography', blurb: 'Cameras, lenses, lighting, and stabilization gear.', color: '#b6b7c0', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'gaming-electronics', name: 'Gaming Electronics', blurb: 'Consoles, gaming PCs, monitors, and gaming accessories.', color: '#b7acd0', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'home-appliances', name: 'Home Appliances', blurb: 'Kitchen, cleaning, and climate-control appliances.', color: '#bac5b5', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'smart-home-electronics', name: 'Smart Home Electronics', blurb: 'Connected lighting, plugs, locks, and automation hubs.', color: '#b2c4c2', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'wearable-technology', name: 'Wearable Technology', blurb: 'Smartwatches, fitness trackers, smart rings, and smart glasses.', color: '#c3b4c6', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'power-charging-solutions', name: 'Power & Charging Solutions', blurb: 'Power banks, solar gear, UPS systems, stabilizers, and cables.', color: '#c9bd9e', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'networking-internet-devices', name: 'Networking & Internet Devices', blurb: 'Routers, modems, switches, and Wi-Fi hardware.', color: '#aabfc7', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'office-electronics', name: 'Office Electronics', blurb: 'Printers, scanners, projectors, and business machines.', color: '#b9c1bb', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'security-surveillance-electronics', name: 'Security & Surveillance Electronics', blurb: 'CCTV, alarms, video doorbells, and access control.', color: '#b4b8c4', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'personal-care-electronics', name: 'Personal Care Electronics', blurb: 'Grooming, oral care, hair styling, and health devices.', color: '#cbb4b4', primary: false, parentSlug: 'tech-everyday-accessories' },
  { slug: 'electronic-components-diy', name: 'Electronic Components & DIY', blurb: 'Circuit boards, sensors, connectors, and repair parts.', color: '#b9c3ad', primary: false, parentSlug: 'tech-everyday-accessories' },
  ...groupedCategories.flatMap(({ parentSlug, colors, entries }) => entries.map(([slug, name, blurb], index) => ({
    slug, name, blurb, color: colors[index % colors.length], primary: false, parentSlug,
  }))),
];
const seed: [string, string, string, number, boolean, string, string][] = [
  ['heatless-hair-curler-set', 'Heatless Hair Curler Set', 'haircare', 18, true, 'A soft curling rod you wear overnight to style hair without heat.', 'KCH-001'],
  ['silicone-scalp-massager', 'Silicone Scalp Massager', 'haircare', 9, true, 'A handheld silicone brush for use while shampooing.', 'KCH-002'],
  ['makeup-organizer', 'Makeup Organizer', 'beauty-tools-accessories', 24, false, 'A tiered tray for brushes, palettes and skincare.', 'KCH-003'],
  ['facial-headband-wristband-set', 'Facial Headband and Wristband Set', 'beauty-tools-accessories', 12, false, 'A soft band set that keeps hair back and sleeves dry while washing your face.', 'KCH-004'],
  ['adjustable-phone-stand', 'Adjustable Phone Stand', 'mobile-phones-accessories', 12, false, 'A desk stand with an adjustable viewing angle.', 'KCH-014'],
  ['laptop-stand', 'Laptop Stand', 'computers-laptops', 29, false, 'Raises your screen toward eye level for a better posture.', 'KCH-015'],
];
export const products: Product[] = seed.map(([slug, name, category, price, featured, short, sku]) => ({
  slug, name, category, short, price, featured,
  description: `${short} Full description and verified specifications will be added once supplier data is confirmed.`,
  features: [short, 'Specifications pending supplier confirmation'],
  sku, variants: ['Default'], inStock: true,
  specs: [{ label: 'Dimensions', value: 'To be confirmed' }, { label: 'Weight', value: 'To be confirmed' }, { label: 'Material', value: 'To be confirmed' }],
  shipping: 'Delivery estimates by destination appear here once supplier or carrier rates are configured.',
  returns: 'Return eligibility follows the store returns policy, to be published before launch.',
  seoTitle: `${name} | KACHI`, seoDescription: short, keywords: [name.toLowerCase()], published: true,
  imageAlt: `${name} product photo`,
}));
export const getProduct = (slug?: string) => products.find((p) => p.slug === slug && p.published);
export const getCategory = (slug?: string) => categories.find((c) => c.slug === slug);
