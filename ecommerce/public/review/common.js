// Shared helpers for the review pages.

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };
}

function currentMemberId() {
  return Number(localStorage.getItem("memberId"));
}

function isAdmin() {
  return Number(localStorage.getItem("role")) === 1;
}

function canModify(ownerId) {
  return isAdmin() || currentMemberId() === ownerId;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML;
}

function renderStars(rating) {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function formatDate(value) {
  return new Date(value).toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" });
}

function showMessage(msg, type) {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = msg;
  el.className = `message ${type}`;
}

// Sends a JSON request and returns the parsed body; network failures become { success: false }.
async function apiRequest(url, method, body) {
  try {
    const res = await fetch(url, {
      method,
      headers: authHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: "Network error. Please try again." };
  }
}

async function fetchProductReviews(productId) {
  return apiRequest(`/api/review/retrieve/all/${productId}`, "GET");
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
