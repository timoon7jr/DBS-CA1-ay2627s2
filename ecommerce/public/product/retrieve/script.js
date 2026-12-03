let allProducts = [];
let currentProductId = null; // set while the single-product view is open

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  // Comment buttons use data attributes + one delegated listener. Inline onclick
  // handlers cannot be used here: inside them `createComment` resolves to the
  // built-in document.createComment() instead of the function below.
  document.getElementById("productDetail").addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    const { action, reviewId, parentId, commentId } = el.dataset;
    if (action === "post-comment") createComment(Number(reviewId), parentId ? Number(parentId) : null);
    else if (action === "delete-comment") deleteComment(Number(commentId));
    else if (action === "toggle-reply") toggleReply(Number(commentId));
    else if (action === "back") backToList();
  });

  // /product/retrieve?id=3 opens the single-product view directly
  const id = new URLSearchParams(window.location.search).get("id");
  if (id) {
    viewProduct(id);
  } else {
    loadProducts();
  }
});

// ---------------------------------------------------------------
// Comments (create / reply / delete). All rules are enforced by the
// database functions create_comment() and delete_comment(); this code
// only sends the request and shows the message the database returns.
// ---------------------------------------------------------------

// Top-level comment on a review, or a reply when parentCommentId is given.
async function createComment(reviewId, parentCommentId = null) {
  const inputId = parentCommentId ? `replyText-${parentCommentId}` : `commentText-${reviewId}`;
  const input = document.getElementById(inputId);
  const data = await apiRequest("/api/comment/create", "POST", {
    review_id: reviewId,
    parent_comment_id: parentCommentId,
    comment_text: input ? input.value : "",
  });
  if (data.success) {
    await viewProduct(currentProductId);
    showSuccess(data.message);
  } else {
    showError(data.message || "Failed to post comment.");
  }
}

async function deleteComment(commentId) {
  if (!confirm("Delete this comment? Any replies to it will be deleted too.")) return;
  const data = await apiRequest("/api/comment/delete", "DELETE", { id: commentId });
  if (data.success) {
    await viewProduct(currentProductId);
    showSuccess(data.message);
  } else {
    showError(data.message || "Failed to delete comment.");
  }
}

function toggleReply(commentId) {
  document.getElementById(`replyBox-${commentId}`).classList.toggle("hidden");
}

// ---------------------------------------------------------------
// Product list
// ---------------------------------------------------------------
async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${escapeHtml(p.productType || "Bottle")}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${escapeHtml(p.name)}</div>
          <div class="product-description">${escapeHtml(p.description || "No description available.")}</div>
          <div class="product-country">🌏 Made in ${escapeHtml(p.country || "N/A")}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn-review" onclick="viewProduct(${p.id})">
            💬 View Reviews &amp; Comments
          </button>
          <button class="btn-review btn-secondary" style="margin-top:8px"
                  onclick="goToReview(${p.id}, '${encodeURIComponent(p.name).replace(/'/g, '%27')}')">
            ✍️ Write a Review
          </button>
        </div>
      </div>`;
  }).join("");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

// ---------------------------------------------------------------
// Single product: details, reviews and threaded comments
// ---------------------------------------------------------------
async function viewProduct(productId) {
  currentProductId = productId;
  const detail = document.getElementById("productDetail");
  const data = await apiRequest(`/api/product/retrieve/${productId}`, "GET");

  document.getElementById("listView").classList.add("hidden");
  detail.classList.remove("hidden");

  if (!data.success) {
    detail.innerHTML = `${backButton()}<div id="detailMessage" class="message error">${escapeHtml(data.message || "Failed to load product.")}</div>`;
    return;
  }

  const p = data.product;
  const manufactured = p.manufacturedOn ? new Date(p.manufacturedOn).toLocaleString("en-SG") : "–";
  detail.innerHTML = `
    ${backButton()}
    <div id="detailMessage" class="message hidden"></div>
    <table class="product-table">
      <thead>
        <tr><th>Name</th><th>Description</th><th>Unit Price</th><th>Country</th><th>Product Type</th><th>Image</th><th>Manufactured On</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(p.name)}</td>
          <td>${escapeHtml(p.description || "–")}</td>
          <td>S$${parseFloat(p.unitPrice).toFixed(2)}</td>
          <td>${escapeHtml(p.country || "–")}</td>
          <td>${escapeHtml(p.productType || "–")}</td>
          <td style="font-size:2rem;text-align:center">🍶</td>
          <td>${manufactured}</td>
        </tr>
      </tbody>
    </table>
    <h2 class="reviews-title">Reviews For This Product</h2>
    ${data.reviews.length ? data.reviews.map(renderReview).join("") : `
      <div class="no-results"><div class="no-results-icon">📝</div><h3>No reviews yet</h3></div>`}`;
}

function backButton() {
  return `<div class="detail-back"><button class="btn-review btn-secondary btn-small" data-action="back">← Back to products</button></div>`;
}

function backToList() {
  currentProductId = null;
  window.history.replaceState({}, "", "/product/retrieve");
  document.getElementById("productDetail").classList.add("hidden");
  document.getElementById("listView").classList.remove("hidden");
  if (allProducts.length === 0) loadProducts();
}

function renderReview(r) {
  const isAuthor = r.memberId === currentMemberId();
  const topLevelBox = isAuthor
    ? `<p class="no-comment-note">This is your review. You can reply to other members' comments below.</p>`
    : `<div class="comment-form">
         <input type="text" id="commentText-${r.id}" placeholder="Add a comment..." maxlength="500"/>
         <button class="btn-review btn-small" data-action="post-comment" data-review-id="${r.id}">Post</button>
       </div>`;

  return `
    <div class="review-card">
      <div class="review-line"><strong>Member Username:</strong> ${escapeHtml(r.memberUsername)}</div>
      <div class="review-line"><strong>Rating:</strong> <span class="review-stars">${renderStars(r.rating)}</span></div>
      <div class="review-line"><strong>Review Text:</strong> ${escapeHtml(r.reviewText) || "<em>No written review.</em>"}</div>
      <div class="review-meta">Last Updated: ${formatDate(r.updatedAt)}</div>
      <div class="comments">
        ${r.comments.map((c) => renderComment(c, r.id)).join("")}
        ${topLevelBox}
      </div>
    </div>`;
}

// Comments arrive flattened in display order with a `depth`; indent by depth.
function renderComment(c, reviewId) {
  const indent = Math.min(c.depth, 6) * 24;
  const own = c.memberId === currentMemberId();
  return `
    <div class="comment-item" style="margin-left:${indent}px">
      <div class="comment">
        <div>
          <span class="comment-author">${escapeHtml(c.memberUsername)}</span>
          <span class="review-meta"> · ${formatDate(c.createdAt)}</span><br/>
          ${escapeHtml(c.commentText)}
        </div>
      </div>
      <div class="comment-actions">
        <button class="link-btn reply" data-action="toggle-reply" data-comment-id="${c.id}">Reply</button>
        ${own ? `<button class="link-btn" data-action="delete-comment" data-comment-id="${c.id}">Delete</button>` : ""}
      </div>
      <div class="comment-form reply-form hidden" id="replyBox-${c.id}">
        <input type="text" id="replyText-${c.id}" placeholder="Write a reply..." maxlength="500"/>
        <button class="btn-review btn-small" data-action="post-comment" data-review-id="${reviewId}" data-parent-id="${c.id}">Reply</button>
      </div>
    </div>`;
}

function goToReview(productId, productName) {
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", decodeURIComponent(productName));
  window.location.href = "/review/create";
}

// Messages go to whichever view is open.
function messageEl() {
  return document.getElementById(currentProductId ? "detailMessage" : "message");
}

function showError(msg) {
  const el = messageEl();
  if (!el) return;
  el.textContent = msg;
  el.className = "message error";
}

function showSuccess(msg) {
  const el = messageEl();
  if (!el) return;
  el.textContent = msg;
  el.className = "message success";
}
