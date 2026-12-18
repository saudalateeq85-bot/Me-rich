import { Bot, Building2, Car, Cpu, Globe, LayoutDashboard, Rocket, Shirt, ShoppingBag, Store, Utensils, Briefcase } from "lucide-react";
import type { ServiceId } from "@/lib/data";

export const serviceIcons: Record<ServiceId, typeof Globe> = {
  websites: Globe,
  ecommerce: ShoppingBag,
  landing: Rocket,
  ai: Bot,
  apps: LayoutDashboard,
};

export const industryIcons: Record<string, typeof Globe> = {
  "Small businesses": Store,
  Startups: Cpu,
  Restaurants: Utensils,
  "Clothing brands": Shirt,
  "Real estate": Building2,
  "Car dealerships": Car,
  "E-commerce": ShoppingBag,
  "Established companies": Briefcase,
};

export function IconTile({ icon: Icon, className = "" }: { icon: typeof Globe; className?: string }) {
  return (
    <span
      className={`grid size-14 shrink-0 place-items-center rounded-2xl border border-violet/25 bg-gradient-to-br from-violet/25 to-indigo/5 text-violet ${className}`}
    >
      <Icon className="size-6" aria-hidden="true" />
    </span>
  );
}
