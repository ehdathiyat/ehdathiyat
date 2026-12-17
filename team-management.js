
"use strict";

(() => {
  const client = window.supabase.createClient(
    window.EHDATHIYAT_SUPABASE_URL,
    window.EHDATHIYAT_SUPABASE_ANON_KEY
  );

  const container = document.getElementById("team-management");
  if (!container) return;

  let members = [];

  const escapeHTML = (value = "") =>
    String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  async function loadMembers() {
    container.innerHTML = "<p>جارٍ تحميل بيانات الفريق...</p>";

    try {
      const { data, error } =
        await client.rpc("owner_team_directory_v1");

      if (error) throw error;

      members = data || [];
      render();

    } catch (error) {
      container.textContent =
        "تعذر تحميل بيانات الفريق: " + error.message;
    }
  }

  function render() {
    const pending = members.filter(
      member => member.approval_status === "pending"
    );

    const approved = members.filter(
      member => member.approval_status === "approved"
    );

    container.innerHTML = `
      <section class="team-section">
        <h2>طلبات الانضمام (${pending.length})</h2>

        ${pending.length ? pending.map(member => `
          <article class="team-member">
            <h3>${escapeHTML(member.full_name || "اسم غير مسجل")}</h3>
            <p>${escapeHTML(member.email || "بريد غير متاح")}</p>
            <p>الدور المطلوب: مساهم</p>

            <button type="button"
              data-action="approve"
              data-id="${escapeHTML(member.user_id)}">
              موافقة
            </button>

            <button type="button"
              data-action="reject"
              data-id="${escapeHTML(member.user_id)}">
              رفض
            </button>
          </article>
        `).join("") : "<p>لا توجد طلبات معلقة.</p>"}
      </section>

      <section class="team-section">
        <h2>أعضاء الفريق (${approved.length})</h2>

        ${approved.map(member => `
          <article class="team-member">
            <h3>${escapeHTML(member.full_name || "اسم غير مسجل")}</h3>
            <p>${escapeHTML(member.email || "بريد غير متاح")}</p>
            <p>الدور: ${
              member.role === "owner" ? "مالكة" :
              member.role === "editor" ? "محرر" : "مساهم"
            }</p>

            ${member.role !== "owner" ? `
              <select data-role-id="${escapeHTML(member.user_id)}">
                <option value="contributor"
                  ${member.role === "contributor" ? "selected" : ""}>
                  مساهم
                </option>
                <option value="editor"
                  ${member.role === "editor" ? "selected" : ""}>
                  محرر
                </option>
              </select>
            ` : ""}
          </article>
        `).join("")}
      </section>
    `;

    container.querySelectorAll("[data-action]").forEach(button => {
      button.addEventListener("click", () => reviewMember(
        button.dataset.id,
        button.dataset.action
      ));
    });

    container.querySelectorAll("[data-role-id]").forEach(select => {
      select.addEventListener("change", () => changeRole(
        select.dataset.roleId,
        select.value
      ));
    });
  }

  async function reviewMember(userId, action) {
    let decision = action === "approve" ? "approved" : "rejected";
    let reason = null;

    if (decision === "rejected") {
      reason = prompt("اكتبي سبب رفض طلب الانضمام:");
      if (!reason || !reason.trim()) {
        alert("سبب الرفض مطلوب.");
        return;
      }
    }

    if (!confirm(
      decision === "approved"
        ? "هل تريدين الموافقة على طلب الانضمام؟"
        : "هل تريدين رفض طلب الانضمام؟"
    )) return;

    try {
      const { error } = await client.rpc(
        "review_contributor_request",
        {
          p_target_user_id: userId,
          p_decision: decision,
          p_rejection_reason: reason
        }
      );

      if (error) throw error;

      alert("تم تنفيذ القرار بنجاح.");
      await loadMembers();

    } catch (error) {
      alert("تعذر تنفيذ القرار: " + error.message);
    }
  }

  async function changeRole(userId, newRole) {
    if (!confirm("هل تريدين تغيير صلاحية هذا العضو؟")) {
      await loadMembers();
      return;
    }

    try {
      const { error } = await client.rpc("set_member_role", {
        p_target_user_id: userId,
        p_new_role: newRole
      });

      if (error) throw error;

      alert("تم تحديث صلاحية العضو.");
      await loadMembers();

    } catch (error) {
      alert("تعذر تغيير الصلاحية: " + error.message);
      await loadMembers();
    }
  }

  loadMembers();
})();
