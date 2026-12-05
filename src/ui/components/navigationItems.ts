import { Bell, Home, Settings, Users, type LucideIcon } from 'lucide-react';

export type NavTab = 'home' | 'customers' | 'reminders' | 'settings';

export interface NavigationItem {
  id: NavTab;
  label: string;
  mobileLabel: string;
  ariaLabel: string;
  icon: LucideIcon;
}

export const navigationItems: NavigationItem[] = [
  {
    id: 'home',
    label: 'Beranda',
    mobileLabel: 'Beranda',
    ariaLabel: 'Halaman Beranda',
    icon: Home,
  },
  {
    id: 'customers',
    label: 'Pelanggan',
    mobileLabel: 'Pelanggan',
    ariaLabel: 'Halaman Pelanggan',
    icon: Users,
  },
  {
    id: 'reminders',
    label: 'Pengingat WA',
    mobileLabel: 'Pengingat',
    ariaLabel: 'Halaman Pengingat',
    icon: Bell,
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    mobileLabel: 'Pengaturan',
    ariaLabel: 'Halaman Pengaturan',
    icon: Settings,
  },
];
