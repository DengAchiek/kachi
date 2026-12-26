export type Category = { slug: string; name: string; blurb: string; color: string; primary: boolean; parentSlug?: string };
export type Product = {
  slug: string; name: string; category: string; short: string; description: string; features: string[];
  price: number; priceVerified?: boolean; compareAt?: number; sku: string; variants: string[]; inStock: boolean; inventoryQty?: number;
  specs: { label: string; value: string }[]; shipping: string; returns: string;
  seoTitle: string; seoDescription: string; keywords: string[]; featured: boolean; published: boolean;
  image?: string; images?: string[]; imageAlt: string; video?: string;
};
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
];
const P = 'pet-essentials', H = 'home-kitchen', T = 'travel-organization';
const seed: [string, string, string, number, boolean, string][] = [
  ['heatless-hair-curler-set', 'Heatless Hair Curler Set', 'haircare', 18, true, 'A soft curling rod you wear overnight to style hair without heat.'],
  ['silicone-scalp-massager', 'Silicone Scalp Massager', 'haircare', 9, true, 'A handheld silicone brush for use while shampooing.'],
  ['makeup-organizer', 'Makeup Organizer', 'beauty-tools-accessories', 24, false, 'A tiered tray for brushes, palettes and skincare.'],
  ['facial-headband-wristband-set', 'Facial Headband and Wristband Set', 'beauty-tools-accessories', 12, false, 'A soft band set that keeps hair back and sleeves dry while washing your face.'],
  ['reusable-pet-hair-remover', 'Reusable Pet Hair Remover', P, 14, true, 'A roller that lifts pet hair from fabric with no refills.'],
  ['dog-grooming-brush', 'Dog Grooming Brush', P, 13, false, 'A brush for loosening shed fur and tangles.'],
  ['portable-pet-water-bottle', 'Portable Pet Water Bottle', P, 16, true, 'A leak-resistant bottle with a built-in drinking tray for walks.'],
  ['silicone-pet-feeding-mat', 'Silicone Pet Feeding Mat', P, 11, false, 'A wipe-clean mat that catches spills around bowls.'],
  ['manual-vegetable-chopper', 'Manual Vegetable Chopper', H, 22, true, 'A press-down chopper for onions, peppers and more. No power needed.'],
  ['oil-dispenser', 'Oil Dispenser', H, 15, true, 'A bottle for controlled pouring of oil or vinegar.'],
  ['reusable-cleaning-tool', 'Reusable Cleaning Tool', H, 10, false, 'A washable tool for kitchen and bathroom surfaces.'],
  ['travel-packing-cube-set', 'Travel Packing Cube Set', T, 26, false, 'Zip cubes that split a suitcase into clear sections.'],
  ['toiletry-organizer', 'Toiletry Organizer', T, 21, false, 'A hanging bag with compartments for bottles and tools.'],
  ['adjustable-phone-stand', 'Adjustable Phone Stand', 'mobile-phones-accessories', 12, false, 'A desk stand with an adjustable viewing angle.'],
  ['laptop-stand', 'Laptop Stand', 'computers-laptops', 29, false, 'Raises your screen toward eye level for a better posture.'],
];
export const products: Product[] = seed.map(([slug, name, category, price, featured, short], i) => ({
  slug, name, category, short, price, featured,
  description: `${short} Full description and verified specifications will be added once supplier data is confirmed.`,
  features: [short, 'Specifications pending supplier confirmation'],
  sku: `KCH-${String(i + 1).padStart(3, '0')}`, variants: ['Default'], inStock: true,
  specs: [{ label: 'Dimensions', value: 'To be confirmed' }, { label: 'Weight', value: 'To be confirmed' }, { label: 'Material', value: 'To be confirmed' }],
  shipping: 'Delivery estimates by destination appear here once supplier or carrier rates are configured.',
  returns: 'Return eligibility follows the store returns policy, to be published before launch.',
  seoTitle: `${name} | KACHI`, seoDescription: short, keywords: [name.toLowerCase()], published: true,
  imageAlt: `${name} product photo`,
}));
export const getProduct = (slug?: string) => products.find((p) => p.slug === slug && p.published);
export const getCategory = (slug?: string) => categories.find((c) => c.slug === slug);
