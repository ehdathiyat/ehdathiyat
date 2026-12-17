
const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

const messageBox = document.getElementById("message");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");

let supabaseClient = null;

function showMessage(message, type = "info") {
  messageBox.textContent = message;
  messageBox.className = `message ${type}`;
}

function setLoading(button, loading, text) {
  button.disabled = loading;
  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = text;
  } else {
    button.textContent = button.dataset.originalText || text;
  }
}

if (
  SUPABASE_URL &&
  SUPABASE_KEY &&
  window.supabase
) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );
} else {
  showMessage(
    "يلزم إعداد رابط المشروع والمفتاح العام في ملف config.js.",
    "error"
  );
}

// إظهار وإخفاء كلمة المرور
document.getElementById("toggle-password").addEventListener("click", () => {
  const password = document.getElementById("password");
  const button = document.getElementById("toggle-password");

  password.type =
    password.type === "password" ? "text" : "password";

  button.textContent =
    password.type === "password" ? "◉" : "◎";
});

// الانتقال إلى نموذج إنشاء الحساب
document.getElementById("show-signup").addEventListener("click", () => {
  loginForm.classList.add("hidden");
  document.querySelector(".signup-line").classList.add("hidden");
  signupForm.classList.remove("hidden");
  showMessage("");
});

// العودة إلى تسجيل الدخول
document.getElementById("back-login").addEventListener("click", () => {
  signupForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  document.querySelector(".signup-line").classList.remove("hidden");
  showMessage("");
});

// تسجيل الدخول
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!supabaseClient) {
    showMessage("إعدادات الاتصال غير مكتملة.", "error");
    return;
  }

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const button = document.getElementById("login-button");

  setLoading(button, true, "جارٍ التحقق...");

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    const user = data.user;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("full_name, role, approval_status")
        .eq("id", user.id)
        .single();

    if (profileError || !profile) {
      await supabaseClient.auth.signOut();
      throw new Error("تعذر العثور على ملف الحساب. يرجى التواصل مع الإدارة.");
    }

    if (profile.approval_status === "pending") {
      await supabaseClient.auth.signOut();
      showMessage(
        "حسابك قيد المراجعة. ستتمكن من الدخول بعد اعتماد الإدارة.",
        "warning"
      );
      return;
    }

    if (profile.approval_status === "rejected") {
      await supabaseClient.auth.signOut();
      showMessage(
        "نعتذر، لم تتم الموافقة على طلب الانضمام. يرجى التواصل مع الإدارة.",
        "error"
      );
      return;
    }

    if (profile.approval_status !== "approved") {
      await supabaseClient.auth.signOut();
      showMessage("حالة الحساب غير معروفة. تواصل مع الإدارة.", "error");
      return;
    }

    showMessage(
      `مرحبًا ${profile.full_name || "بك"}، تم التحقق من حسابك بنجاح. مساحة الفريق قيد التجهيز.`,
      "success"
    );

  } catch (error) {
    showMessage(error.message || "حدث خطأ أثناء تسجيل الدخول.", "error");
  } finally {
    setLoading(button, false);
  }
});

// إنشاء حساب وطلب الانضمام
signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!supabaseClient) {
    showMessage("إعدادات الاتصال غير مكتملة.", "error");
    return;
  }

  const fullName = document.getElementById("full-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const button = document.getElementById("signup-button");

  if (!fullName) {
    showMessage("يرجى كتابة الاسم بالكامل.", "error");
    return;
  }

  setLoading(button, true, "جارٍ إرسال الطلب...");

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      await supabaseClient.auth.signOut();
    }

    signupForm.classList.add("hidden");
    loginForm.classList.remove("hidden");
    document.querySelector(".signup-line").classList.remove("hidden");

    showMessage(
      "تم إرسال طلب إنشاء الحساب. راجعي بريدك الإلكتروني لتأكيده، وانتظري مراجعة الإدارة واعتماد طلب الانضمام.",
      "success"
    );

  } catch (error) {
    showMessage(error.message || "تعذر إرسال طلب الانضمام.", "error");
  } finally {
    setLoading(button, false);
  }
});

// استعادة كلمة المرور
document.getElementById("forgot-password").addEventListener("click", async () => {
  if (!supabaseClient) {
    showMessage("إعدادات الاتصال غير مكتملة.", "error");
    return;
  }

  const email = document.getElementById("email").value.trim();

  if (!email) {
    showMessage("اكتبي بريدك الإلكتروني أولًا.", "warning");
    return;
  }

  try {
    const { error } =
      await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname
      });

    if (error) throw error;

    showMessage(
      "إذا كان البريد مسجلًا، فستصلك رسالة لاستعادة كلمة المرور.",
      "success"
    );

  } catch (error) {
    showMessage(error.message || "تعذر إرسال رابط الاستعادة.", "error");
  }
});




