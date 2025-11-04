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

// Authentication Functions (server-only)
async function handleLogin(e) {
  e.preventDefault();
  clearErrors();
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (response.ok) {
      const data = await response.json();
      currentUser = data;
      showPunishments();
      setupUserControls();
      return;
    }
    const err = await response.json().catch(() => ({}));
    showError("passwordError", err.error || "Invalid credentials");
    return;
  } catch (error) {
    console.error("Login failed (network):", error);
    showError(
      "passwordError",
      "Unable to reach server — please ensure the backend is running."
    );
    return;
  }
}

function setupUserControls() {
  document.getElementById("loginSection").classList.add("hidden");
  document.getElementById("userControls").classList.remove("hidden");
  document.getElementById(
    "welcomeMessage"
  ).textContent = `Welcome, ${currentUser.username}`;
  document.getElementById("addPunishmentBtn").style.display = [
    "admin",
    "moderator",
  ].includes(currentUser.role)
    ? "block"
    : "none";
}

function handleLogout() {
  currentUser = null;
  document.getElementById("loginSection").classList.remove("hidden");
  document.getElementById("punishmentsSection").classList.add("hidden");
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";
}

// Punishment Management Functions
async function showPunishments() {
  document.getElementById("loginSection").classList.add("hidden");
  document.getElementById("punishmentsSection").classList.remove("hidden");
  document.getElementById("userControls").classList.add("hidden");
  await loadPunishments();
}

async function loadPunishments() {
  showLoader();
  try {
    const response = await fetch("/api/punishments");
    if (!response.ok) throw new Error("Network response not ok");
    const punishments = await response.json();
    currentPunishments = punishments;
    displayPunishments(currentPunishments);
    hideLoader();
  } catch (error) {
    console.error("Error loading punishments:", error);
    // server-only mode: show empty list and an inline notice
    currentPunishments = [];
    displayPunishments(currentPunishments);
    showError(
      "passwordError",
      "Unable to load punishments — server unreachable."
    );
    hideLoader();
  }
}

function displayPunishments(punishments) {
  const list = document.getElementById("punishmentsList");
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
    div.innerHTML = `
            <div class="punishment-header">
                <span class="punishment-type">${
                  punishment.punishment_type
                }</span>
                ${getActionButtons(punishment.id)}
            </div>
            <div class="punishment-target">User: ${punishment.target_user}</div>
            <div class="punishment-reason">Reason: ${punishment.reason}</div>
            <div class="punishment-meta">
                Created by: ${punishment.created_by}
                <br>
                Date: ${new Date(punishment.created_at).toLocaleString()}
            </div>
        `;
    list.appendChild(div);
  });
}

function getActionButtons(punishmentId) {
  if (!currentUser || currentUser.role !== "admin") return "";

  return `
        <div class="punishment-actions">
            <button class="action-btn" onclick="showEditModal(${punishmentId})">Edit</button>
            <button class="action-btn" onclick="deletePunishment(${punishmentId})">Delete</button>
        </div>
    `;
}

// Modal Management
function showAddPunishmentModal() {
  document.getElementById("punishmentModal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("punishmentModal").classList.add("hidden");
  document.getElementById("punishmentForm").reset();
}

function showEditModal(punishmentId) {
  document.getElementById("editModal").classList.remove("hidden");
  // Here you would typically fetch the punishment details and populate the form
  document.getElementById("editId").value = punishmentId;
}

function closeEditModal() {
  document.getElementById("editModal").classList.add("hidden");
  document.getElementById("editForm").reset();
}

// CRUD Operations
async function handleAddPunishment(e) {
  e.preventDefault();

  const punishmentData = {
    target_user: document.getElementById("targetUser").value,
    punishment_type: document.getElementById("punishmentType").value,
    reason: document.getElementById("reason").value,
  };

  try {
    showLoader();
    const response = await fetch("/api/punishments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(punishmentData),
    });
    hideLoader();
    if (response.ok) {
      closeModal();
      loadPunishments();
    } else if (response.status === 401) {
      showError("passwordError", "You must be logged in to add punishments");
    } else {
      const err = await response.json().catch(() => ({}));
      showError("passwordError", err.error || "Error adding punishment");
    }
  } catch (error) {
    console.error("Error adding punishment:", error);
    hideLoader();
    showError("passwordError", "Unable to add punishment — network error");
  }
}

async function handleEditPunishment(e) {
  e.preventDefault();

  const punishmentId = document.getElementById("editId").value;
  const punishmentData = {
    target_user: document.getElementById("editTargetUser").value,
    punishment_type: document.getElementById("editPunishmentType").value,
    reason: document.getElementById("editReason").value,
  };

  try {
    showLoader();
    const response = await fetch(`/api/punishments/${punishmentId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(punishmentData),
    });
    hideLoader();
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
    hideLoader();
    showError("passwordError", "Unable to update punishment — network error");
  }
}

function showConfirmModal(message, onConfirm) {
  const modal = document.getElementById("confirmModal");
  if (!modal) {
    // Fallback to native confirm if modal missing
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

  yesBtn.addEventListener("click", yesHandler);
  noBtn.addEventListener("click", noHandler);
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
        hideLoader();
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
        hideLoader();
        showError(
          "passwordError",
          "Unable to delete punishment — network error"
        );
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
  document.getElementById("loginSection").classList.remove("hidden");
  document.getElementById("punishmentsSection").classList.add("hidden");
  document.getElementById("userControls").classList.add("hidden");
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";
  clearErrors();
}

// end of file
