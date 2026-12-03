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

// All reviews written by the logged-in member.
async function fetchMyReviews() {
  return apiRequest("/api/review/retrieve/all", "GET");
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
