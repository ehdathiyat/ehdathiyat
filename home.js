
(() => {
  "use strict";

  const SUPABASE_URL = window.EHDATHIYAT_SUPABASE_URL;
  const SUPABASE_KEY = window.EHDATHIYAT_SUPABASE_ANON_KEY;

  let supabaseClient = null;
  let categories = [];
  let articles = [];

  const $ = (selector) => document.querySelector(selector);

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric"
    }).format(date);
  }

  function showStatus(message, type = "info") {
    const element = $("#home-status");
    if (!element) return;

    element.textContent = message;
    element.className = `home-status ${type}`;
    element.hidden = false;
  }

  function hideStatus() {
    const element = $("#home-status");
    if (element) element.hidden = true;
  }

  function getRootCategories() {
    return categories.filter(category => !category.parent_id);
  }

  function getChildren(parentId) {
    return categories.filter(category => category.parent_id === parentId);
  }

  function getCategoryName(article) {
    const category = categories.find(item =>
      item.id === article.category_id
    );

    return category?.name || article.category || "تحليلات متنوعة";
  }

  function getCategoryArticles(category) {
    const childIds = getChildren(category.id).map(item => item.id);
    const acceptedIds = [category.id, ...childIds];

    return articles.filter(article => {
      if (article.category_id) {
        return acceptedIds.includes(article.category_id);
      }

      return article.category === category.name;
    });
  }

  async function loadCategories() {
    const { data, error } = await supabaseClient
      .from("categories")
      .select("id,name,slug,description,sort_order,parent_id,item_type,is_active")
      .eq("is_active", true)
      .eq("item_type", "section")
      .order("sort_order", { ascending: true });

    if (error) throw error;

    categories = data || [];
  }

  async function loadArticles() {
    const { data, error } = await supabaseClient
      .from("articles")
      .select(`
        id,
        title,
        slug,
        summary,
        content,
        cover_image,
        category,
        category_id,
        published_at,
        created_at
      `)
      .eq("status", "published")
      .order("published_at", {
        ascending: false,
        nullsFirst: false
      })
      .order("created_at", { ascending: false });

    if (error) throw error;

    articles = data || [];
  }

  function renderNavigation() {
    const nav = $("#home-nav");
    if (!nav) return;

    const roots = getRootCategories();

    nav.innerHTML = roots.map(category => {
      const children = getChildren(category.id);

      return `
        <div class="home-nav-item">
          <a href="#category-${escapeHTML(category.id)}"
             class="home-nav-link">
            ${escapeHTML(category.name)}
          </a>

          ${children.length ? `
            <div class="home-submenu">
              ${children.map(child => `
                <a href="#category-${escapeHTML(child.id)}">
                  ${escapeHTML(child.name)}
                </a>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }).join("");
  }

  function articleImage(article, className = "") {
    if (!article.cover_image) {
      return `
        <div class="home-image-placeholder ${className}">
          <span>إحداثيات</span>
        </div>
      `;
    }

    return `
      <img
        class="${className}"
        src="${escapeHTML(article.cover_image)}"
        alt="${escapeHTML(article.title)}"
        loading="lazy"
        onerror="this.style.display='none'"
      >
    `;
  }

  function articleCard(article) {
    return `
      <article class="home-article-card">
        <div class="home-article-image">
          ${articleImage(article)}
        </div>

        <div class="home-article-body">
          <span class="home-article-category">
            ${escapeHTML(getCategoryName(article))}
          </span>

          <h3>${escapeHTML(article.title)}</h3>

          <p>
            ${escapeHTML(
              article.summary ||
              (article.content || "").slice(0, 180)
            )}
          </p>

          <time datetime="${escapeHTML(article.published_at || article.created_at || "")}">
            ${escapeHTML(formatDate(article.published_at || article.created_at))}
          </time>
        </div>
      </article>
    `;
  }

  function renderFeatured() {
    const container = $("#home-featured");
    if (!container) return;

    const featured = articles[0];

    if (!featured) {
      container.innerHTML = `
        <div class="home-featured-empty">
          <h2>نحو قراءة أعمق للعالم</h2>
          <p>ستظهر هنا أحدث التحليلات والمقالات المنشورة على إحداثيات.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <article class="home-featured-article">
        <div class="home-featured-image">
          ${articleImage(featured)}
        </div>

        <div class="home-featured-content">
          <span class="home-article-category">
            ${escapeHTML(getCategoryName(featured))}
          </span>

          <h1>${escapeHTML(featured.title)}</h1>

          <p>
            ${escapeHTML(
              featured.summary ||
              (featured.content || "").slice(0, 250)
            )}
          </p>

          <time>
            ${escapeHTML(formatDate(featured.published_at || featured.created_at))}
          </time>
        </div>
      </article>
    `;
  }

  function renderBreakingNews() {
    const container = $("#home-breaking");
    if (!container) return;

    if (!articles.length) {
      container.innerHTML = `
        <span class="breaking-label">أخبار إحداثيات</span>
        <span>تابعوا أحدث التحليلات والتغطيات عبر المنصة.</span>
      `;
      return;
    }

    const latest = articles.slice(0, 5);

    container.innerHTML = `
      <span class="breaking-label">أحدث المنشورات</span>
      <div class="breaking-items">
        ${latest.map(article => `
          <span>${escapeHTML(article.title)}</span>
        `).join("")}
      </div>
    `;
  }

  function renderCategorySections() {
    const container = $("#home-articles");
    if (!container) return;

    const roots = getRootCategories();

    if (!articles.length) {
      container.innerHTML = `
        <div class="home-empty">
          <h2>لا توجد مقالات منشورة حتى الآن</h2>
          <p>ستظهر المقالات هنا فور نشرها من إدارة إحداثيات.</p>
        </div>
      `;
      return;
    }

    const sections = roots.map(category => {
      const categoryArticles = getCategoryArticles(category);

      if (!categoryArticles.length) return "";

      return `
        <section
          class="home-category-section"
          id="category-${escapeHTML(category.id)}"
        >
          <div class="home-section-heading">
            <h2>${escapeHTML(category.name)}</h2>
            <span>إحداثيات</span>
          </div>

          <div class="home-articles-grid">
            ${categoryArticles.map(articleCard).join("")}
          </div>
        </section>
      `;
    }).join("");

    const uncategorized = articles.filter(article =>
      !categories.some(category => category.id === article.category_id) &&
      !getRootCategories().some(category => category.name === article.category)
    );

    container.innerHTML = sections + (
      uncategorized.length ? `
        <section class="home-category-section">
          <div class="home-section-heading">
            <h2>تحليلات متنوعة</h2>
            <span>إحداثيات</span>
          </div>

          <div class="home-articles-grid">
            ${uncategorized.map(articleCard).join("")}
          </div>
        </section>
      ` : ""
    );
  }

  function renderAll() {
    renderNavigation();
    renderBreakingNews();
    renderFeatured();
    renderCategorySections();
    hideStatus();
  }

  async function initializeHome() {
    if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
      showStatus("تعذر إعداد الاتصال بقاعدة بيانات إحداثيات.", "error");
      return;
    }

    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    try {
      showStatus("جارٍ تحميل محتوى إحداثيات...", "loading");

      await Promise.all([
        loadCategories(),
        loadArticles()
      ]);

      renderAll();

    } catch (error) {
      console.error("Ehdathiyat home error:", error);

      showStatus(
        "تعذر تحميل المحتوى حاليًا. يرجى تحديث الصفحة لاحقًا.",
        "error"
      );
    }
  }

  document.addEventListener("DOMContentLoaded", initializeHome);
})();
