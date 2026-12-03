-- ============================================
-- REVIEW & COMMENT TABLES
-- Run after the restored ecommerce database / CreateDbTable.sql.
-- The 5 pre-existing tables are NOT modified.
-- ============================================
--
-- Design notes / assumptions
--  * A member may review a product only once (UNIQUE member_id + product_id), even if
--    they ordered it several times. The review can be edited instead.
--  * The "must have a COMPLETED order for the product" rule is enforced inside
--    create_review() because it spans sale_order + sale_order_item.
--  * review.updated_at is the "Last Updated" shown next to a review.
--  * comment.parent_comment_id is a self-reference: NULL = top-level comment,
--    otherwise the comment is a reply. Replies can nest to any depth.
--  * Deleting a review deletes its comments (ON DELETE CASCADE) and deleting a
--    comment deletes its replies (ON DELETE CASCADE on the self-reference).

DROP TABLE IF EXISTS public.comment CASCADE;
DROP TABLE IF EXISTS public.review CASCADE;

CREATE TABLE public.review (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    review_text TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT fk_review_member  FOREIGN KEY (member_id)  REFERENCES public.member(id),
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES public.product(id),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT uq_review_member_product UNIQUE (member_id, product_id)
);

CREATE TABLE public.comment (
    id SERIAL PRIMARY KEY,
    review_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    parent_comment_id INTEGER,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT fk_comment_review  FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_member  FOREIGN KEY (member_id) REFERENCES public.member(id),
    CONSTRAINT fk_comment_parent  FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE CASCADE,
    CONSTRAINT chk_comment_text   CHECK (length(btrim(comment_text)) > 0),
    CONSTRAINT chk_comment_not_self_parent CHECK (parent_comment_id IS NULL OR parent_comment_id <> id)
);

CREATE INDEX idx_review_product ON public.review(product_id);
CREATE INDEX idx_comment_review ON public.comment(review_id);
CREATE INDEX idx_comment_parent ON public.comment(parent_comment_id);
