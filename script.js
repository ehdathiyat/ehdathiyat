(() => {
  const cfg = window.EHDATHIYAT_CONFIG || {};
  const supabaseLib = window.supabase;
  const db = supabaseLib && cfg.url && cfg.anonKey
    ? supabaseLib.createClient(cfg.url, cfg.anonKey)
    : null;

  let articles = [];
  let categories = [];
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);

  function openModal(id) {
    const modal = $(id);
    if (!modal) return;
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
  }
  function closeModal(id) {
    const modal = $(id);
    if (!modal) return;
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
  }
  document.querySelectorAll("[data-open-contact]").forEach((el) => el.addEventListener("click", (event) => {
    event.preventDefault(); openModal("contactModal");
  }));
  document.querySelectorAll("[data-close-contact]").forEach((el) => el.addEventListener("click", () => closeModal("contactModal")));
  document.querySelectorAll("[data-close-article]").forEach((el) => el.addEventListener("click", () => closeModal("articleModal")));
  document.querySelectorAll(".modal-backdrop").forEach((el) => el.addEventListener("click", (event) => {
    if (event.target === el) closeModal(el.id);
  }));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { closeModal("contactModal"); closeModal("articleModal"); }
  });
  $("focusSearch")?.addEventListener("click", () => {
    $("searchInput")?.focus(); $("latest")?.scrollIntoView({ behavior:"smooth" });
  });

  function categoryName(article) {
    const category = categories.find((item) => item.id === article.category_id);
    return category?.name || article.category || "عام";
  }
  function renderCategories() {
    const target = $("categoryFilters");
    if (!target) return;
    target.innerHTML = '<button type="button" class="active" data-category="all">كل الأقسام</button>' +
      categories.map((item) => `<button type="button" data-category="${esc(item.id)}">${esc(item.name)}</button>`).join("");
    target.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
      target.querySelectorAll("button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      const id = button.dataset.category;
      renderArticles(id === "all" ? articles : articles.filter((article) => article.category_id === id));
    }));
  }
  function renderArticles(list) {
    const target = $("articlesGrid");
    if (!target) return;
    if (!list.length) {
      target.innerHTML = '<div class="empty-state">لا توجد منشورات منشورة في هذا القسم حاليًا.</div>';
      return;
    }
    target.innerHTML = list.map((article) => `
      <article class="article-card">
        ${article.cover_image ? `<img src="${esc(article.cover_image)}" alt="${esc(article.title)}" loading="lazy">` : ""}
        <div class="article-copy">
          <small>${esc(categoryName(article))}</small>
          <h3>${esc(article.title)}</h3>
          ${article.summary ? `<p>${esc(article.summary)}</p>` : ""}
          <a class="read-more" href="#" data-article="${esc(article.id)}">اقرأ المزيد ←</a>
        </div>
      </article>`).join("");
    target.querySelectorAll("[data-article]").forEach((link) => link.addEventListener("click", (event) => {
      event.preventDefault(); showArticle(link.dataset.article);
    }));
  }
  function showArticle(id) {
    const article = articles.find((item) => item.id === id);
    if (!article) return;
    $("articleModalContent").innerHTML = `
      <small>${esc(categoryName(article))}</small>
      <h2>${esc(article.title)}</h2>
      ${article.cover_image ? `<img src="${esc(article.cover_image)}" alt="${esc(article.title)}">` : ""}
      ${article.summary ? `<p><strong>${esc(article.summary)}</strong></p>` : ""}
      <div>${esc(article.content || "").replace(/\n/g, "<br>")}</div>`;
    openModal("articleModal");
  }
  function renderOpinions() {
    const opinionArticles = articles.filter((article) => {
      const category = categories.find((item) => item.id === article.category_id);
      return category?.slug === "analysis-opinion" || article.category === "التحليلات والرأي";
    }).slice(0, 6);
    $("opinionList").innerHTML = opinionArticles.length
      ? opinionArticles.map((article) => `<div class="opinion-item"><h3><a href="#" data-opinion="${esc(article.id)}">${esc(article.title)}</a></h3><small>${esc(categoryName(article))}</small></div>`).join("")
      : '<div class="empty-state">لا توجد مقالات رأي منشورة حاليًا.</div>';
    $("opinionList").querySelectorAll("[data-opinion]").forEach((link) => link.addEventListener("click", (event) => {
      event.preventDefault(); showArticle(link.dataset.opinion);
    }));
  }
  function searchArticles(event) {
    event?.preventDefault();
    const query = ($("searchInput")?.value || "").trim().toLocaleLowerCase();
    const filtered = query ? articles.filter((article) =>
      [article.title, article.summary, article.content, article.category]
        .some((value) => String(value || "").toLocaleLowerCase().includes(query))
    ) : articles;
    renderArticles(filtered);
  }
  $("searchForm")?.addEventListener("submit", searchArticles);
  $("showAll")?.addEventListener("click", (event) => { event.preventDefault(); renderArticles(articles); });

  async function loadSite() {
    $("yearNow").textContent = new Date().getFullYear();
    const now = new Date();
    $("todayDate").textContent = new Intl.DateTimeFormat("ar-EG", {
      weekday:"long", day:"numeric", month:"long", year:"numeric"
    }).format(now);
    if (!db) {
      $("articlesGrid").innerHTML = '<div class="empty-state">تعذر الاتصال بقاعدة البيانات. تأكدي من وجود إعدادات Supabase الصحيحة في config.js.</div>';
      return;
    }
    try {
      const [categoryResult, articleResult, contributorResult] = await Promise.all([
        db.from("categories").select("id,name,slug,sort_order").eq("is_active", true).order("sort_order"),
        db.from("articles").select("id,title,summary,content,cover_image,category,category_id,status,published_at").eq("status", "published").order("published_at", { ascending:false }),
        db.from("contributors").select("id").eq("is_active", true)
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (articleResult.error) throw articleResult.error;
      categories = categoryResult.data || [];
      articles = articleResult.data || [];
      renderCategories();
      renderArticles(articles);
      renderOpinions();
      $("articleCount").textContent = articles.length;
      $("analystCount").textContent = contributorResult.error ? "—" : (contributorResult.data || []).length;
      $("categoryCount").textContent = categories.length;
    } catch (error) {
      console.error("Ehdathiyat loading error:", error);
      $("articlesGrid").innerHTML = '<div class="empty-state">تعذر تحميل المحتوى الآن. قد نحتاج إلى مراجعة صلاحيات القراءة في Supabase.</div>';
    }
  }
  loadSite();
})();
