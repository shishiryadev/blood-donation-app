import { createClient, SupabaseClient } from '@supabase/supabase-js';
let client: SupabaseClient | undefined;
export const supabase = (url: string, key: string) => client ??= createClient(url, key, { auth: { flowType: 'pkce' } });
export const ADMIN = 'yadavshishir2001@gmail.com';
