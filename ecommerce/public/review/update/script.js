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
  document.getElementById("reviewForm").addEventListener("submit", updateReview);
});

async function loadReview() {
  const reviewId = Number(localStorage.getItem("selectedReviewId"));
  const data = await fetchProductReviews(localStorage.getItem("selectedProductId"));
  const review = data.success && data.reviews.find((r) => r.id === reviewId);
  if (!review) {
    showMessage(data.message || "Review not found.", "error");
    document.getElementById("reviewForm").classList.add("hidden");
    return;
  }
  document.getElementById("rating").value = review.rating;
  document.getElementById("reviewText").value = review.reviewText || "";
}

async function updateReview(event) {
  event.preventDefault();
  const data = await apiRequest("/api/review/update", "PUT", {
    id: localStorage.getItem("selectedReviewId"),
    rating: document.getElementById("rating").value,
    review_text: document.getElementById("reviewText").value.trim(),
  });

  if (data.success) {
    showMessage("Review updated! Redirecting...", "success");
    setTimeout(() => (window.location.href = "/review/retrieve/all"), 1200);
  } else {
    showMessage(data.message || "Failed to update review.", "error");
  }
}
