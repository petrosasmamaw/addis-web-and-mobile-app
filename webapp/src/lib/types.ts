/** Response shapes from docs/03-api-contract.md (mirrors backend DTOs). */
export type Role = 'customer' | 'shop' | 'electrician' | 'super_admin';
export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type Condition = 'new' | 'used' | 'refurbished';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type Sort = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

export interface User {
  id: string;
  role: Role;
  fullName: string;
  phone: string;
  email: string | null;
  telegramUsername: string | null;
  address: string | null;
  city: string | null;
  avatarUrl: string | null;
  shop?: {
    id: string;
    name: string;
    slug: string;
    status: ReviewStatus;
    rejectionReason: string | null;
    logoUrl: string | null;
  };
  electrician?: {
    id: string;
    headline: string | null;
    status: ReviewStatus;
    rejectionReason: string | null;
    isAvailable: boolean;
  };
}

export interface Session {
  user: User;
  accessToken: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  imageUrl?: string | null;
  children: Category[];
}
export interface Skill {
  id: number;
  name: string;
  slug: string;
  imageUrl?: string | null;
}

export interface ProductCard {
  id: string;
  slug: string;
  title: string;
  price: number;
  currency: string;
  isNegotiable: boolean;
  condition: Condition;
  stockStatus: StockStatus;
  coverImage: string | null;
  brand: string | null;
  shop: { name: string; slug: string; city: string };
  createdAt: string;
}

export interface ProductDetail extends Omit<ProductCard, 'coverImage' | 'shop'> {
  description: string | null;
  model: string | null;
  quantity: number | null;
  warrantyMonths: number | null;
  specs: Record<string, string>;
  viewCount: number;
  images: { id: string; url: string; position: number; isPrimary: boolean }[];
  category: { id: number; name: string; slug: string };
  shop: { name: string; slug: string; logoUrl: string | null; city: string };
  isFavorite?: boolean;
}

export interface Contact {
  name: string;
  phone: string;
  telegramUsername: string | null;
  address: string | null;
}

export interface ShopSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string;
  logoUrl: string | null;
  coverUrl: string | null;
  productCount: number;
  createdAt: string;
}

export interface ElectricianCard {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  city: string | null;
  headline: string | null;
  yearsExperience: number | null;
  serviceArea: string | null;
  isAvailable: boolean;
  skills: Skill[];
}
export interface ElectricianDetail extends ElectricianCard {
  bio: string | null;
  portfolio: { url: string; publicId: string }[];
  createdAt: string;
}

export interface SearchResult {
  products: ProductCard[];
  shops: { name: string; slug: string; city: string; logoUrl: string | null }[];
  electricians: ElectricianCard[];
}
