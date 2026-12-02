document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  loadProductOptions();
});

async function loadProductOptions() {
  const data = await apiRequest("/api/product/retrieve/all", "GET");
  if (!data.success) {
    showMessage(data.message || "Failed to load products.", "error");
    return;
  }
  const select = document.getElementById("productSelect");
  select.innerHTML = data.products
    .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
    .join("");

  const selected = localStorage.getItem("selectedProductId");
  if (selected) select.value = selected;
  loadReviews();
}

async function loadReviews() {
  const productId = document.getElementById("productSelect").value;
  const list = document.getElementById("reviewList");
  if (!productId) return;
  localStorage.setItem("selectedProductId", productId);

  const data = await fetchProductReviews(productId);
  if (!data.success) {
    showMessage(data.message || "Failed to load reviews.", "error");
    return;
  }
  document.getElementById("message").className = "message hidden";

  if (data.reviews.length === 0) {
    list.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">📝</div>
        <h3>No reviews yet</h3>
        <p>Be the first to review this product.</p>
      </div>`;
    return;
  }
  list.innerHTML = data.reviews.map(renderReview).join("");
}

function renderReview(r) {
  const actions = canModify(r.memberId)
    ? `<div class="review-actions">
         <button class="btn-review btn-small" onclick="goToUpdate(${r.id})">Edit</button>
         <button class="btn-review btn-small btn-danger" onclick="goToDelete(${r.id})">Delete</button>
       </div>`
    : "";

  const comments = r.comments
    .map(
      (c) => `
      <div class="comment">
        <div>
          <span class="comment-author">${escapeHtml(c.memberUsername)}</span>
          <span class="review-meta"> · ${formatDate(c.createdAt)}</span><br/>
          ${escapeHtml(c.commentText)}
        </div>
        ${canModify(c.memberId) ? `<button class="link-btn" onclick="deleteComment(${c.id})">Delete</button>` : ""}
      </div>`
    )
    .join("");

  return `
    <div class="review-card">
      <div class="review-head">
        <span class="review-stars">${renderStars(r.rating)}</span>
        <span class="review-meta">${escapeHtml(r.memberUsername)} · ${formatDate(r.updatedAt)}</span>
      </div>
      <p class="review-text">${escapeHtml(r.reviewText) || "<em>No written review.</em>"}</p>
      ${actions}
      <div class="comments">
        ${comments}
        <div class="comment-form">
          <input type="text" id="commentText-${r.id}" placeholder="Add a comment..."/>
          <button class="btn-review btn-small" onclick="createComment(${r.id})">Post</button>
        </div>
      </div>
    </div>`;
}

async function createComment(reviewId) {
  const input = document.getElementById(`commentText-${reviewId}`);
  const text = input.value.trim();
  if (!text) {
    showMessage("Please enter a comment.", "error");
    return;
  }
  const data = await apiRequest("/api/comment/create", "POST", {
    review_id: reviewId,
    comment_text: text,
  });
  if (data.success) {
    loadReviews();
  } else {
    showMessage(data.message || "Failed to post comment.", "error");
  }
}

async function deleteComment(commentId) {
  if (!confirm("Delete this comment?")) return;
  const data = await apiRequest("/api/comment/delete", "DELETE", { id: commentId });
  if (data.success) {
    loadReviews();
  } else {
    showMessage(data.message || "Failed to delete comment.", "error");
  }
}

function goToUpdate(reviewId) {
  localStorage.setItem("selectedReviewId", reviewId);
  window.location.href = "/review/update";
}

function goToDelete(reviewId) {
  localStorage.setItem("selectedReviewId", reviewId);
  window.location.href = "/review/delete";
}
