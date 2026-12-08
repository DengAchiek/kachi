import { Home, Luggage, PawPrint, Smartphone, Sparkles } from 'lucide-react';

const icons = {
  'beauty-personal-care': Sparkles,
  'pet-essentials': PawPrint,
  'home-kitchen': Home,
  'travel-organization': Luggage,
  'tech-everyday-accessories': Smartphone,
};

export default function CategoryArtwork({ category, size = 28, className = '' }: { category: string; size?: number; className?: string }) {
  const Icon = icons[category as keyof typeof icons] ?? Sparkles;
  return <Icon aria-hidden="true" size={size} strokeWidth={1.5} className={className} />;
}
