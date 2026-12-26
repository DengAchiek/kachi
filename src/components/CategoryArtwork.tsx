import { Bath, Brush, Droplets, FlaskConical, Home, Luggage, Paintbrush, PawPrint, Scissors, ShieldPlus, Smartphone, Sparkles, WandSparkles } from 'lucide-react';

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
};

export default function CategoryArtwork({ category, size = 28, className = '' }: { category: string; size?: number; className?: string }) {
  const Icon = icons[category as keyof typeof icons] ?? Sparkles;
  return <Icon aria-hidden="true" size={size} strokeWidth={1.5} className={className} />;
}
