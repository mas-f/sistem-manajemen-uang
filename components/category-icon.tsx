import {
  Briefcase,
  Car,
  Coffee,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PlusCircle,
  Receipt,
  ShoppingBag,
  Smartphone,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
} from "lucide-react";
import type { CategoryIconKey } from "@/lib/validations/category";

const ICON_COMPONENTS: Record<
  CategoryIconKey,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  tag: Tag,
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  "heart-pulse": HeartPulse,
  film: Film,
  "graduation-cap": GraduationCap,
  landmark: Landmark,
  home: Home,
  coffee: Coffee,
  smartphone: Smartphone,
  briefcase: Briefcase,
  gift: Gift,
  laptop: Laptop,
  "trending-up": TrendingUp,
  "plus-circle": PlusCircle,
  wallet: Wallet,
};

export function CategoryIcon({
  name,
  className = "size-4 shrink-0 text-slate-400",
}: {
  name: string;
  className?: string;
}) {
  const Icon =
    ICON_COMPONENTS[name as CategoryIconKey] ?? ICON_COMPONENTS.tag;
  return <Icon className={className} strokeWidth={1.5} />;
}
