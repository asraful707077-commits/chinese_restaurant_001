import {
  BarChart3,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  Megaphone,
  Palette,
  Settings,
  Users,
  UtensilsCrossed,
  Globe,
  type LucideIcon,
} from 'lucide-react';
import type { Permission } from '../../types';

export interface AdminNavItem {
  id: string;
  label: string;
  permission?: Permission;
  badgeKey?: 'pendingOrders' | 'lowStock' | 'unreadNotifs' | 'pendingReviews';
}

export interface AdminNavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      { id: 'overview-dashboard', label: 'Dashboard', permission: 'dashboard.view' },
      { id: 'analytics-revenue', label: 'Analytics', permission: 'analytics.view' },
      { id: 'overview-reports', label: 'Reports', permission: 'analytics.view' },
      { id: 'system-audit', label: 'Activity Logs', permission: 'audit.view' },
    ],
  },
  {
    id: 'operations',
    label: 'Restaurant Operations',
    icon: ChefHat,
    items: [
      { id: 'ops-live', label: 'Live Orders', permission: 'orders.manage', badgeKey: 'pendingOrders' },
      { id: 'ops-orders', label: 'All Orders', permission: 'orders.manage' },
      { id: 'ops-history', label: 'Order History', permission: 'orders.manage' },
      { id: 'ops-kitchen', label: 'Kitchen Display (KDS)', permission: 'kitchen.manage' },
      { id: 'ops-delivery', label: 'Delivery Management', permission: 'orders.manage' },
      { id: 'ops-tables', label: 'Table Management', permission: 'tables.manage' },
      { id: 'ops-reservations', label: 'Reservations', permission: 'tables.manage' },
    ],
  },
  {
    id: 'menu',
    label: 'Menu & Products',
    icon: UtensilsCrossed,
    items: [
      { id: 'menu-all', label: 'All Food Items', permission: 'menu.manage' },
      { id: 'menu-add', label: 'Add New Dish', permission: 'menu.manage' },
      { id: 'menu-categories', label: 'Categories', permission: 'menu.manage' },
      { id: 'menu-ingredients', label: 'Ingredients', permission: 'inventory.manage', badgeKey: 'lowStock' },
      { id: 'menu-variations', label: 'Food Variations', permission: 'menu.manage' },
      { id: 'menu-addons', label: 'Add-ons & Extras', permission: 'menu.manage' },
      { id: 'menu-inventory', label: 'Inventory', permission: 'inventory.manage' },
      { id: 'menu-availability', label: 'Availability', permission: 'menu.manage' },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    icon: Users,
    items: [
      { id: 'cust-directory', label: 'Customer Directory', permission: 'customers.manage' },
      { id: 'cust-profiles', label: 'Customer Profiles', permission: 'customers.manage' },
      { id: 'cust-segments', label: 'Segmentation', permission: 'customers.manage' },
      { id: 'cust-feedback', label: 'Customer Feedback', permission: 'customers.manage' },
      { id: 'cust-reviews', label: 'Reviews & Ratings', permission: 'customers.manage', badgeKey: 'pendingReviews' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { id: 'mkt-promos', label: 'Promotions', permission: 'marketing.manage' },
      { id: 'mkt-coupons', label: 'Coupon Management', permission: 'marketing.manage' },
      { id: 'mkt-campaigns', label: 'Campaigns', permission: 'marketing.manage' },
      { id: 'mkt-loyalty', label: 'Loyalty Program', permission: 'marketing.manage' },
      { id: 'mkt-featured', label: 'Featured Dishes', permission: 'marketing.manage' },
      { id: 'mkt-newsletter', label: 'Newsletter', permission: 'marketing.manage' },
    ],
  },
  {
    id: 'cms',
    label: 'Website CMS',
    icon: Globe,
    items: [
      { id: 'cms-homepage', label: 'Homepage Builder', permission: 'cms.edit' },
      { id: 'cms-header', label: 'Header & Navigation', permission: 'cms.edit' },
      { id: 'cms-hero', label: 'Hero Section', permission: 'cms.edit' },
      { id: 'cms-pages', label: 'Page Manager', permission: 'cms.edit' },
      { id: 'cms-sections', label: 'Section Manager', permission: 'cms.edit' },
      { id: 'cms-showcase', label: 'Food Showcase', permission: 'cms.edit' },
      { id: 'cms-gallery', label: 'Gallery Manager', permission: 'cms.edit' },
      { id: 'cms-testimonials', label: 'Testimonials', permission: 'cms.edit' },
      { id: 'cms-footer', label: 'Footer Manager', permission: 'cms.edit' },
      { id: 'cms-popup', label: 'Popup Manager', permission: 'cms.edit' },
      { id: 'cms-seo', label: 'SEO Manager', permission: 'cms.edit' },
      { id: 'cms-media', label: 'Media Library', permission: 'cms.edit' },
      { id: 'cms-versions', label: 'Version History', permission: 'cms.edit' },
    ],
  },
  {
    id: 'design',
    label: 'Design & Appearance',
    icon: Palette,
    items: [
      { id: 'design-palette', label: 'Global Palette', permission: 'design.manage' },
      { id: 'design-typography', label: 'Typography', permission: 'design.manage' },
      { id: 'design-themes', label: 'Theme Manager', permission: 'design.manage' },
      { id: 'design-morning', label: 'Morning Theme', permission: 'design.manage' },
      { id: 'design-afternoon', label: 'Afternoon Theme', permission: 'design.manage' },
      { id: 'design-evening', label: 'Evening Theme', permission: 'design.manage' },
      { id: 'design-night', label: 'Night Theme', permission: 'design.manage' },
      { id: 'design-shapes', label: 'Shape & Radius', permission: 'design.manage' },
      { id: 'design-buttons', label: 'Button Styles', permission: 'design.manage' },
      { id: 'design-cards', label: 'Card Design', permission: 'design.manage' },
      { id: 'design-motion', label: 'Animation & Layout', permission: 'design.manage' },
    ],
  },
  {
    id: 'finance',
    label: 'Financial Management',
    icon: CreditCard,
    items: [
      { id: 'fin-revenue', label: 'Revenue', permission: 'finance.view' },
      { id: 'fin-expenses', label: 'Expenses', permission: 'finance.manage' },
      { id: 'fin-payments', label: 'Payments', permission: 'finance.view' },
      { id: 'fin-refunds', label: 'Refunds', permission: 'finance.manage' },
      { id: 'fin-tax', label: 'Tax Management', permission: 'finance.view' },
      { id: 'fin-discounts', label: 'Discounts', permission: 'finance.view' },
      { id: 'fin-reports', label: 'Financial Reports', permission: 'finance.view' },
    ],
  },
  {
    id: 'system',
    label: 'System Settings',
    icon: Settings,
    items: [
      { id: 'sys-general', label: 'General Settings', permission: 'settings.manage' },
      { id: 'sys-info', label: 'Restaurant Info', permission: 'settings.manage' },
      { id: 'sys-hours', label: 'Opening Hours', permission: 'settings.manage' },
      { id: 'sys-delivery', label: 'Delivery Settings', permission: 'settings.manage' },
      { id: 'sys-payment', label: 'Payment Settings', permission: 'settings.manage' },
      { id: 'sys-notifs', label: 'Notifications', permission: 'settings.manage' },
      { id: 'sys-staff', label: 'Users & Roles', permission: 'staff.manage' },
      { id: 'sys-perms', label: 'Permissions Matrix', permission: 'staff.manage' },
      { id: 'sys-security', label: 'Security', permission: 'settings.manage' },
      { id: 'sys-backup', label: 'Database & Backup', permission: 'backup.manage' },
    ],
  },
];

export const ANALYTICS_TABS = [
  { id: 'revenue', label: 'Revenue', icon: BarChart3 },
  { id: 'orders', label: 'Orders', icon: ChefHat },
  { id: 'products', label: 'Products', icon: UtensilsCrossed },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'financials', label: 'Financials', icon: CreditCard },
  { id: 'operations', label: 'Operations', icon: LayoutDashboard },
] as const;
