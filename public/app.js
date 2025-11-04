let currentUser = null;
let currentPunishments = [];

// Register event listeners after DOM is ready to avoid race conditions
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
  // Ensure search handlers are bound
  bindSearchInput();
});

// debounce helper
function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

// Bind search input safely (idempotent)
function bindSearchInput() {
  const s = document.getElementById("searchInput");
  const clearBtn = document.getElementById("clearSearchBtn");
  if (!s) return;
  // remove previous handler if present
  if (window._punishmentsSearchHandler) {
    try {
      s.removeEventListener("input", window._punishmentsSearchHandler);
    } catch (e) {}
  }
  window._punishmentsSearchHandler = debounce(
    () => displayPunishments(currentPunishments),
    200
  );
  s.addEventListener("input", window._punishmentsSearchHandler);
  if (clearBtn) {
    clearBtn.removeEventListener("click", window._punishmentsClearHandler);
    window._punishmentsClearHandler = () => {
      s.value = "";
      displayPunishments(currentPunishments);
    };
    clearBtn.addEventListener("click", window._punishmentsClearHandler);
  }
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

// Authentication Functions
async function handleLogin(e) {
  e.preventDefault();
  clearErrors();
  const usernameEl = document.getElementById("username");
  const passwordEl = document.getElementById("password");
  const username = usernameEl ? usernameEl.value : "";
  const password = passwordEl ? passwordEl.value : "";

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (response.ok) {
      const data = await response.json();
      currentUser = data;
      setupUserControls();
      showPunishments();
      return;
    }
    const err = await response.json().catch(() => ({}));
    showError("passwordError", err.error || "Invalid credentials");
  } catch (error) {
    console.error("Login failed (network):", error);
    showError(
      "passwordError",
      "Unable to reach server — please ensure the backend is running."
    );
  }
}

function setupUserControls() {
  const loginSection = document.getElementById("loginSection");
  const userControls = document.getElementById("userControls");
  const welcomeMessage = document.getElementById("welcomeMessage");
  const addBtn = document.getElementById("addPunishmentBtn");

  if (loginSection) loginSection.classList.add("hidden");
  if (userControls) userControls.classList.remove("hidden");
  if (welcomeMessage && currentUser)
    welcomeMessage.textContent = `Welcome, ${currentUser.username}`;
  if (addBtn && currentUser)
    addBtn.style.display = ["admin", "moderator"].includes(currentUser.role)
      ? "block"
      : "none";
}

function handleLogout() {
  currentUser = null;
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  const usernameEl = document.getElementById("username");
  const passwordEl = document.getElementById("password");

  if (loginSection) loginSection.classList.remove("hidden");
  if (punishmentsSection) punishmentsSection.classList.add("hidden");
  if (usernameEl) usernameEl.value = "";
  if (passwordEl) passwordEl.value = "";
  clearErrors();
}

// Punishment Management Functions
async function showPunishments() {
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  const userControls = document.getElementById("userControls");

  if (loginSection) loginSection.classList.add("hidden");
  if (punishmentsSection) punishmentsSection.classList.remove("hidden");
  if (userControls) userControls.classList.toggle("hidden", !currentUser);

  await loadPunishments();
  // make sure search handlers are attached after punishments are rendered
  bindSearchInput();
}

async function loadPunishments() {
  showLoader();
  try {
    const response = await fetch("/api/punishments");
    if (!response.ok) throw new Error("Network response not ok");
    const punishments = await response.json();
    currentPunishments = punishments || [];
    displayPunishments(currentPunishments);
  } catch (error) {
    console.error("Error loading punishments:", error);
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

  // apply search filter if present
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

  filtered.forEach((punishment) => {
    const div = document.createElement("div");
    div.className = "punishment-item";
    const safeType = punishment.punishment_type || "";
    const safeTarget = punishment.target_user || "";
    const safeReason = punishment.reason || "";
    const safeCreator = punishment.created_by || "";
    const createdAt = punishment.created_at
      ? new Date(punishment.created_at).toLocaleString()
      : "";

    div.innerHTML = `
            <div class="punishment-header">
                <span class="punishment-type">${safeType}</span>
                ${getActionButtons(punishment.id)}
            </div>
            <div class="punishment-target">User: ${safeTarget}</div>
            <div class="punishment-reason">Reason: ${safeReason}</div>
            <div class="punishment-meta">
                Created by: ${safeCreator}
                <br>
                Date: ${createdAt}
            </div>
        `;
    list.appendChild(div);
  });
}

function getActionButtons(punishmentId) {
  if (!currentUser || currentUser.role !== "admin") return "";
  // use inline handlers to call global functions
  return `
        <div class="punishment-actions">
            <button class="action-btn" onclick="showEditModal(${punishmentId})">Edit</button>
            <button class="action-btn" onclick="deletePunishment(${punishmentId})">Delete</button>
        </div>
    `;
}

// Modal Management
function showAddPunishmentModal() {
  const modal = document.getElementById("punishmentModal");
  if (modal) modal.classList.remove("hidden");
}

function closeModal() {
  const modal = document.getElementById("punishmentModal");
  if (modal) modal.classList.add("hidden");
  const form = document.getElementById("punishmentForm");
  if (form) form.reset();
}

function showEditModal(punishmentId) {
  const modal = document.getElementById("editModal");
  if (modal) modal.classList.remove("hidden");
  const idEl = document.getElementById("editId");
  if (idEl) idEl.value = punishmentId;
}

function closeEditModal() {
  const modal = document.getElementById("editModal");
  if (modal) modal.classList.add("hidden");
  const form = document.getElementById("editForm");
  if (form) form.reset();
}

// CRUD Operations
async function handleAddPunishment(e) {
  e.preventDefault();

  const targetEl = document.getElementById("targetUser");
  const typeEl = document.getElementById("punishmentType");
  const reasonEl = document.getElementById("reason");

  const punishmentData = {
    target_user: targetEl ? targetEl.value : "",
    punishment_type: typeEl ? typeEl.value : "",
    reason: reasonEl ? reasonEl.value : "",
  };

  try {
    showLoader();
    const response = await fetch("/api/punishments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(punishmentData),
    });
    if (response.ok) {
      closeModal();
      await loadPunishments();
    } else if (response.status === 401) {
      showError("passwordError", "You must be logged in to add punishments");
    } else {
      const err = await response.json().catch(() => ({}));
      showError("passwordError", err.error || "Error adding punishment");
    }
  } catch (error) {
    console.error("Error adding punishment:", error);
    showError("passwordError", "Unable to add punishment — network error");
  } finally {
    hideLoader();
  }
}

async function handleEditPunishment(e) {
  e.preventDefault();

  const punishmentId = document.getElementById("editId").value;
  const targetEl = document.getElementById("editTargetUser");
  const typeEl = document.getElementById("editPunishmentType");
  const reasonEl = document.getElementById("editReason");

  const punishmentData = {
    target_user: targetEl ? targetEl.value : "",
    punishment_type: typeEl ? typeEl.value : "",
    reason: reasonEl ? reasonEl.value : "",
  };

  try {
    showLoader();
    const response = await fetch(`/api/punishments/${punishmentId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(punishmentData),
    });
    if (response.ok) {
      closeEditModal();
      await loadPunishments();
    } else if (response.status === 401 || response.status === 403) {
      showError(
        "passwordError",
        "You do not have permission to edit this punishment"
      );
    } else {
      const err = await response.json().catch(() => ({}));
      showError("passwordError", err.error || "Error updating punishment");
    }
  } catch (error) {
    console.error("Error updating punishment:", error);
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

  if (msgEl) msgEl.textContent = message;
  modal.classList.remove("hidden");

  function cleanup() {
    if (yesBtn) yesBtn.removeEventListener("click", yesHandler);
    if (noBtn) noBtn.removeEventListener("click", noHandler);
    modal.classList.add("hidden");
  }

  async function yesHandler() {
    cleanup();
    try {
      await onConfirm();
    } catch (err) {
      console.error("Confirm action failed", err);
      alert("An error occurred");
    }
  }

  function noHandler() {
    cleanup();
  }

  if (yesBtn) yesBtn.addEventListener("click", yesHandler);
  if (noBtn) noBtn.addEventListener("click", noHandler);
}

async function deletePunishment(id) {
  showConfirmModal(
    "Are you sure you want to delete this punishment?",
    async () => {
      try {
        showLoader();
        const response = await fetch(`/api/punishments/${id}`, {
          method: "DELETE",
        });
        if (response.ok) {
          await loadPunishments();
        } else if (response.status === 401 || response.status === 403) {
          const err = await response.json().catch(() => ({}));
          showError("passwordError", err.error || "Not allowed to delete");
        } else {
          const err = await response.json().catch(() => ({}));
          showError("passwordError", err.error || "Error deleting punishment");
        }
      } catch (error) {
        console.error("Error deleting punishment:", error);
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

function showError(elementId, message) {
  const errorElement = document.getElementById(elementId);
  if (errorElement) {
    errorElement.textContent = message;
    errorElement.style.opacity = "1";
  }
}

function clearErrors() {
  document.querySelectorAll(".error-message").forEach((element) => {
    element.textContent = "";
    element.style.opacity = "0";
  });
}

function backToLogin() {
  const loginSection = document.getElementById("loginSection");
  const punishmentsSection = document.getElementById("punishmentsSection");
  const userControls = document.getElementById("userControls");
  const usernameEl = document.getElementById("username");
  const passwordEl = document.getElementById("password");

  if (loginSection) loginSection.classList.remove("hidden");
  if (punishmentsSection) punishmentsSection.classList.add("hidden");
  if (userControls) userControls.classList.add("hidden");
  if (usernameEl) usernameEl.value = "";
  if (passwordEl) passwordEl.value = "";
  clearErrors();
}
