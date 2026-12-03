// Basic instructions are provided to guide students.
// Students are required to implement any additional code deem necessary
// for their app to work.
document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away
  if (!token || parseInt(role) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("navUsername").textContent = username;

  // Set default date range: last 6 months to today
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
});

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

// Filtering, sorting, joining and aggregation are all done by the database
// function get_sale_order_summary(); this page only sends the chosen options
// and displays what comes back.
const DETAIL_HEAD = `
  <tr>
    <th>Order ID</th><th>Order Date</th><th>Customer Name</th><th>Gender</th>
    <th>Product Name</th><th>Category</th><th>Qty</th><th>Unit Price</th>
    <th>Total Amount</th><th>Status</th>
  </tr>`;

const GROUP_LABELS = {
  product: "Product",
  product_type: "Category",
  gender: "Gender",
  age_group: "Age Group",
  member: "Member",
  month: "Month",
  status: "Order Status",
};

function money(value) {
  return value == null ? "–" : `S$${parseFloat(value).toFixed(2)}`;
}

function summaryParams(groupBy) {
  const params = new URLSearchParams();
  const fields = {
    startDate: "startDate",
    endDate: "endDate",
    productType: "productCategory",
    gender: "genderFilter",
    status: "statusFilter",
    ageGroup: "ageGroupFilter",
    sortBy: "sortBy",
  };
  Object.entries(fields).forEach(([param, id]) => {
    const value = document.getElementById(id).value;
    if (value) params.append(param, value);
  });
  params.append("groupBy", groupBy);
  return params.toString();
}

async function fetchSummary(groupBy) {
  const res = await fetch(`/api/admin/dashboard/salesOrderSummary?${summaryParams(groupBy)}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
  });
  return res.json();
}

async function loadSummary() {
  const msgEl = document.getElementById("message");
  const groupBy = document.getElementById("groupBy").value;
  msgEl.className = "message hidden";
  showLoadingRows();

  try {
    // One call for the table, one grand-total call (groupBy=all) for the stat cards.
    const [table, totals] = await Promise.all([fetchSummary(groupBy), fetchSummary("all")]);
    if (!table.success || !totals.success) {
      showMessage(msgEl, (table.message || totals.message) || "Failed to load data.", "error");
      clearTable();
      return;
    }
    renderTable(table.data, groupBy);
    updateStatCards(totals.data);
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    clearTable();
  }
}

function renderTable(rows, groupBy = "none") {
  const head = document.getElementById("summaryTableHead");
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  const grouped = groupBy !== "none";

  head.innerHTML = grouped
    ? `<tr><th>${GROUP_LABELS[groupBy]}</th><th>Latest Order</th><th>Orders</th><th>Customers</th>
         <th>Total Qty</th><th>Total Amount</th><th>Avg Order Value</th></tr>`
    : DETAIL_HEAD;

  countEl.textContent = `${rows.length} record${rows.length !== 1 ? "s" : ""} found`;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">🔍</div>
            <p>No records match your filter criteria.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  const dateText = (value) =>
    value ? new Date(value).toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" }) : "–";

  tbody.innerHTML = rows.map((row) => {
    if (grouped) {
      return `
        <tr>
          <td><strong>${escapeHtml(row.groupLabel)}</strong></td>
          <td>${dateText(row.orderDatetime)}</td>
          <td>${row.orderCount}</td>
          <td>${row.customerCount}</td>
          <td>${row.totalQuantity}</td>
          <td><strong>${money(row.totalAmount)}</strong></td>
          <td>${money(row.avgOrderValue)}</td>
        </tr>`;
    }
    const statusClass = {
      COMPLETED: "status-completed",
      PACKING: "status-packing",
      CANCELLED: "status-cancelled",
    }[row.status] || "";
    return `
      <tr>
        <td><strong>#${row.orderId}</strong></td>
        <td>${dateText(row.orderDatetime)}</td>
        <td>${escapeHtml(row.customerName)}</td>
        <td>${row.gender === "M" ? "Male" : row.gender === "F" ? "Female" : "–"}</td>
        <td>${escapeHtml(row.productName)}</td>
        <td><span class="status-badge" style="background:#e8f4fd;color:#1b6ca8;">${escapeHtml(row.productType)}</span></td>
        <td>${row.quantity}</td>
        <td>${money(row.unitPrice)}</td>
        <td><strong>${money(row.totalAmount)}</strong></td>
        <td><span class="status-badge ${statusClass}">${escapeHtml(row.status)}</span></td>
      </tr>`;
  }).join("");
}

// `rows` is the single grand-total row returned by groupBy=all
function updateStatCards(rows) {
  const t = rows[0];
  document.getElementById("statTotalOrders").textContent = t ? t.orderCount : 0;
  document.getElementById("statTotalRevenue").textContent = t ? money(t.totalAmount) : "S$0.00";
  document.getElementById("statTotalCustomers").textContent = t ? t.customerCount : 0;
  document.getElementById("statAvgOrder").textContent = t ? money(t.avgOrderValue) : "S$0.00";
}

function showLoadingRows() {
  const tbody = document.getElementById("summaryTableBody");
  document.getElementById("resultCount").textContent = "Loading...";
  tbody.innerHTML = Array(6).fill(0).map(() => `
    <tr class="loading-row">
      ${Array(10).fill(0).map(() => `<td><div class="loading-cell" style="width:${60 + Math.random() * 40}%"></div></td>`).join("")}
    </tr>`).join("");
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML;
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  // Reset stat cards
  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
    .forEach((id) => {
      document.getElementById(id).textContent = "–";
    });
}

function resetFilters() {
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";
  document.getElementById("ageGroupFilter").value = "";
  document.getElementById("groupBy").value = "none";

  clearTable();
  document.getElementById("message").className = "message hidden";
}

// Exports exactly what the table is currently showing.
function exportCSV() {
  const rows = document.querySelectorAll("#summaryTable tr");
  const hasData = document.querySelector("#summaryTableBody td.table-placeholder") === null &&
    document.querySelector("#summaryTableBody .loading-row") === null &&
    document.querySelectorAll("#summaryTableBody tr").length > 0;
  if (!hasData) {
    alert("No data to export. Please search first.");
    return;
  }
  const csv = Array.from(rows)
    .map((row) =>
      Array.from(row.querySelectorAll("th, td"))
        .map((cell) => `"${cell.textContent.trim().replace(/\s+/g, " ").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "sales_order_summary.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}