document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";

  if (!localStorage.getItem("selectedReviewId") || !localStorage.getItem("selectedProductId")) {
    window.location.href = "/review/retrieve/all";
    return;
  }
  loadReview();
});

async function loadReview() {
  const reviewId = Number(localStorage.getItem("selectedReviewId"));
  const preview = document.getElementById("reviewPreview");
  const data = await fetchProductReviews(localStorage.getItem("selectedProductId"));
  const review = data.success && data.reviews.find((r) => r.id === reviewId);
  if (!review) {
    preview.classList.add("hidden");
    showMessage(data.message || "Review not found.", "error");
    return;
  }
  preview.innerHTML = `
    <div class="review-head">
      <span class="review-stars">${renderStars(review.rating)}</span>
      <span class="review-meta">${escapeHtml(review.memberUsername)} · ${formatDate(review.updatedAt)}</span>
    </div>
    <p class="review-text">${escapeHtml(review.reviewText) || "<em>No written review.</em>"}</p>
    <p class="review-meta">${review.comments.length} comment(s) will also be deleted.</p>
    <div class="review-actions" style="margin-top:16px">
      <button class="btn-review btn-danger" onclick="deleteReview()">Delete Review</button>
      <a class="btn-review btn-secondary" style="text-align:center;text-decoration:none"
         href="/review/retrieve/all">Cancel</a>
    </div>`;
}

async function deleteReview() {
  const data = await apiRequest("/api/review/delete", "DELETE", {
    id: localStorage.getItem("selectedReviewId"),
  });
  if (data.success) {
    localStorage.removeItem("selectedReviewId");
    showMessage("Review deleted. Redirecting...", "success");
    setTimeout(() => (window.location.href = "/review/retrieve/all"), 1200);
  } else {
    showMessage(data.message || "Failed to delete review.", "error");
  }
}
