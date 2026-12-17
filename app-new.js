
(() => {
  "use strict";

  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
    console.error("إعدادات Supabase غير مكتملة.");
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  async function checkUser() {
    try {
      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData.session;

      if (!session) return;

      const { data: profile, error: profileError } =
        await client
          .from("profiles")
          .select("full_name, role, approval_status")
          .eq("id", session.user.id)
          .single();

      if (profileError || !profile) {
        await client.auth.signOut();
        alert("تعذر العثور على ملف الحساب.");
        return;
      }

      if (profile.approval_status !== "approved") {
        await client.auth.signOut();
        alert("الحساب غير معتمد حتى الآن.");
        return;
      }

      const allowedRoles = ["owner", "editor", "contributor"];

      if (!allowedRoles.includes(profile.role)) {
        await client.auth.signOut();
        alert("نوع الحساب غير مسموح له بالدخول.");
        return;
      }

      window.location.replace("dashboard.html");

    } catch (error) {
      console.error("خطأ في التحقق من الحساب:", error);
    }
  }

  checkUser();
})();
