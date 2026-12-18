"use strict";

const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

const messageBox = document.getElementById("message");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const recoveryForm = document.getElementById("recovery-form");
const signupLine = document.querySelector(".signup-line");

let supabaseClient = null;
let recoveryMode = false;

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

function showLoginForm() {
  recoveryMode = false;

  recoveryForm.classList.add("hidden");
  signupForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  signupLine.classList.remove("hidden");
}

function showRecoveryForm() {
  recoveryMode = true;

  loginForm.classList.add("hidden");
  signupForm.classList.add("hidden");
  signupLine.classList.add("hidden");
  recoveryForm.classList.remove("hidden");

  document.getElementById("new-password").value = "";
  document.getElementById("confirm-password").value = "";

  showMessage(
    "تم التحقق من رابط الاستعادة. يمكنك الآن تعيين كلمة مرور جديدة.",
    "success"
  );
}

function clearRecoveryUrl() {
  window.history.replaceState(
    {},
    document.title,
    window.location.pathname
  );
}

// إعداد الاتصال بقاعدة البيانات
if (SUPABASE_URL && SUPABASE_KEY && window.supabase) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );
} else {
  showMessage("تعذر إعداد الاتصال بقاعدة البيانات.", "error");
}

// استقبال رابط استعادة كلمة المرور
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
      showRecoveryForm();
    }
  });

  // التحقق من رابط الاستعادة عند فتح الصفحة
  (async function checkRecoveryLink() {
    const hashParams = new URLSearchParams(
      window.location.hash.substring(1)
    );

    const isRecoveryLink =
      hashParams.get("type") === "recovery";

    if (isRecoveryLink) {
      const { data, error } =
        await supabaseClient.auth.getSession();

      if (!error && data.session) {
        showRecoveryForm();
      } else {
        showMessage(
          "رابط استعادة كلمة المرور غير صالح أو انتهت صلاحيته. اطلبي رابطًا جديدًا.",
          "error"
        );
      }
    }
  })();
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

// الانتقال إلى إنشاء حساب
document.getElementById("show-signup").addEventListener("click", () => {
  loginForm.classList.add("hidden");
  signupLine.classList.add("hidden");
  signupForm.classList.remove("hidden");
  showMessage("");
});

// العودة إلى تسجيل الدخول
document.getElementById("back-login").addEventListener("click", () => {
  showLoginForm();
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
      throw new Error("تعذر العثور على ملف الحساب.");
    }

    if (profile.approval_status === "pending") {
      await supabaseClient.auth.signOut();

      showMessage(
        "حسابك قيد المراجعة. ستتمكنين من الدخول بعد اعتماد الإدارة.",
        "warning"
      );
      return;
    }

    if (profile.approval_status === "rejected") {
      await supabaseClient.auth.signOut();

      showMessage(
        "لم تتم الموافقة على طلب الانضمام. يرجى التواصل مع الإدارة.",
        "error"
      );
      return;
    }

    if (profile.approval_status !== "approved") {
      await supabaseClient.auth.signOut();
      showMessage("حالة الحساب غير معروفة.", "error");
      return;
    }

    const allowedRoles = ["owner", "editor", "contributor"];

    if (!allowedRoles.includes(profile.role)) {
      await supabaseClient.auth.signOut();
      showMessage("نوع الحساب غير مسموح له بالدخول.", "error");
      return;
    }

    showMessage(
      "تم التحقق بنجاح. جارٍ فتح لوحة التحكم...",
      "success"
    );

    window.location.replace("dashboard.html");

  } catch (error) {
    showMessage(
      error.message || "حدث خطأ أثناء تسجيل الدخول.",
      "error"
    );
  } finally {
    setLoading(button, false);
  }
});

// إنشاء حساب جديد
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

  if (password.length < 8) {
    showMessage("كلمة المرور يجب ألا تقل عن 8 أحرف.", "error");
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
    signupLine.classList.remove("hidden");

    showMessage(
      "تم إرسال طلب إنشاء الحساب. راجعي بريدك الإلكتروني لتأكيده، وانتظري اعتماد الإدارة.",
      "success"
    );

  } catch (error) {
    showMessage(
      error.message || "تعذر إرسال طلب الانضمام.",
      "error"
    );
  } finally {
    setLoading(button, false);
  }
});

// طلب رابط استعادة كلمة المرور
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
    const redirectUrl =
      window.location.origin +
      window.location.pathname;

    const { error } =
      await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl
      });

    if (error) throw error;

    showMessage(
      "إذا كان البريد مسجلًا، فستصلك رسالة لاستعادة كلمة المرور. افتحي الرابط من نفس المتصفح.",
      "success"
    );

  } catch (error) {
    showMessage(
      error.message || "تعذر إرسال رابط الاستعادة.",
      "error"
    );
  }
});

// حفظ كلمة المرور الجديدة
recoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!supabaseClient || !recoveryMode) {
    showMessage(
      "يجب فتح رابط استعادة صالح أولًا.",
      "error"
    );
    return;
  }

  const password =
    document.getElementById("new-password").value;

  const confirmPassword =
    document.getElementById("confirm-password").value;

  const button =
    document.getElementById("recovery-button");

  if (password.length < 8) {
    showMessage(
      "كلمة المرور يجب ألا تقل عن 8 أحرف.",
      "error"
    );
    return;
  }

  if (password !== confirmPassword) {
    showMessage(
      "كلمتا المرور غير متطابقتين.",
      "error"
    );
    return;
  }

  setLoading(button, true, "جارٍ حفظ كلمة المرور...");

  try {
    const { data, error } =
      await supabaseClient.auth.updateUser({
        password: password
      });

    if (error) throw error;

    if (!data.user) {
      throw new Error("لم يتم تأكيد تحديث كلمة المرور.");
    }

    await supabaseClient.auth.signOut({
      scope: "local"
    });

    clearRecoveryUrl();
    showLoginForm();

    document.getElementById("password").value = "";

    showMessage(
      "تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول باستخدام كلمة المرور الجديدة.",
      "success"
    );

  } catch (error) {
    showMessage(
      error.message || "تعذر تغيير كلمة المرور. حاولي مرة أخرى.",
      "error"
    );
  } finally {
    setLoading(button, false);
  }
});

// العودة من نموذج الاستعادة إلى تسجيل الدخول
document.getElementById("recovery-back-login").addEventListener("click", async () => {
  if (supabaseClient) {
    await supabaseClient.auth.signOut({
      scope: "local"
    });
  }

  clearRecoveryUrl();
  showLoginForm();
  showMessage("يمكنك تسجيل الدخول من جديد.");
});