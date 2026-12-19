export interface User {
  id: number;
  email: string;
  name: string;
  role: 'client' | 'admin';
  created_at: string;
}

export interface Service {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  delivery_days: number;
  price_type?: 'price' | 'budget';
  /** 0 — услуга скрыта из публичного каталога, но не удалена */
  is_active?: number;
}

export interface Order {
  id: number;
  client_email: string;
  client_name: string;
  service_id: number;
  service_name: string;
  price: number;
  status: 'pending' | 'accepted' | 'in_progress' | 'testing' | 'completed' | 'delivered' | 'cancelled';
  progress: number;
  automated_report: string;
  billing_status: 'unpaid' | 'paid';
  requires_payment_approval?: number;
  is_payment_approved?: number;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: number;
  user_email: string;
  title: string;
  message: string;
  read: number; // 0 or 1
  created_at: string;
}

export interface PortfolioProject {
  id: number;
  title: string;
  description: string;
  category: string;
  image_url: string;
  client_name?: string;
  link?: string;
  created_at: string;
}

export interface PaymentGateway {
  id: string;
  name: string;
  is_enabled: boolean;
  merchant_id?: string;
  api_key?: string;
  provider: 'yookassa' | 'robokassa' | 'manual' | 'crypto';
  description?: string;
}

export type TechCategory = 'frontend' | 'backend' | 'db' | 'sec' | 'other';

export interface Technology {
  id: number;
  name: string;
  category: TechCategory;
  version: string;
  description: string;
  icon: string;
  sort_order: number;
  is_visible: number;
}

export type AdProvider = 'adfox' | 'yandex_rsya' | 'custom_code' | 'direct';

export interface AdConfig {
  // adfox
  owner_id?: string;
  p1?: string;
  p2?: string;
  // yandex_rsya
  block_id?: string;
  // custom_code
  html?: string;
  // adfox / yandex_rsya / custom_code
  height?: number;
  // direct
  title?: string;
  text?: string;
  image_url?: string;
  link?: string;
  advertiser?: string;
  erid?: string;
  button_text?: string;
  start_date?: string;
  end_date?: string;
}

export interface AdIntegration {
  id: number;
  provider: AdProvider;
  name: string;
  is_enabled: boolean;
  config: AdConfig;
  created_at?: string;
}
