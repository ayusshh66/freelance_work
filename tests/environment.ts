// Tests always use an isolated database and mocked network, even with a developer environment.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://store.example.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = crypto.randomUUID();
process.env.SUPABASE_SERVICE_ROLE_KEY = crypto.randomUUID();
process.env.JB_SITE_URL = "https://store.example.test";
