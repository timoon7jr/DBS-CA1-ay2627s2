# HydroMax Shop – ST0525 DBS CA1

Node.js / Express / PostgreSQL online shop with **review management**, **threaded comments** and an
**admin sales dashboard**. All business rules, validation and aggregation live in PostgreSQL functions;
the Node code only calls them and shows the messages they return.

## Prerequisites
- Node.js 18+ and npm
- PostgreSQL (tested with 18) and pgAdmin

## Setup
1. Create a database named `ecommerce` and restore `ecommerce_db_restore.sql` (the file from BrightSpace).
2. In the `ecommerce` database run, in this order:
   1. `ecommerce/ReviewCommentTables.sql` – adds the `review` and `comment` tables (the 5 original tables are untouched)
   2. `ecommerce/FunctionsAndProcedures.sql` – creates all functions (safe to re-run)
   
   (`functions_&_stored_procedures.sql` in the repo root is the exported copy of the same functions.)
3. `cd ecommerce`, copy `.env.example` to `.env` and fill in your DB user/password and a `JWT_SECRET`.
4. `npm install`
5. `npm run dev` → open http://localhost:3000

Demo logins (password `Password1!`): `admin` (administrator), `johnsmith`, `janetaylor` (users).

## Database design (new tables)
| Table | Purpose |
|---|---|
| `review` | `member_id`, `product_id`, `rating` (1–5), `review_text`, `created_at`, `updated_at` ("Last Updated"). `UNIQUE (member_id, product_id)`: one review per member per product. |
| `comment` | `review_id` (cascade), `member_id`, `parent_comment_id` (self-reference, NULL = top-level, otherwise a reply, any depth), `comment_text`, `created_at`. |

Assumptions: a member reviews a product once (even if ordered many times) and can edit it later;
deleting a review deletes its comments; deleting a comment deletes its replies.

## Database functions
| Function | Rules enforced in the database |
|---|---|
| `create_review(member, product, rating, text)` | member/product exist; rating 1–5; text ≤ 1000; member has a **COMPLETED** order containing the product; no duplicate review |
| `update_review(member, review, rating, text)` | only the review's author |
| `delete_review(member, review)` | only the author; deletes the review's comments first, returns how many |
| `get_reviews(member, product)` | member's own reviews, or all reviews of a product (either filter may be NULL, not both) |
| `create_comment(member, review, parent, text)` | text 1–500 chars; the review author **cannot** make a top-level comment on their own review but may reply to other members' comments; a reply must belong to the same review |
| `get_comments(review, product)` | threaded comments in display order with `depth` (recursive query) |
| `delete_comment(member, comment)` | only the comment's author; replies are removed with it |
| `get_sale_order_summary(...)` | filters: date range, category, gender, status, age group (at order date); sort; group by product / category / gender / age group / member / month / status, or none; `all` gives grand totals for the stat cards |
| `sale_order_detail(...)` | helper used by `get_sale_order_summary` |

Errors are raised with custom SQLSTATEs (`RV400` invalid, `RV403` not allowed, `RV404` not found,
`RV409` duplicate); `utils/dbErrors.js` maps them to HTTP 400/403/404/409 and passes the message through.

## API
| Method & path | Who |
|---|---|
| `POST /api/review/create`, `PUT /api/review/update`, `DELETE /api/review/delete`, `GET /api/review/retrieve/all` (my reviews) | logged-in member |
| `POST /api/comment/create` (`review_id`, optional `parent_comment_id`, `comment_text`), `DELETE /api/comment/delete`, `GET /api/comment/retrieve/:reviewId` | logged-in member |
| `GET /api/product/retrieve/:id` (product + reviews + threaded comments) | logged-in member |
| `GET /api/admin/dashboard/salesOrderSummary?startDate&endDate&productType&gender&status&ageGroup&sortBy&groupBy` | admin only |

## Pages
`/review/create`, `/review/retrieve/all` (my reviews), `/review/update`, `/review/delete`,
`/product/retrieve` (and `?id=` for the single-product view with comments),
`/admin/dashboard/salesOrderSummary`.
