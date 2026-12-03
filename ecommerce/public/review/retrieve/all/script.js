document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";
  loadMyReviews();
});

async function loadMyReviews() {
  const list = document.getElementById("reviewList");
  const data = await fetchMyReviews();
  if (!data.success) {
    showMessage(data.message || "Failed to load your reviews.", "error");
    return;
  }

  if (data.reviews.length === 0) {
    list.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">📝</div>
        <h3>You haven't written any reviews yet</h3>
        <p>Open a product you have received and click "Write a Review".</p>
      </div>`;
    return;
  }

  list.innerHTML = data.reviews
    .map(
      (r) => `
      <div class="review-card">
        <div class="review-product">${escapeHtml(r.productName)}</div>
        <div class="review-line"><strong>Rating:</strong> <span class="review-stars">${renderStars(r.rating)}</span></div>
        <div class="review-line"><strong>Review Text:</strong> ${escapeHtml(r.reviewText) || "<em>No written review.</em>"}</div>
        <div class="review-meta">Last Updated: ${formatDate(r.updatedAt)} · ${r.commentCount} comment(s)</div>
        <div class="review-actions" style="margin-top:12px">
          <button class="btn-review btn-small" onclick="goToUpdate(${r.id})">Update</button>
          <button class="btn-review btn-small btn-danger" onclick="goToDelete(${r.id})">Delete</button>
        </div>
      </div>`
    )
    .join("");
}

function goToUpdate(reviewId) {
  localStorage.setItem("selectedReviewId", reviewId);
  window.location.href = "/review/update";
}

function goToDelete(reviewId) {
  localStorage.setItem("selectedReviewId", reviewId);
  window.location.href = "/review/delete";
}
