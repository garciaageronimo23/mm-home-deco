import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  unit_label: string;
  stock: number;
  image_url: string;
  active: boolean;
};

export type Settings = {
  id: number;
  whatsapp_number: string;
  instagram: string;
  bank_alias: string;
  bank_cbu: string;
};
