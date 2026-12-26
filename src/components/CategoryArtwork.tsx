import { Bath, BatteryCharging, Brush, Camera, CircuitBoard, Droplets, FlaskConical, Gamepad2, Headphones, Home, Laptop, Lightbulb, Luggage, Monitor, Network, Paintbrush, PawPrint, Printer, Scissors, ShieldPlus, Smartphone, Sparkles, Tv, WandSparkles, Watch } from 'lucide-react';
import { getCategory } from '../data/products';

const icons = {
  'beauty-personal-care': Sparkles,
  'pet-essentials': PawPrint,
  'home-kitchen': Home,
  'travel-organization': Luggage,
  'tech-everyday-accessories': Smartphone,
  skincare: Droplets,
  'makeup-cosmetics': Paintbrush,
  haircare: Scissors,
  'nail-care': Sparkles,
  fragrance: FlaskConical,
  'bath-body-care': Bath,
  'beauty-tools-accessories': Brush,
  'eyebrow-eyelash-beauty': WandSparkles,
  'professional-beauty-services': Sparkles,
  'personal-hygiene-feminine-care': ShieldPlus,
  'mobile-phones-accessories': Smartphone,
  'computers-laptops': Laptop,
  'audio-sound-systems': Headphones,
  'television-home-entertainment': Tv,
  'photography-videography': Camera,
  'gaming-electronics': Gamepad2,
  'home-appliances': Monitor,
  'smart-home-electronics': Lightbulb,
  'wearable-technology': Watch,
  'power-charging-solutions': BatteryCharging,
  'networking-internet-devices': Network,
  'office-electronics': Printer,
  'security-surveillance-electronics': ShieldPlus,
  'personal-care-electronics': Sparkles,
  'electronic-components-diy': CircuitBoard,
};

export default function CategoryArtwork({ category, size = 28, className = '' }: { category: string; size?: number; className?: string }) {
  const parent = getCategory(category)?.parentSlug;
  const Icon = icons[category as keyof typeof icons] ?? (parent ? icons[parent as keyof typeof icons] : undefined) ?? Sparkles;
  return <Icon aria-hidden="true" size={size} strokeWidth={1.5} className={className} />;
}
