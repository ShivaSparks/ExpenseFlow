import {
  BookOpen,
  Bus,
  Car,
  Cloud,
  Coffee,
  CreditCard,
  Dumbbell,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  Headphones,
  Heart,
  Home,
  Music,
  Navigation,
  Package,
  Play,
  Repeat,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Tv,
  UtensilsCrossed,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryIconName } from '../types/domain';

export const CATEGORY_ICON_MAP: Record<CategoryIconName, LucideIcon> = {
  coffee: Coffee,
  utensils: UtensilsCrossed,
  package: Package,
  bus: Bus,
  navigation: Navigation,
  sparkles: Sparkles,
  'graduation-cap': GraduationCap,
  tag: Tag,
  zap: Zap,
  'shopping-bag': ShoppingBag,
  film: Film,
  heart: Heart,
  'book-open': BookOpen,
  music: Music,
  tv: Tv,
  play: Play,
  headphones: Headphones,
  'gamepad-2': Gamepad2,
  wifi: Wifi,
  smartphone: Smartphone,
  cloud: Cloud,
  repeat: Repeat,
  dumbbell: Dumbbell,
  home: Home,
  car: Car,
  'credit-card': CreditCard,
  gift: Gift,
};

export const CATEGORY_ICON_OPTIONS: { value: CategoryIconName; label: string }[] = [
  { value: 'coffee', label: 'Coffee / Street Food' },
  { value: 'utensils', label: 'Delivery / Meal' },
  { value: 'package', label: 'Vending / Snack' },
  { value: 'bus', label: 'Bus / Transit' },
  { value: 'navigation', label: 'Auto / Ride' },
  { value: 'car', label: 'Cab / Fuel' },
  { value: 'sparkles', label: 'Outing / Social' },
  { value: 'music', label: 'Music / Spotify' },
  { value: 'tv', label: 'TV / Netflix / OTT' },
  { value: 'play', label: 'YouTube / Video' },
  { value: 'headphones', label: 'Audio / Podcasts' },
  { value: 'gamepad-2', label: 'Gaming / Steam' },
  { value: 'cloud', label: 'Cloud / AI / SaaS' },
  { value: 'repeat', label: 'Subscription' },
  { value: 'wifi', label: 'Wi-Fi / Internet' },
  { value: 'smartphone', label: 'Mobile / Recharge' },
  { value: 'film', label: 'Movies / Cinema' },
  { value: 'graduation-cap', label: 'Academic / Fees' },
  { value: 'book-open', label: 'Books / Notes' },
  { value: 'shopping-bag', label: 'Shopping' },
  { value: 'dumbbell', label: 'Gym / Fitness' },
  { value: 'home', label: 'Hostel / Rent' },
  { value: 'credit-card', label: 'Bills / Card' },
  { value: 'gift', label: 'Gifts' },
  { value: 'heart', label: 'Health / Medical' },
  { value: 'zap', label: 'Utilities / Quick' },
  { value: 'tag', label: 'Misc / Tag' },
];

const ICON_KEYWORD_RULES: [RegExp, CategoryIconName][] = [
  [/spotify|music|gaana|jiosaavn|apple music|wynk|song/i, 'music'],
  [/netflix|prime|hotstar|disney|sonyliv|zee5|tv|ott|hulu/i, 'tv'],
  [/youtube|\byt\b|twitch|video|vimeo/i, 'play'],
  [/podcast|headphone|airpod|earphone|audio|audible/i, 'headphones'],
  [/steam|game|gaming|valorant|bgmi|ps5|xbox|nintendo|epic/i, 'gamepad-2'],
  [/icloud|onedrive|dropbox|chatgpt|openai|claude|gemini|notion|figma|cloud|ai/i, 'cloud'],
  [/wifi|broadband|jiofiber|act|internet|fiber/i, 'wifi'],
  [/jio|airtel|vi\b|bsnl|recharge|mobile|sim|phone/i, 'smartphone'],
  [/sub|subscript|membership|plan/i, 'repeat'],
  [/gym|fitness|cult|workout|protein|sport/i, 'dumbbell'],
  [/hostel|rent|pg\b|room|flat|mess/i, 'home'],
  [/uber|ola|rapido|cab|petrol|fuel|car/i, 'car'],
  [/bus|metro|train|shuttle|transit/i, 'bus'],
  [/auto|rickshaw|ride/i, 'navigation'],
  [/java|coffee|chai|tea|canteen|cafe|starbucks/i, 'coffee'],
  [/zomato|swiggy|food|biryani|pizza|burger|dinner|lunch|breakfast/i, 'utensils'],
  [/vend|snack|chips|biscuit|maggi/i, 'package'],
  [/movie|cinema|pvr|inox|imax/i, 'film'],
  [/exam|fee|tuition|college|sem/i, 'graduation-cap'],
  [/book|xerox|print|stationery|notes/i, 'book-open'],
  [/shop|amazon|flipkart|myntra|clothes|shoe/i, 'shopping-bag'],
  [/med|pharmacy|doctor|health|clinic/i, 'heart'],
  [/gift|birthday|present/i, 'gift'],
  [/card|emi|bill/i, 'credit-card'],
  [/electric|power|water|utility/i, 'zap'],
];

export function suggestIconForCategoryName(name: string): CategoryIconName | null {
  const clean = name.trim();
  if (!clean) return null;
  for (const [pattern, icon] of ICON_KEYWORD_RULES) {
    if (pattern.test(clean)) return icon;
  }
  return null;
}

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
  style,
}: {
  name: CategoryIconName;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = CATEGORY_ICON_MAP[name] ?? Tag;
  return <Icon className={className} style={style} strokeWidth={1.75} aria-hidden="true" />;
}
