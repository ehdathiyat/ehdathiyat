
(() => {
  "use strict";

  const URL = window.EHDATHIYAT_SUPABASE_URL;
  const KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  if (!URL || !KEY || !window.supabase) {
    console.error("Ehdathiyat: Supabase configuration is missing.");
    return;
  }

  const db = window.supabase.createClient(URL, KEY);

  let categories = [];
  let articleCounts = {};
  let editingId = null;

  const style = document.createElement("style");
  style.textContent = `
    #ehd-categories {
      direction: rtl;
      text-align: right;
      margin-top: 30px;
      color: #09213f;
    }
    #ehd-categories * { box-sizing: border-box; }
    #ehd-categories .cat-panel {
      background: #f8f3e9;
      border: 1px solid #c79a42;
      border-radius: 14px;
      padding: 22px;
      margin-bottom: 20px;
    }
    #ehd-categories h2,
    #ehd-categories h3 { color: #09213f; }
    #ehd-categories .cat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(230px,1fr));
      gap: 14px;
    }
    #ehd-categories label {
      display: block;
      font-weight: 700;
      margin-bottom: 7px;
    }
    #ehd-categories input,
    #ehd-categories select,
    #ehd-categories textarea {
      width: 100%;
      padding: 11px;
      border: 1px solid #c9b995;
      border-radius: 8px;
      background: white;
      color: #09213f;
      font: inherit;
      margin-bottom: 14px;
    }
    #ehd-categories textarea {
      min-height: 75px;
      resize: vertical;
    }
    #ehd-categories button {
      border: 0;
      border-radius: 8px;
      padding: 10px 17px;
      margin: 4px;
      cursor: pointer;
      font: inherit;
      font-weight: 700;
    }
    #ehd-categories .cat-primary {
      background: #09213f;
      color: #f8f3e9;
    }
    #ehd-categories .cat-secondary {
      background: #c79a42;
      color: #09213f;
    }
    #ehd-categories .cat-danger {
      background: #8d3030;
      color: white;
    }
    #ehd-categories .cat-list {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(260px,1fr));
      gap: 14px;
    }
    #ehd-categories .cat-card {
      background: white;
      border: 1px solid #d8c9a9;
      border-radius: 10px;
      padding: 16px;
      min-width: 0;
    }
    #ehd-categories .cat-child {
      background: #f8f3e9;
      border-right: 3px solid #c79a42;
      border-radius: 7px;
      padding: 10px;
      margin: 9px 0;
    }
    #ehd-categories .cat-muted {
      color: #756b5b;
      font-size: 13px;
    }
    #ehd-categories .cat-status {
      color: #24633b;
      font-weight: 700;
    }
    #ehd-categories .cat-off { color: #8d3030; }
    #ehd-categories .cat-message {
      padding: 12px;
      border-radius: 8px;
      margin: 12px 0;
      background: #eee5d3;
      white-space: pre-wrap;
    }
    @media(max-width:600px) {
      #ehd-categories .cat-panel { padding: 14px; }
      #ehd-categories button { padding: 9px 12px; }
    }
  `;
  document.head.appendChild(style);

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function showMessage(message) {
    const box = document.getElementById("cat-message");
    if (box) box.textContent = message;
  }

  function createInterface() {
    const dashboardContent = document.getElementById("dashboard-content");
    if (!dashboardContent) {
      console.error("Dashboard content container not found.");
      return;
    }

    if (document.getElementById("ehd-categories")) return;

    const root = document.createElement("section");
    root.id = "ehd-categories";

    root.innerHTML = `
      <div class="cat-panel">
        <h2>إدارة الأقسام والتخصصات</h2>
        <p>إدارة الأقسام الرئيسية والتخصصات الفرعية لمنصة إحداثيات.</p>
        <div id="cat-message" class="cat-message" role="status">
          جارٍ تحميل التصنيفات...
        </div>
      </div>

      <div class="cat-panel">
        <h3 id="cat-form-title">إضافة قسم أو تخصص جديد</h3>

        <form id="cat-form">
          <div class="cat-grid">
            <div>
              <label for="cat-name">اسم القسم أو التخصص</label>
              <input id="cat-name" required maxlength="150"
                placeholder="مثال: العلاقات الدولية">
            </div>

            <div>
              <label for="cat-slug">الرابط المختصر (Slug)</label>
              <input id="cat-slug" required maxlength="150"
                placeholder="international-relations">
            </div>

            <div>
              <label for="cat-parent">القسم الرئيسي</label>
              <select id="cat-parent">
                <option value="">قسم رئيسي جديد</option>
              </select>
            </div>

            <div>
              <label for="cat-order">ترتيب الظهور</label>
              <input id="cat-order" type="number" min="0"
                step="1" value="1" required>
            </div>
          </div>

          <label for="cat-description">الوصف</label>
          <textarea id="cat-description"
            placeholder="وصف مختصر للقسم أو التخصص"></textarea>

          <label>
            <input id="cat-active" type="checkbox" checked
              style="width:auto;margin-left:8px">
            التصنيف نشط
          </label>

          <button type="submit" class="cat-primary" id="cat-save">
            حفظ التصنيف
          </button>

          <button type="button" class="cat-secondary"
            id="cat-cancel" hidden>
            إلغاء التعديل
          </button>
        </form>
      </div>

      <div class="cat-panel">
        <h3>الأقسام والتخصصات الحالية</h3>
        <div id="cat-list" class="cat-list"></div>
      </div>
    `;

    dashboardContent.appendChild(root);

    document.getElementById("cat-form")
      .addEventListener("submit", saveCategory);

    document.getElementById("cat-cancel")
      .addEventListener("click", resetForm);

    document.getElementById("cat-list")
      .addEventListener("click", handleListAction);

    document.getElementById("cat-parent")
      .addEventListener("change", updateOrder);
  }

  function updateParentOptions(selected = "") {
    const select = document.getElementById("cat-parent");
    if (!select) return;

    const roots = categories.filter(category =>
      category.item_type === "section" &&
      category.parent_id === null
    );

    select.innerHTML =
      '<option value="">قسم رئيسي جديد</option>' +
      roots.map(category => `
        <option value="${escapeHTML(category.id)}"
          ${category.id === selected ? "selected" : ""}>
          ${escapeHTML(category.name)}
        </option>
      `).join("");
  }

  function updateOrder() {
    const parentId = document.getElementById("cat-parent").value;

    const relevant = categories.filter(category =>
      (category.parent_id || "") === parentId
    );

    const nextOrder = relevant.reduce(
      (max, category) => Math.max(max, category.sort_order || 0), 0
    ) + 1;

    document.getElementById("cat-order").value = nextOrder;
  }

  async function loadCategories() {
    showMessage("جارٍ تحميل التصنيفات...");

    const { data, error } = await db
      .from("categories")
      .select("id,name,slug,description,sort_order,is_active,item_type,parent_id")
      .eq("item_type", "section")
      .order("sort_order", { ascending: true });

    if (error) {
      showMessage("تعذر تحميل التصنيفات: " + error.message);
      return;
    }

    categories = data || [];

    const { data: articles, error: articlesError } = await db
      .from("articles")
      .select("category_id")
      .not("category_id", "is", null);

    if (articlesError) {
      showMessage("تم تحميل التصنيفات، لكن تعذر تحميل أعداد المقالات: " +
        articlesError.message);
      articleCounts = {};
    } else {
      articleCounts = {};
      (articles || []).forEach(article => {
        if (article.category_id) {
          articleCounts[article.category_id] =
            (articleCounts[article.category_id] || 0) + 1;
        }
      });
    }

    updateParentOptions();
    renderCategories();
    showMessage("تم تحميل التصنيفات بنجاح.");
  }

  function renderCategories() {
    const list = document.getElementById("cat-list");
    if (!list) return;

    const roots = categories.filter(category => !category.parent_id);

    if (!roots.length) {
      list.textContent = "لا توجد أقسام رئيسية حتى الآن.";
      return;
    }

    list.innerHTML = roots.map(root => {
      const children = categories.filter(
        child => child.parent_id === root.id
      );

      return `
        <article class="cat-card">
          <h3>${escapeHTML(root.name)}</h3>
          <div class="cat-muted">
            ${articleCounts[root.id] || 0} مقال مرتبط
            · الترتيب: ${root.sort_order}
          </div>

          <p>${escapeHTML(root.description || "")}</p>

          <div class="${root.is_active ? "cat-status" : "cat-status cat-off"}">
            ${root.is_active ? "نشط" : "غير نشط"}
          </div>

          <button class="cat-secondary"
            data-action="edit" data-id="${root.id}">
            تعديل
          </button>

          <button class="cat-primary"
            data-action="toggle" data-id="${root.id}">
            ${root.is_active ? "تعطيل" : "تفعيل"}
          </button>

          <button class="cat-danger"
            data-action="delete" data-id="${root.id}">
            حذف
          </button>

          <hr>

          <strong>التخصصات الفرعية (${children.length})</strong>

          ${children.map(child => `
            <div class="cat-child">
              <strong>${escapeHTML(child.name)}</strong>
              <div class="cat-muted">
                ${articleCounts[child.id] || 0} مقال
                · الترتيب: ${child.sort_order}
              </div>
              <div class="${child.is_active ? "cat-status" : "cat-status cat-off"}">
                ${child.is_active ? "نشط" : "غير نشط"}
              </div>

              <button class="cat-secondary"
                data-action="edit" data-id="${child.id}">
                تعديل
              </button>

              <button class="cat-primary"
                data-action="toggle" data-id="${child.id}">
                ${child.is_active ? "تعطيل" : "تفعيل"}
              </button>

              <button class="cat-danger"
                data-action="delete" data-id="${child.id}">
                حذف
              </button>
            </div>
          `).join("")}

        </article>
      `;
    }).join("");
  }

  function resetForm() {
    editingId = null;
    document.getElementById("cat-form").reset();
    document.getElementById("cat-active").checked = true;
    document.getElementById("cat-form-title").textContent =
      "إضافة قسم أو تخصص جديد";
    document.getElementById("cat-save").textContent = "حفظ التصنيف";
    document.getElementById("cat-cancel").hidden = true;
    updateParentOptions();
    updateOrder();
  }

  function editCategory(id) {
    const category = categories.find(item => item.id === id);
    if (!category) return;

    editingId = id;
    updateParentOptions(category.parent_id || "");

    document.getElementById("cat-name").value = category.name;
    document.getElementById("cat-slug").value = category.slug;
    document.getElementById("cat-description").value =
      category.description || "";
    document.getElementById("cat-order").value = category.sort_order;
    document.getElementById("cat-active").checked = category.is_active;

    document.getElementById("cat-form-title").textContent =
      "تعديل التصنيف";
    document.getElementById("cat-save").textContent = "حفظ التعديلات";
    document.getElementById("cat-cancel").hidden = false;

    document.getElementById("cat-form").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  async function saveCategory(event) {
    event.preventDefault();

    const name = document.getElementById("cat-name").value.trim();
    const slug = document.getElementById("cat-slug").value.trim();
    const parentId = document.getElementById("cat-parent").value || null;
    const sortOrder = Number(document.getElementById("cat-order").value);
    const description =
      document.getElementById("cat-description").value.trim() || null;
    const isActive = document.getElementById("cat-active").checked;

    if (!name || !slug || !Number.isInteger(sortOrder) || sortOrder < 0) {
      showMessage("راجعي الاسم والرابط المختصر والترتيب.");
      return;
    }

    if (editingId && parentId === editingId) {
      showMessage("لا يمكن جعل التصنيف تابعًا لنفسه.");
      return;
    }

    if (parentId) {
      const parent = categories.find(item => item.id === parentId);
      if (!parent || parent.parent_id) {
        showMessage("اختاري قسمًا رئيسيًا صالحًا.");
        return;
      }
    }

    if (editingId) {
      const hasChildren = categories.some(
        item => item.parent_id === editingId
      );
      if (hasChildren && parentId) {
        showMessage("لا يمكن تحويل قسم يحتوي على تخصصات فرعية إلى تخصص فرعي.");
        return;
      }
    }

    const record = {
      name,
      slug,
      description,
      sort_order: sortOrder,
      is_active: isActive,
      item_type: "section",
      parent_id: parentId
    };

    const button = document.getElementById("cat-save");
    button.disabled = true;

    let result;

    if (editingId) {
      result = await db.from("categories")
        .update(record)
        .eq("id", editingId);
    } else {
      result = await db.from("categories").insert(record);
    }

    button.disabled = false;

    if (result.error) {
      showMessage("تعذر حفظ التصنيف: " + result.error.message);
      return;
    }

    showMessage("تم حفظ التصنيف بنجاح.");
    resetForm();
    await loadCategories();
  }

  async function handleListAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;
    const category = categories.find(item => item.id === id);

    if (!category) return;

    if (action === "edit") {
      editCategory(id);
      return;
    }

    if (action === "toggle") {
      const { error } = await db.from("categories")
        .update({ is_active: !category.is_active })
        .eq("id", id);

      if (error) {
        showMessage("تعذر تغيير الحالة: " + error.message);
        return;
      }

      await loadCategories();
      return;
    }

    if (action === "delete") {
      const hasChildren = categories.some(
        item => item.parent_id === id
      );
      const hasArticles = (articleCounts[id] || 0) > 0;

      if (hasChildren || hasArticles) {
        showMessage(
          "لا يمكن حذف هذا التصنيف حاليًا؛ لأنه مرتبط " +
          (hasChildren ? "بتخصصات فرعية " : "") +
          (hasChildren && hasArticles ? "وبـ" : "") +
          (hasArticles ? "بمقالات" : "") +
          ". يمكنك تعطيله بدلًا من حذفه."
        );
        return;
      }

      if (!window.confirm(
        `هل أنتِ متأكدة من حذف التصنيف "${category.name}"؟`
      )) return;

      const { error } = await db.from("categories")
        .delete()
        .eq("id", id);

      if (error) {
        showMessage("تعذر حذف التصنيف: " + error.message);
        return;
      }

      showMessage("تم حذف التصنيف.");
      await loadCategories();
    }
  }

  async function initialize() {
    try {
      const { data: sessionData, error: sessionError } =
        await db.auth.getSession();

      if (sessionError || !sessionData.session) return;

      const userId = sessionData.session.user.id;

      const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("role,approval_status")
        .eq("id", userId)
        .single();

      if (profileError || !profile ||
          profile.approval_status !== "approved" ||
          !["owner", "editor"].includes(profile.role)) {
        return;
      }

      createInterface();
      await loadCategories();

    } catch (error) {
      console.error("Categories management error:", error);
    }
  }

    window.addEventListener("ehdathiyat:dashboard-ready", (event) => {
    const role = event.detail?.role;

    if (["owner", "editor"].includes(role)) {
      initialize();
    }
  });
})();