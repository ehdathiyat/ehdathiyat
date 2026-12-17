
(() => {
  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session) {
      window.location.assign("dashboard.html");
    }
  });
})();
