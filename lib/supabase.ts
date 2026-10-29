import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Shop/cart work without credentials while you finish the Supabase setup.
export const supabase = url && key ? createClient(url, key) : null;
