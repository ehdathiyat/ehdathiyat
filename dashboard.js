
(() => {
  "use strict";

  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  const dashboardTitle = document.getElementById("dashboard-title");
  const welcomeMessage = document.getElementById("welcome-message");
  const dashboardContent = document.getElementById("dashboard-content");
  const dashboardMessage = document.getElementById("dashboard-message");
  const logoutButton = document.getElementById("logout-button");

  let supabaseClient = null;

  function showDashboardMessage(message, type = "info") {
    dashboardMessage.textContent = message;
    dashboardMessage.className = `message ${type}`;
  }

  function showAccessDenied(message) {
    dashboardTitle.textContent = "تعذر فتح لوحة التحكم";
    welcomeMessage.textContent = message;
    dashboardContent.textContent = "";
    logoutButton.classList.remove("hidden");
  }

  function renderDashboard(profile) {
    const roles = {
      owner: {
        title: "لوحة المالكة",
        description: "مرحبًا بكِ في إدارة منصة إحداثيات."
      },
      editor: {
        title: "لوحة المحرر",
        description: "مرحبًا بك في إدارة المحتوى والتحرير."
      },
      contributor: {
        title: "لوحة المساهم",
        description: "مرحبًا بك في مساحة فريق إحداثيات."
      }
    };

    const role = roles[profile.role];

    if (!role) {
      showAccessDenied("نوع الحساب غير معروف. يرجى التواصل مع إدارة المنصة.");
      return;
    }

    dashboardTitle.textContent = role.title;

    welcomeMessage.textContent =
      `مرحبًا ${profile.full_name || "بك"}، تم تسجيل الدخول بنجاح.`;

    dashboardContent.textContent = role.description;
    logoutButton.classList.remove("hidden");

    // إبلاغ ملفات الإدارة بأن لوحة التحكم أصبحت جاهزة
    window.dispatchEvent(
      new CustomEvent("ehdathiyat:dashboard-ready", {
        detail: { role: profile.role }
      })
    );
  }

  async function initializeDashboard() {
    if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
      showAccessDenied("تعذر الاتصال بقاعدة البيانات. راجعي إعدادات الاتصال.");
      return;
    }

    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    try {
      const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData.session;

      if (!session) {
        window.location.replace("index.html");
        return;
      }

      const { data: profile, error: profileError } =
        await supabaseClient
          .from("profiles")
          .select("full_name, role, approval_status")
          .eq("id", session.user.id)
          .single();

      if (profileError || !profile) {
        await supabaseClient.auth.signOut();
        window.location.replace("index.html");
        return;
      }

      if (profile.approval_status !== "approved") {
        await supabaseClient.auth.signOut();
        window.location.replace("index.html");
        return;
      }

      renderDashboard(profile);

    } catch (error) {
      showAccessDenied(
        error.message || "حدث خطأ أثناء التحقق من الحساب."
      );
    }
  }

  logoutButton.addEventListener("click", async () => {
    if (!supabaseClient) {
      window.location.replace("index.html");
      return;
    }

    logoutButton.disabled = true;
    logoutButton.textContent = "جارٍ تسجيل الخروج...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      showDashboardMessage(error.message, "error");
      logoutButton.disabled = false;
      logoutButton.textContent = "تسجيل الخروج";
      return;
    }

    window.location.replace("index.html");
  });

  initializeDashboard();
})();
