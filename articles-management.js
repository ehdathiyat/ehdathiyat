
(() => {
  "use strict";

  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;
  const BUCKET = "ehdathiyat.media";

  let supabaseClient = null;
  let currentRole = null;
  let currentUser = null;
  let categories = [];
  let initialized = false;
  let editingArticleId = null;
  let editingCoverImage = null;
  let articlesCache = [];

  const dashboardContent = document.getElementById("dashboard-content");
  const dashboardCard = document.getElementById("dashboard-card");

  if (!dashboardContent || !dashboardCard) return;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function createUniqueId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }

    return "file-" + Date.now() + "-" +
      Math.random().toString(36).slice(2);
  }

  function showMessage(message, type = "info") {
    const element = document.getElementById("articles-message");
    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;
  }

  function addStyles() {
    if (document.getElementById("articles-management-styles")) return;

    const style = document.createElement("style");
    style.id = "articles-management-styles";

    style.textContent = `
      #articles-management-panel {
        margin-top: 30px;
        text-align: right;
      }

      .articles-section-title {
        color: #061a35;
        border-bottom: 2px solid #c5a45b;
        padding-bottom: 12px;
        margin-bottom: 18px;
      }

      .articles-form {
        display: grid;
        gap: 14px;
        margin-bottom: 30px;
      }

      .articles-form label {
        display: block;
        font-weight: 700;
        margin-bottom: 6px;
      }

      .articles-form input,
      .articles-form select,
      .articles-form textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 12px;
        border: 1px solid #d5d5d5;
        border-radius: 8px;
        font-family: inherit;
        font-size: 15px;
        background: #fff;
      }

      .articles-form textarea {
        min-height: 130px;
        resize: vertical;
      }

      .articles-actions,
      .article-item-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .articles-action-btn,
      .article-item-actions button {
        border: 0;
        border-radius: 7px;
        padding: 10px 15px;
        cursor: pointer;
        font-family: inherit;
        font-weight: 700;
      }

      .articles-action-btn:disabled {
        opacity: .6;
        cursor: wait;
      }

      .articles-save-btn {
        background: #061a35;
        color: white;
      }

      .articles-submit-btn {
        background: #c5a45b;
        color: #061a35;
      }

      .articles-preview-btn,
      .article-edit {
        background: #e8edf5;
        color: #061a35;
      }

      .articles-cancel-btn {
        background: #eee;
        color: #444;
      }

      .articles-list {
        display: grid;
        gap: 12px;
      }

      .article-item {
        border: 1px solid #e2e2e2;
        border-right: 4px solid #c5a45b;
        border-radius: 8px;
        padding: 15px;
        background: #fff;
      }

      .article-item h3 {
        margin: 0 0 8px;
        color: #061a35;
      }

      .article-meta {
        color: #666;
        font-size: 13px;
        margin-bottom: 12px;
      }

      .article-publish {
        background: #e4f3e8;
        color: #17652c;
      }

      .article-draft {
        background: #f3ead6;
        color: #74551a;
      }

      .article-delete {
        background: #f8e3e3;
        color: #a12626;
      }

      .articles-empty {
        color: #777;
        padding: 15px 0;
      }

      #article-current-cover {
        max-width: 100%;
        max-height: 220px;
        border-radius: 8px;
        margin-top: 10px;
        display: none;
      }

      #article-preview {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(0,0,0,.75);
        padding: 20px;
        overflow-y: auto;
      }

      .article-preview-content {
        background: white;
        color: #222;
        max-width: 850px;
        margin: 30px auto;
        padding: 25px;
        border-radius: 10px;
        text-align: right;
      }

      .article-preview-content img {
        width: 100%;
        max-height: 400px;
        object-fit: cover;
        border-radius: 8px;
        margin: 15px 0;
      }

      #preview-body {
        white-space: pre-wrap;
        line-height: 2;
        overflow-wrap: anywhere;
      }

      #preview-summary {
        color: #666;
        line-height: 1.8;
      }

      .article-preview-close {
        background: #061a35;
        color: white;
        border: 0;
        border-radius: 7px;
        padding: 10px 20px;
        cursor: pointer;
        font-family: inherit;
      }

      .articles-help {
        color: #777;
        font-size: 13px;
      }
    `;

    document.head.appendChild(style);
  }

  function createPanel() {
    if (document.getElementById("articles-management-panel")) return;

    const panel = document.createElement("section");
    panel.id = "articles-management-panel";

    panel.innerHTML = `
      <div class="ornament"><span></span><i></i><span></span></div>

      <h2 class="articles-section-title">إدارة المقالات</h2>

      <div id="articles-message" class="message"
           role="status" aria-live="polite"></div>

      <h3 id="article-form-heading">إنشاء مقال جديد</h3>

      <form id="articles-form" class="articles-form">

        <div>
          <label for="article-title">عنوان المقال</label>
          <input id="article-title" type="text"
                 maxlength="250" required
                 placeholder="اكتبي عنوان المقال">
        </div>

        <div>
          <label for="article-summary">ملخص المقال</label>
          <textarea id="article-summary"
                    placeholder="ملخص مختصر للمقال"></textarea>
        </div>

        <div>
          <label for="article-content">محتوى المقال</label>
          <textarea id="article-content" required
                    placeholder="اكتبي محتوى المقال كاملًا"></textarea>
        </div>

        <div>
          <label for="article-category">القسم والتخصص</label>
          <select id="article-category">
            <option value="">بدون تصنيف</option>
          </select>
        </div>

        <div>
          <label for="article-cover">صورة الغلاف</label>
          <input id="article-cover" type="file"
                 accept="image/jpeg,image/png,image/webp,image/gif">
          <p class="articles-help">
            الحد الأقصى للصورة 10 ميجابايت.
            عند تعديل المقال يمكنك الاحتفاظ بالصورة القديمة.
          </p>
          <img id="article-current-cover" alt="صورة غلاف المقال">
        </div>

        <div class="articles-actions">

          <button type="button"
                  id="save-article-draft"
                  class="articles-action-btn articles-save-btn">
            حفظ كمسودة
          </button>

          <button type="submit"
                  id="submit-article-review"
                  class="articles-action-btn articles-submit-btn">
            إرسال للمراجعة
          </button>

          <button type="button"
                  id="preview-article"
                  class="articles-action-btn articles-preview-btn">
            معاينة المقال
          </button>

          <button type="button"
                  id="cancel-article-edit"
                  class="articles-action-btn articles-cancel-btn"
                  hidden>
            إلغاء التعديل
          </button>

        </div>
      </form>

      <div class="ornament"><span></span><i></i><span></span></div>

      <h3>المقالات</h3>

      <div id="articles-list" class="articles-list">
        جارٍ تحميل المقالات...
      </div>
    `;

    dashboardContent.insertAdjacentElement("afterend", panel);

    document.getElementById("save-article-draft")
      .addEventListener("click", () => saveArticle("draft"));

    document.getElementById("articles-form")
      .addEventListener("submit", event => {
        event.preventDefault();
        saveArticle("pending");
      });

    document.getElementById("preview-article")
      .addEventListener("click", previewArticle);

    document.getElementById("cancel-article-edit")
      .addEventListener("click", resetArticleForm);

    loadCategories();
    loadArticles();
  }

  async function loadCategories() {
    const select = document.getElementById("article-category");

    const { data, error } = await supabaseClient
      .from("categories")
      .select("id,name,parent_id,item_type,is_active,sort_order")
      .eq("item_type", "section")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      showMessage("تعذر تحميل التصنيفات: " + error.message, "error");
      return;
    }

    categories = data || [];

    const parentCategories = categories.filter(item => !item.parent_id);
    const childCategories = categories.filter(item => item.parent_id);

    select.innerHTML = '<option value="">بدون تصنيف</option>';

    parentCategories.forEach(parent => {
      const option = document.createElement("option");
      option.value = parent.id;
      option.textContent = parent.name;
      select.appendChild(option);

      childCategories
        .filter(child => child.parent_id === parent.id)
        .forEach(child => {
          const childOption = document.createElement("option");
          childOption.value = child.id;
          childOption.textContent = `${parent.name} ← ${child.name}`;
          select.appendChild(childOption);
        });
    });

    childCategories
      .filter(child => !parentCategories.some(parent =>
        parent.id === child.parent_id
      ))
      .forEach(child => {
        const option = document.createElement("option");
        option.value = child.id;
        option.textContent = child.name;
        select.appendChild(option);
      });
  }

  function resetArticleForm() {
    const form = document.getElementById("articles-form");
    if (!form) return;

    form.reset();

    editingArticleId = null;
    editingCoverImage = null;

    document.getElementById("article-form-heading").textContent =
      "إنشاء مقال جديد";

    document.getElementById("cancel-article-edit").hidden = true;

    const image = document.getElementById("article-current-cover");
    image.src = "";
    image.style.display = "none";

    document.getElementById("save-article-draft").textContent =
      "حفظ كمسودة";

    document.getElementById("submit-article-review").textContent =
      "إرسال للمراجعة";
  }

  async function uploadCover(file) {
    if (!file) return editingCoverImage;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        "صيغة الصورة غير مدعومة. استخدمي JPG أو PNG أو WebP أو GIF."
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("حجم الصورة أكبر من 10 ميجابايت.");
    }

    const extension = file.type === "image/jpeg"
      ? "jpg"
      : file.type.split("/")[1];

    const filePath =
      `${currentUser.id}/articles/${createUniqueId()}.${extension}`;

    const { error } = await supabaseClient.storage
      .from(BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false
      });

    if (error) throw error;

    const { data } = supabaseClient.storage
      .from(BUCKET)
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  async function saveArticle(status) {
    const title = document.getElementById("article-title").value.trim();
    const summary = document.getElementById("article-summary").value.trim();
    const content = document.getElementById("article-content").value.trim();
    const categoryId = document.getElementById("article-category").value;
    const coverFile = document.getElementById("article-cover").files[0];

    if (!title || !content) {
      showMessage("من فضلك اكتبي عنوان المقال ومحتواه.", "error");
      return;
    }

    const selectedCategory = categories.find(item =>
      item.id === categoryId
    );

    const saveButton = document.getElementById(
      status === "draft"
        ? "save-article-draft"
        : "submit-article-review"
    );

    saveButton.disabled = true;
    saveButton.textContent = "جارٍ الحفظ...";

    try {
      const coverImage = await uploadCover(coverFile);

      const articleData = {
        title,
        summary: summary || null,
        content,
        status,
        category_id: categoryId || null,
        category: selectedCategory ? selectedCategory.name : null,
        cover_image: coverImage || null,
        published_at: null,
        updated_at: new Date().toISOString()
      };

      let result;

      if (editingArticleId) {
        // عند التعديل نحافظ على الكاتب الأصلي للمقال.
        result = await supabaseClient
          .from("articles")
          .update(articleData)
          .eq("id", editingArticleId);
      } else {
        // author_id يُحدد عند إنشاء المقال الجديد فقط.
        result = await supabaseClient
          .from("articles")
          .insert({
            ...articleData,
            author_id: currentUser.id
          });
      }

      if (result.error) throw result.error;

      const wasEditing = Boolean(editingArticleId);

      resetArticleForm();

      showMessage(
        wasEditing
          ? "تم تحديث المقال بنجاح."
          : status === "draft"
            ? "تم حفظ المقال كمسودة."
            : "تم إرسال المقال للمراجعة بنجاح.",
        "success"
      );

      await loadArticles();

    } catch (error) {
      showMessage("تعذر حفظ المقال: " + error.message, "error");

    } finally {
      saveButton.disabled = false;
      saveButton.textContent = status === "draft"
        ? "حفظ كمسودة"
        : "إرسال للمراجعة";
    }
  }

  function statusLabel(status) {
    const labels = {
      draft: "مسودة",
      pending: "في انتظار المراجعة",
      published: "منشور"
    };

    return labels[status] || status;
  }

  async function loadArticles() {
    const list = document.getElementById("articles-list");
    if (!list) return;

    list.textContent = "جارٍ تحميل المقالات...";

    let query = supabaseClient
      .from("articles")
      .select(
        "id,title,summary,content,status,category,category_id,cover_image,created_at,author_id"
      )
      .order("created_at", { ascending: false });

    if (currentRole === "contributor") {
      query = query.eq("author_id", currentUser.id);
    }

    const { data, error } = await query;

    if (error) {
      list.textContent = "تعذر تحميل المقالات: " + error.message;
      return;
    }

    articlesCache = data || [];

    if (articlesCache.length === 0) {
      list.innerHTML =
        '<p class="articles-empty">لا توجد مقالات حتى الآن.</p>';
      return;
    }

    list.innerHTML = articlesCache.map(article => {
      const canEdit =
        currentRole === "owner" ||
        currentRole === "editor" ||
        (
          currentRole === "contributor" &&
          article.author_id === currentUser.id &&
          ["draft", "pending"].includes(article.status)
        );

      const canDelete =
        currentRole === "owner" ||
        currentRole === "editor" ||
        (
          currentRole === "contributor" &&
          article.author_id === currentUser.id &&
          article.status === "draft"
        );

      let actions = "";

      if (canEdit) {
        actions += `
          <button class="article-edit"
                  data-action="edit"
                  data-id="${escapeHTML(article.id)}">
            تعديل
          </button>
        `;
      }

      if (currentRole === "owner" || currentRole === "editor") {
        if (article.status !== "published") {
          actions += `
            <button class="article-publish"
                    data-action="publish"
                    data-id="${escapeHTML(article.id)}">
              نشر المقال
            </button>
          `;
        }

        if (article.status === "published") {
          actions += `
            <button class="article-draft"
                    data-action="draft"
                    data-id="${escapeHTML(article.id)}">
              إلغاء النشر وإعادته لمسودة
            </button>
          `;
        }
      }

      if (canDelete) {
        actions += `
          <button class="article-delete"
                  data-action="delete"
                  data-id="${escapeHTML(article.id)}">
            حذف
          </button>
        `;
      }

      return `
        <article class="article-item">
          <h3>${escapeHTML(article.title)}</h3>

          <div class="article-meta">
            الحالة: ${escapeHTML(statusLabel(article.status))}
            ${article.category
              ? " | التصنيف: " + escapeHTML(article.category)
              : ""}
          </div>

          <div class="article-item-actions">
            ${actions}
          </div>
        </article>
      `;
    }).join("");

    list.querySelectorAll("button[data-action]").forEach(button => {
      button.addEventListener("click", () => {
        handleArticleAction(
          button.dataset.action,
          button.dataset.id
        );
      });
    });
  }

  function editArticle(articleId) {
    const article = articlesCache.find(item => item.id === articleId);
    if (!article) return;

    document.getElementById("article-title").value = article.title || "";
    document.getElementById("article-summary").value = article.summary || "";
    document.getElementById("article-content").value = article.content || "";

    document.getElementById("article-category").value =
      article.category_id || "";

    editingArticleId = article.id;
    editingCoverImage = article.cover_image || null;

    document.getElementById("article-form-heading").textContent =
      "تعديل المقال";

    document.getElementById("cancel-article-edit").hidden = false;

    const image = document.getElementById("article-current-cover");

    if (editingCoverImage) {
      image.src = editingCoverImage;
      image.style.display = "block";
    } else {
      image.src = "";
      image.style.display = "none";
    }

    document.getElementById("save-article-draft").textContent =
      "حفظ التعديلات كمسودة";

    document.getElementById("submit-article-review").textContent =
      "حفظ وإرسال للمراجعة";

    document.getElementById("articles-form").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    showMessage("أنتِ الآن تعدّلين مقالًا محفوظًا.", "info");
  }

  function previewArticle() {
    const title = document.getElementById("article-title").value.trim();
    const summary = document.getElementById("article-summary").value.trim();
    const content = document.getElementById("article-content").value.trim();
    const categoryId = document.getElementById("article-category").value;
    const file = document.getElementById("article-cover").files[0];

    if (!title || !content) {
      showMessage("اكتبي عنوان المقال ومحتواه أولًا للمعاينة.", "error");
      return;
    }

    const category = categories.find(item => item.id === categoryId);
    const preview = document.getElementById("article-preview");

    if (!preview) return;

    const previewTitle = preview.querySelector("#preview-title");
    const previewSummary = preview.querySelector("#preview-summary");
    const previewBody = preview.querySelector("#preview-body");
    const previewCategory = preview.querySelector("#preview-category");
    const previewImage = preview.querySelector("#preview-image");

    const previousTemporaryUrl = previewImage.dataset.temporaryUrl;

    if (previousTemporaryUrl) {
      URL.revokeObjectURL(previousTemporaryUrl);
    }

    previewTitle.textContent = title;
    previewSummary.textContent = summary;
    previewBody.textContent = content;
    previewCategory.textContent = category ? category.name : "";

    if (file) {
      const temporaryURL = URL.createObjectURL(file);
      previewImage.src = temporaryURL;
      previewImage.hidden = false;
      previewImage.dataset.temporaryUrl = temporaryURL;
    } else if (editingCoverImage) {
      previewImage.src = editingCoverImage;
      previewImage.hidden = false;
      previewImage.dataset.temporaryUrl = "";
    } else {
      previewImage.removeAttribute("src");
      previewImage.hidden = true;
      previewImage.dataset.temporaryUrl = "";
    }

    preview.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closePreview() {
    const preview = document.getElementById("article-preview");
    if (!preview) return;

    const image = preview.querySelector("#preview-image");
    const temporaryURL = image.dataset.temporaryUrl;

    if (temporaryURL) {
      URL.revokeObjectURL(temporaryURL);
    }

    image.dataset.temporaryUrl = "";
    preview.hidden = true;
    document.body.style.overflow = "";
  }

  async function handleArticleAction(action, articleId) {
    if (action === "edit") {
      editArticle(articleId);
      return;
    }

    if (action === "delete") {
      if (!window.confirm("هل أنتِ متأكدة من حذف هذا المقال؟")) return;

      const { error } = await supabaseClient
        .from("articles")
        .delete()
        .eq("id", articleId);

      if (error) {
        showMessage("تعذر حذف المقال: " + error.message, "error");
        return;
      }

      showMessage("تم حذف المقال.", "success");
      await loadArticles();
      return;
    }

    const newStatus = action === "publish" ? "published" : "draft";

    const updateData = {
      status: newStatus,
      published_at: newStatus === "published"
        ? new Date().toISOString()
        : null,
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
      .from("articles")
      .update(updateData)
      .eq("id", articleId);

    if (error) {
      showMessage("تعذر تحديث حالة المقال: " + error.message, "error");
      return;
    }

    showMessage(
      newStatus === "published"
        ? "تم نشر المقال."
        : "تمت إعادة المقال إلى المسودات.",
      "success"
    );

    await loadArticles();
  }

  function createPreview() {
    if (document.getElementById("article-preview")) return;

    const preview = document.createElement("div");
    preview.id = "article-preview";
    preview.hidden = true;

    preview.innerHTML = `
      <div class="article-preview-content">
        <button type="button" id="close-article-preview"
                class="article-preview-close">
          إغلاق المعاينة
        </button>

        <p id="preview-category"></p>
        <h1 id="preview-title"></h1>
        <p id="preview-summary"></p>
        <img id="preview-image" alt="صورة غلاف المقال" hidden>
        <div id="preview-body"></div>
      </div>
    `;

    document.body.appendChild(preview);

    document.getElementById("close-article-preview")
      .addEventListener("click", closePreview);

    preview.addEventListener("click", event => {
      if (event.target === preview) closePreview();
    });
  }

  async function initialize(role) {
    if (initialized) return;

    if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
      return;
    }

    if (!["owner", "editor", "contributor"].includes(role)) {
      return;
    }

    currentRole = role;

    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data.session) return;

    currentUser = data.session.user;
    initialized = true;

    addStyles();
    createPreview();
    createPanel();
  }

  window.addEventListener("ehdathiyat:dashboard-ready", event => {
    initialize(event.detail?.role);
  });
})();
