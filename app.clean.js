// Server-only client JavaScript for the punishment tracker
let currentUser = null;
let currentPunishments = [];

// debounce helper
function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

// Loading overlay helpers
function showLoader() {
  const o = document.getElementById("loadingOverlay");
  if (o) o.classList.remove("hidden");
}

function hideLoader() {
  const o = document.getElementById("loadingOverlay");
  if (o) o.classList.add("hidden");
}

// DOM ready wiring
document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) loginForm.addEventListener("submit", handleLogin);

  const viewBtn = document.getElementById("viewPunishmentsBtn");
  if (viewBtn) viewBtn.addEventListener("click", showPunishments);

  const addBtn = document.getElementById("addPunishmentBtn");
  if (addBtn) addBtn.addEventListener("click", showAddPunishmentModal);

  const punishmentForm = document.getElementById("punishmentForm");
  if (punishmentForm)
    punishmentForm.addEventListener("submit", handleAddPunishment);

  const editForm = document.getElementById("editForm");
  if (editForm) editForm.addEventListener("submit", handleEditPunishment);

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);

  const backBtn = document.getElementById("backToLoginBtn");
  if (backBtn) backBtn.addEventListener("click", backToLogin);

  // Search input handling
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  if (searchInput) {
    searchInput.addEventListener(
      "input",
      debounce(() => displayPunishments(currentPunishments), 200)
    );
  }
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      displayPunishments(currentPunishments);
    });
  }
});

// Authentication (server-only)
async function handleLogin(e) {
  e.preventDefault();
  clearErrors();
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (res.ok) {
      const data = await res.json();
      currentUser = data;
      setupUserControls();
      showPunishments();
      return;
    }

    const err = await res.json().catch(() => ({}));
    showError("passwordError", err.error || "Invalid credentials");
  } catch (err) {
    console.error("Login network error", err);
    showError(
      "passwordError",
      "Unable to reach server — ensure the backend is running."
    );
  }
}

function setupUserControls() {
  const loginSection = document.getElementById("loginSection");
  const userControls = document.getElementById("userControls");
  if (loginSection) loginSection.classList.add("hidden");
  if (userControls) userControls.classList.remove("hidden");
  const welcome = document.getElementById("welcomeMessage");
  if (welcome) welcome.textContent = `Welcome, ${currentUser.username}`;
  const addBtn = document.getElementById("addPunishmentBtn");
  if (addBtn)
    addBtn.style.display = ["admin", "moderator"].includes(currentUser.role)
      ? "block"
      : "none";
}

function handleLogout() {
  currentUser = null;
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  if (loginSection) loginSection.classList.remove("hidden");
  if (punishmentsSection) punishmentsSection.classList.add("hidden");
  const u = document.getElementById("username");
  const p = document.getElementById("password");
  if (u) u.value = "";
  if (p) p.value = "";
}

// Punishment listing
async function showPunishments() {
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  const userControls = document.getElementById("userControls");
  if (loginSection) loginSection.classList.add("hidden");
  if (punishmentsSection) punishmentsSection.classList.remove("hidden");
  if (userControls) userControls.classList.add("hidden");
  await loadPunishments();
}

async function loadPunishments() {
  showLoader();
  try {
    const res = await fetch("/api/punishments");
    if (!res.ok) throw new Error("Server returned error");
    const data = await res.json();
    currentPunishments = data;
    displayPunishments(currentPunishments);
  } catch (err) {
    console.error("Failed to load punishments", err);
    currentPunishments = [];
    displayPunishments(currentPunishments);
    showError(
      "passwordError",
      "Unable to load punishments — server unreachable."
    );
  } finally {
    hideLoader();
  }
}

function displayPunishments(punishments) {
  const list = document.getElementById("punishmentsList");
  if (!list) return;
  list.innerHTML = "";

  const qEl = document.getElementById("searchInput");
  const q = qEl ? qEl.value.trim().toLowerCase() : "";
  const filtered = q
    ? punishments.filter((p) => {
        return (
          (p.target_user && p.target_user.toLowerCase().includes(q)) ||
          (p.reason && p.reason.toLowerCase().includes(q)) ||
          (p.punishment_type && p.punishment_type.toLowerCase().includes(q)) ||
          (p.created_by && p.created_by.toLowerCase().includes(q))
        );
      })
    : punishments;

  filtered.forEach((p) => {
    const div = document.createElement("div");
    div.className = "punishment-item";
    div.innerHTML = `\
      <div class="punishment-header">\
        <span class="punishment-type">${escapeHtml(p.punishment_type)}</span>\
        ${getActionButtons(p.id)}\
      </div>\
      <div class="punishment-target">User: ${escapeHtml(p.target_user)}</div>\
      <div class="punishment-reason">Reason: ${escapeHtml(p.reason)}</div>\
      <div class="punishment-meta">Created by: ${escapeHtml(
        p.created_by
      )}<br>Date: ${new Date(p.created_at).toLocaleString()}</div>\
    `;
    list.appendChild(div);
  });
}

function getActionButtons(id) {
  if (!currentUser || currentUser.role !== "admin") return "";
  return `\
    <div class="punishment-actions">\
      <button class="action-btn" onclick="showEditModal(${id})">Edit</button>\
      <button class="action-btn" onclick="deletePunishment(${id})">Delete</button>\
    </div>\
  `;
}

// Basic XSS escape for inserted strings
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Modal controls
function showAddPunishmentModal() {
  const m = document.getElementById("punishmentModal");
  if (m) m.classList.remove("hidden");
}

function closeModal() {
  const m = document.getElementById("punishmentModal");
  if (m) m.classList.add("hidden");
  const f = document.getElementById("punishmentForm");
  if (f) f.reset();
}

function showEditModal(id) {
  const m = document.getElementById("editModal");
  if (!m) return;
  m.classList.remove("hidden");
  // populate form values from currentPunishments
  const p = currentPunishments.find((x) => x.id === id);
  if (!p) return;
  const eid = document.getElementById("editId");
  const etarget = document.getElementById("editTargetUser");
  const etype = document.getElementById("editPunishmentType");
  const ereason = document.getElementById("editReason");
  if (eid) eid.value = p.id;
  if (etarget) etarget.value = p.target_user || "";
  if (etype) etype.value = p.punishment_type || "";
  if (ereason) ereason.value = p.reason || "";
}

function closeEditModal() {
  const m = document.getElementById("editModal");
  if (m) m.classList.add("hidden");
  const f = document.getElementById("editForm");
  if (f) f.reset();
}

// CRUD
async function handleAddPunishment(e) {
  e.preventDefault();
  clearErrors();
  const data = {
    target_user: document.getElementById("targetUser").value,
    punishment_type: document.getElementById("punishmentType").value,
    reason: document.getElementById("reason").value,
  };
  try {
    showLoader();
    const res = await fetch("/api/punishments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      closeModal();
      await loadPunishments();
    } else if (res.status === 401) {
      showError("passwordError", "You must be logged in to add punishments");
    } else {
      const err = await res.json().catch(() => ({}));
      showError("passwordError", err.error || "Error adding punishment");
    }
  } catch (err) {
    console.error("Network error adding punishment", err);
    showError("passwordError", "Unable to add punishment — network error");
  } finally {
    hideLoader();
  }
}

async function handleEditPunishment(e) {
  e.preventDefault();
  clearErrors();
  const id = document.getElementById("editId").value;
  const data = {
    target_user: document.getElementById("editTargetUser").value,
    punishment_type: document.getElementById("editPunishmentType").value,
    reason: document.getElementById("editReason").value,
  };
  try {
    showLoader();
    const res = await fetch(`/api/punishments/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      closeEditModal();
      await loadPunishments();
    } else if (res.status === 401 || res.status === 403) {
      showError(
        "passwordError",
        "You do not have permission to edit this punishment"
      );
    } else {
      const err = await res.json().catch(() => ({}));
      showError("passwordError", err.error || "Error updating punishment");
    }
  } catch (err) {
    console.error("Network error updating punishment", err);
    showError("passwordError", "Unable to update punishment — network error");
  } finally {
    hideLoader();
  }
}

function showConfirmModal(message, onConfirm) {
  const modal = document.getElementById("confirmModal");
  if (!modal) {
    if (confirm(message)) onConfirm();
    return;
  }
  const msgEl = modal.querySelector(".confirm-message");
  const yesBtn = modal.querySelector(".confirm-yes");
  const noBtn = modal.querySelector(".confirm-no");
  msgEl.textContent = message;
  modal.classList.remove("hidden");
  function cleanup() {
    yesBtn.removeEventListener("click", yesHandler);
    noBtn.removeEventListener("click", noHandler);
  }
  function yesHandler() {
    cleanup();
    modal.classList.add("hidden");
    onConfirm();
  }
  function noHandler() {
    cleanup();
    modal.classList.add("hidden");
  }
  yesBtn.addEventListener("click", yesHandler);
  noBtn.addEventListener("click", noHandler);
}

async function deletePunishment(id) {
  showConfirmModal(
    "Delete this punishment? This cannot be undone.",
    async () => {
      try {
        showLoader();
        const res = await fetch(`/api/punishments/${id}`, { method: "DELETE" });
        if (res.ok) {
          await loadPunishments();
        } else if (res.status === 401 || res.status === 403) {
          showError(
            "passwordError",
            "You do not have permission to delete this punishment"
          );
        } else {
          const err = await res.json().catch(() => ({}));
          showError("passwordError", err.error || "Error deleting punishment");
        }
      } catch (err) {
        console.error("Network error deleting punishment", err);
        showError(
          "passwordError",
          "Unable to delete punishment — network error"
        );
      } finally {
        hideLoader();
      }
    }
  );
}

// UI helpers
function showError(elemId, message) {
  const el = document.getElementById(elemId);
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden");
}

function clearErrors() {
  const els = document.querySelectorAll(".inline-error");
  els.forEach((e) => {
    e.textContent = "";
    e.classList.add("hidden");
  });
}

function backToLogin() {
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  if (loginSection) loginSection.classList.remove("hidden");
  if (punishmentsSection) punishmentsSection.classList.add("hidden");
}

// expose some functions for inline onclick handlers
window.showEditModal = showEditModal;
window.deletePunishment = deletePunishment;
