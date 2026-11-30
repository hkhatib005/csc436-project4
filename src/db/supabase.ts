import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types.js';

export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Database environment variables are missing');

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
