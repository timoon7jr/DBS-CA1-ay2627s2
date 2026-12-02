document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";

  const productId = localStorage.getItem("selectedProductId");
  if (!productId) {
    window.location.href = "/product/retrieve";
    return;
  }
  document.getElementById("productName").textContent =
    localStorage.getItem("selectedProductName") || "Selected product";

  document.getElementById("reviewForm").addEventListener("submit", createReview);
});

async function createReview(event) {
  event.preventDefault();
  const rating = document.getElementById("rating").value;
  const reviewText = document.getElementById("reviewText").value.trim();

  if (!rating) {
    showMessage("Please select a rating.", "error");
    return;
  }

  const data = await apiRequest("/api/review/create", "POST", {
    product_id: localStorage.getItem("selectedProductId"),
    rating,
    review_text: reviewText,
  });

  if (data.success) {
    showMessage("Review submitted! Redirecting to the reviews...", "success");
    setTimeout(() => (window.location.href = "/review/retrieve/all"), 1200);
  } else {
    showMessage(data.message || "Failed to submit review.", "error");
  }
}
