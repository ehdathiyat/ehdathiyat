
(() => {
  "use strict";

  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  const title = document.getElementById("dashboard-title");
  const welcome = document.getElementById("welcome-message");
  const content = document.getElementById("dashboard-content");
  const message = document.getElementById("dashboard-message");
  const logoutButton = document.getElementById("logout-button");

  if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
    title.textContent = "تعذر الاتصال";
    welcome.textContent = "إعدادات الاتصال غير مكتملة.";
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const roleSettings = {
    owner: {
      title: "لوحة المالكة",
      description: "إدارة منصة إحداثيات والإشراف الكامل على أعمالها."
    },
    editor: {
      title: "لوحة المحرر",
      description: "إدارة المقالات والمحتوى والمواد المنشورة."
    },
    contributor: {
      title: "لوحة المساهم",
      description: "مساحة إعداد المقالات وإرسالها للمراجعة."
    }
  };

  function showError(text) {
    title.textContent = "تعذر فتح لوحة التحكم";
    welcome.textContent = text;
    content.textContent = "";
    message.textContent = "";
  }

  async function initialize() {
    try {
      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData.session) {
        window.location.replace("index.html");
        return;
      }

      const userId = sessionData.session.user.id;

      const { data: profile, error: profileError } =
        await client
          .from("profiles")
          .select("full_name, role, approval_status")
          .eq("id", userId)
          .single();

      if (profileError || !profile) {
        await client.auth.signOut();
        window.location.replace("index.html");
        return;
      }

      if (profile.approval_status !== "approved") {
        await client.auth.signOut();
        window.location.replace("index.html");
        return;
      }

      const settings = roleSettings[profile.role];

      if (!settings) {
        await client.auth.signOut();
        showError("نوع الحساب غير معروف. تواصلي مع الإدارة.");
        return;
      }

      title.textContent = settings.title;
      welcome.textContent =
        `مرحبًا ${profile.full_name || "بك"}، تم تسجيل الدخول بنجاح.`;

      content.textContent = settings.description;

    } catch (error) {
      showError(error.message || "حدث خطأ أثناء تحميل لوحة التحكم.");
    }
  }

  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "جارٍ تسجيل الخروج...";

    try {
      const { error } = await client.auth.signOut();

      if (error) throw error;

      window.location.replace("index.html");

    } catch (error) {
      message.textContent = error.message || "تعذر تسجيل الخروج.";
      logoutButton.disabled = false;
      logoutButton.textContent = "تسجيل الخروج";
    }
  });

  initialize();
})();
