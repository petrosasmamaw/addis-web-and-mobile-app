import type { Condition, ReviewStatus, Role, StockStatus } from './types';

export type ProductStatus = 'draft' | 'published' | 'archived' | 'hidden';
export type StatusCounts = Record<ProductStatus, number>;

export interface Daily {
  date: string;
  views: number;
  contactClicks: number;
}
export interface TopProduct {
  id: string;
  title: string;
  slug: string;
  status: ProductStatus;
  views: number;
  contactClicks: number;
}
export interface ShopStats {
  days: number;
  totals: { products: number; views: number; contactClicks: number; shopViews: number };
  daily: Daily[];
  topProducts: TopProduct[];
}

export interface MyShop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string;
  logoUrl: string | null;
  coverUrl: string | null;
  status: ReviewStatus;
  rejectionReason: string | null;
  productCounts: StatusCounts;
}

export interface OwnProductRow {
  id: string;
  slug: string;
  title: string;
  price: number | string;
  currency: string;
  status: ProductStatus;
  hiddenReason: string | null;
  stockStatus: StockStatus;
  coverImage: string | null;
  viewCount: number;
  imageCount?: number;
  updatedAt?: string;
  createdAt: string;
}

export interface ProductImage {
  id: string;
  url: string;
  position: number;
  isPrimary: boolean;
}
export interface OwnProduct {
  id: string;
  slug: string;
  title: string;
  categoryId: number;
  description: string | null;
  brand: string | null;
  model: string | null;
  price: number;
  currency: string;
  isNegotiable: boolean;
  condition: Condition;
  stockStatus: StockStatus;
  quantity: number | null;
  warrantyMonths: number | null;
  specs: Record<string, string> | null;
  status: ProductStatus;
  hiddenReason: string | null;
  viewCount: number;
  images: ProductImage[];
}
export interface ProductInput {
  title: string;
  categoryId: number;
  brand?: string | null;
  model?: string | null;
  price: number;
  isNegotiable?: boolean;
  condition: Condition;
  stockStatus: StockStatus;
  quantity?: number | null;
  warrantyMonths?: number | null;
  description?: string | null;
  specs?: Record<string, string>;
  status?: Exclude<ProductStatus, 'hidden'>;
}

export interface PortfolioItem {
  url: string;
  publicId: string;
}
export interface MyElectrician {
  id: string;
  fullName: string;
  city: string | null;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  yearsExperience: number | null;
  serviceArea: string | null;
  isAvailable: boolean;
  skills: { id: number; name: string; slug: string }[];
  portfolio: PortfolioItem[];
  status: ReviewStatus;
  rejectionReason: string | null;
}

// ---------- admin ----------
export interface Owner {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  telegramUsername: string | null;
  address: string | null;
  isActive: boolean;
}
export interface AdminShop {
  id: string;
  name: string;
  slug: string;
  city: string;
  description: string | null;
  logoUrl: string | null;
  status: ReviewStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  productCount: number;
  views30d: number;
  contactClicks30d: number;
  owner: Owner;
}
export interface AdminShopDetail extends AdminShop {
  productCounts: StatusCounts;
  stats: ShopStats;
}
export interface AdminElectrician extends Omit<MyElectrician, 'skills'> {
  userId: string;
  phone: string;
  email: string | null;
  telegramUsername: string | null;
  address: string | null;
  isActive: boolean;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  skills: { id: number; name: string; slug?: string }[];
  views30d: number;
  contactClicks30d: number;
}
export interface AdminProduct {
  id: string;
  slug: string;
  title: string;
  price: string | number;
  currency: string;
  status: ProductStatus;
  hiddenReason: string | null;
  stockStatus: StockStatus;
  viewCount: number;
  coverImage: string | null;
  createdAt: string;
  shop: { id: string; name: string; slug: string };
  category: { id: number; name: string };
}
export interface AdminUser {
  id: string;
  role: Role;
  fullName: string;
  phone: string;
  email: string | null;
  city: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
export interface AuditEntry {
  id: number;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, unknown> | null;
  actor: { id: string; fullName: string } | null;
  createdAt: string;
}
export interface AdminDashboard {
  counts: Record<
    | 'users'
    | 'customers'
    | 'inactiveUsers'
    | 'shops'
    | 'approvedShops'
    | 'electricians'
    | 'approvedElectricians'
    | 'products'
    | 'publishedProducts'
    | 'hiddenProducts',
    number
  >;
  pending: { shops: number; electricians: number };
  signups: { date: string; count: number }[];
  topShops: { id: string; name: string; slug: string; views: number }[];
  topElectricians: { id: string; fullName: string; views: number; contactClicks: number }[];
  activity: Record<
    | 'productViews'
    | 'productContactClicks'
    | 'shopViews'
    | 'shopContactClicks'
    | 'electricianViews'
    | 'electricianContactClicks',
    { total: number; last30d: number }
  >;
}
export interface AdminCategory {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  icon: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}
export interface AdminSkill {
  id: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  isActive: boolean;
}
export type ApprovalAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

export interface AdminShopStats {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  suspended: number;
  products: number;
  publishedProducts: number;
  hiddenProducts: number;
  views30d: number;
  contactClicks30d: number;
}
export interface AdminElectricianStats {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  suspended: number;
  available: number;
  withSkills: number;
  views30d: number;
  contactClicks30d: number;
}
interface NewProviderAccount {
  fullName: string;
  phone: string;
  password: string;
  email?: string;
  telegramUsername?: string;
  address?: string;
}
export interface NewShopAccount extends NewProviderAccount {
  shopName: string;
  city: string;
  description?: string;
}
export interface NewElectricianAccount extends NewProviderAccount {
  city?: string;
  headline?: string;
}
