--
-- User-defined functions and stored procedures of the ecommerce database
-- (exported from the live database with pg_get_functiondef; schema public)
--

--
-- Name: create_comment(p_member_id integer, p_review_id integer, p_parent_comment_id integer, p_comment_text text); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.create_comment(p_member_id integer, p_review_id integer, p_parent_comment_id integer, p_comment_text text)
 RETURNS TABLE(id integer, review_id integer, parent_comment_id integer, member_id integer, comment_text text, created_at timestamp without time zone)
 LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_text          text := btrim(p_comment_text);
    v_review_author integer;
    v_parent_review integer;
    v_parent_author integer;
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.member m WHERE m.id = p_member_id) THEN
        RAISE EXCEPTION 'Member not found.' USING ERRCODE = 'RV404';
    END IF;
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.' USING ERRCODE = 'RV400';
    END IF;
    SELECT r.member_id INTO v_review_author FROM public.review r WHERE r.id = p_review_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found.' USING ERRCODE = 'RV404';
    END IF;
    IF v_text IS NULL OR v_text = '' THEN
        RAISE EXCEPTION 'Comment text cannot be empty.' USING ERRCODE = 'RV400';
    END IF;
    IF length(v_text) > 500 THEN
        RAISE EXCEPTION 'Comment cannot be longer than 500 characters.' USING ERRCODE = 'RV400';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF v_review_author = p_member_id THEN
            RAISE EXCEPTION 'You cannot comment on your own review. You may reply to other members'' comments instead.'
                USING ERRCODE = 'RV403';
        END IF;
    ELSE
        SELECT c.review_id, c.member_id INTO v_parent_review, v_parent_author
        FROM public.comment c WHERE c.id = p_parent_comment_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'The comment you are replying to was not found.' USING ERRCODE = 'RV404';
        END IF;
        IF v_parent_review <> p_review_id THEN
            RAISE EXCEPTION 'The comment you are replying to belongs to a different review.' USING ERRCODE = 'RV400';
        END IF;
        IF v_review_author = p_member_id AND v_parent_author = p_member_id THEN
            RAISE EXCEPTION 'As the review author you can only reply to comments made by other members.'
                USING ERRCODE = 'RV403';
        END IF;
    END IF;

    RETURN QUERY
    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, v_text)
    RETURNING comment.id, comment.review_id, comment.parent_comment_id,
              comment.member_id, comment.comment_text, comment.created_at;
END;
$function$;

--
-- Name: create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text)
 RETURNS TABLE(id integer, member_id integer, product_id integer, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
 LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_text text := NULLIF(btrim(p_review_text), '');
BEGIN
    IF p_member_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.member m WHERE m.id = p_member_id) THEN
        RAISE EXCEPTION 'Member not found.' USING ERRCODE = 'RV404';
    END IF;
    IF p_product_id IS NULL THEN
        RAISE EXCEPTION 'Please select a product to review.' USING ERRCODE = 'RV400';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.product p WHERE p.id = p_product_id) THEN
        RAISE EXCEPTION 'Product not found.' USING ERRCODE = 'RV404';
    END IF;
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be a whole number between 1 and 5.' USING ERRCODE = 'RV400';
    END IF;
    IF length(coalesce(v_text, '')) > 1000 THEN
        RAISE EXCEPTION 'Review text cannot be longer than 1000 characters.' USING ERRCODE = 'RV400';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION 'You can only review products from your completed orders.' USING ERRCODE = 'RV403';
    END IF;

    IF EXISTS (SELECT 1 FROM public.review r WHERE r.member_id = p_member_id AND r.product_id = p_product_id) THEN
        RAISE EXCEPTION 'You have already reviewed this product. Please update your existing review instead.'
            USING ERRCODE = 'RV409';
    END IF;

    RETURN QUERY
    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, v_text)
    RETURNING review.id, review.member_id, review.product_id, review.rating,
              review.review_text, review.created_at, review.updated_at;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION 'You have already reviewed this product. Please update your existing review instead.'
            USING ERRCODE = 'RV409';
END;
$function$;

--
-- Name: delete_comment(p_member_id integer, p_comment_id integer); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.delete_comment(p_member_id integer, p_comment_id integer)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_owner   integer;
    v_removed integer;
BEGIN
    IF p_comment_id IS NULL THEN
        RAISE EXCEPTION 'Comment ID is required.' USING ERRCODE = 'RV400';
    END IF;
    SELECT c.member_id INTO v_owner FROM public.comment c WHERE c.id = p_comment_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment not found.' USING ERRCODE = 'RV404';
    END IF;
    IF v_owner IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own comments.' USING ERRCODE = 'RV403';
    END IF;

    WITH RECURSIVE tree AS (
        SELECT c.id FROM public.comment c WHERE c.id = p_comment_id
        UNION ALL
        SELECT c.id FROM public.comment c JOIN tree t ON c.parent_comment_id = t.id
    )
    SELECT count(*) INTO v_removed FROM tree;

    DELETE FROM public.comment WHERE id = p_comment_id;
    RETURN v_removed;
END;
$function$;

--
-- Name: delete_review(p_member_id integer, p_review_id integer); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.delete_review(p_member_id integer, p_review_id integer)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_owner    integer;
    v_comments integer;
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.' USING ERRCODE = 'RV400';
    END IF;
    SELECT r.member_id INTO v_owner FROM public.review r WHERE r.id = p_review_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found.' USING ERRCODE = 'RV404';
    END IF;
    IF v_owner IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own reviews.' USING ERRCODE = 'RV403';
    END IF;

    SELECT count(*) INTO v_comments FROM public.comment c WHERE c.review_id = p_review_id;
    DELETE FROM public.comment WHERE review_id = p_review_id;
    DELETE FROM public.review WHERE id = p_review_id;
    RETURN v_comments;
END;
$function$;

--
-- Name: get_comments(p_review_id integer, p_product_id integer); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.get_comments(p_review_id integer DEFAULT NULL::integer, p_product_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, review_id integer, parent_comment_id integer, member_id integer, member_username text, comment_text text, created_at timestamp without time zone, depth integer)
 LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
BEGIN
    IF p_review_id IS NULL AND p_product_id IS NULL THEN
        RAISE EXCEPTION 'Specify a review or a product to retrieve comments for.' USING ERRCODE = 'RV400';
    END IF;

    RETURN QUERY
    WITH RECURSIVE thread AS (
        SELECT c.id, c.review_id, c.parent_comment_id, c.member_id, c.comment_text, c.created_at,
               0 AS depth, ARRAY[c.id] AS path
        FROM public.comment c
        JOIN public.review r ON r.id = c.review_id
        WHERE c.parent_comment_id IS NULL
          AND (p_review_id  IS NULL OR c.review_id = p_review_id)
          AND (p_product_id IS NULL OR r.product_id = p_product_id)
        UNION ALL
        SELECT c.id, c.review_id, c.parent_comment_id, c.member_id, c.comment_text, c.created_at,
               t.depth + 1, t.path || c.id
        FROM public.comment c
        JOIN thread t ON c.parent_comment_id = t.id
    )
    SELECT t.id, t.review_id, t.parent_comment_id, t.member_id, m.username::text,
           t.comment_text, t.created_at, t.depth
    FROM thread t
    JOIN public.member m ON m.id = t.member_id
    ORDER BY t.review_id, t.path;
END;
$function$;

--
-- Name: get_reviews(p_member_id integer, p_product_id integer); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.get_reviews(p_member_id integer DEFAULT NULL::integer, p_product_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, member_id integer, member_username text, product_id integer, product_name text, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone, comment_count bigint)
 LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
BEGIN
    IF p_member_id IS NULL AND p_product_id IS NULL THEN
        RAISE EXCEPTION 'Specify a member or a product to retrieve reviews for.' USING ERRCODE = 'RV400';
    END IF;

    RETURN QUERY
    SELECT r.id, r.member_id, m.username::text, r.product_id, p.name::text,
           r.rating, r.review_text, r.created_at, r.updated_at,
           (SELECT count(*) FROM public.comment c WHERE c.review_id = r.id)
    FROM public.review r
    JOIN public.member  m ON m.id = r.member_id
    JOIN public.product p ON p.id = r.product_id
    WHERE (p_member_id  IS NULL OR r.member_id  = p_member_id)
      AND (p_product_id IS NULL OR r.product_id = p_product_id)
    ORDER BY r.updated_at DESC, r.id DESC;
END;
$function$;

--
-- Name: get_sale_order_summary(p_start_date date, p_end_date date, p_product_type text, p_gender text, p_status text, p_age_group text, p_sort_by text, p_group_by text); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.get_sale_order_summary(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_product_type text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_age_group text DEFAULT NULL::text, p_sort_by text DEFAULT 'order_date'::text, p_group_by text DEFAULT 'none'::text)
 RETURNS TABLE(order_id integer, order_datetime timestamp without time zone, customer_name text, gender text, age_group text, product_name text, product_type text, quantity numeric, unit_price numeric, total_amount numeric, status text, group_label text, order_count bigint, customer_count bigint, total_quantity numeric, avg_order_value numeric)
 LANGUAGE plpgsql
 STABLE
AS $function$
#variable_conflict use_column
BEGIN
    p_product_type := NULLIF(btrim(p_product_type), '');
    p_gender       := NULLIF(btrim(p_gender), '');
    p_status       := NULLIF(btrim(p_status), '');
    p_age_group    := NULLIF(btrim(p_age_group), '');
    p_sort_by      := coalesce(NULLIF(btrim(p_sort_by), ''), 'order_date');
    p_group_by     := coalesce(NULLIF(btrim(p_group_by), ''), 'none');

    IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Start date cannot be after end date.' USING ERRCODE = 'RV400';
    END IF;
    IF p_gender IS NOT NULL AND p_gender NOT IN ('M', 'F') THEN
        RAISE EXCEPTION 'Gender must be M or F.' USING ERRCODE = 'RV400';
    END IF;
    IF p_status IS NOT NULL AND p_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Status must be COMPLETED, PACKING or CANCELLED.' USING ERRCODE = 'RV400';
    END IF;
    IF p_age_group IS NOT NULL AND p_age_group NOT IN ('<20', '20-29', '30-39', '40-49', '50+') THEN
        RAISE EXCEPTION 'Age group must be one of <20, 20-29, 30-39, 40-49, 50+.' USING ERRCODE = 'RV400';
    END IF;
    IF p_sort_by NOT IN ('order_date', 'total_amount', 'customer_name', 'status', 'order_count', 'total_quantity') THEN
        RAISE EXCEPTION 'Invalid sort option: %.', p_sort_by USING ERRCODE = 'RV400';
    END IF;
    IF p_group_by NOT IN ('none', 'all', 'product', 'product_type', 'gender', 'age_group', 'member', 'month', 'status') THEN
        RAISE EXCEPTION 'Invalid group-by option: %.', p_group_by USING ERRCODE = 'RV400';
    END IF;

    IF p_group_by = 'none' THEN
        RETURN QUERY
        SELECT d.order_id, d.order_datetime, d.customer_name, d.gender, d.age_group,
               d.product_name, d.product_type, d.quantity, d.unit_price, d.total_amount, d.status,
               NULL::text, NULL::bigint, NULL::bigint, NULL::numeric, NULL::numeric
        FROM public.sale_order_detail(p_start_date, p_end_date, p_product_type,
                                      p_gender, p_status, p_age_group) d
        ORDER BY
            CASE WHEN p_sort_by = 'order_date'    THEN d.order_datetime END DESC NULLS LAST,
            CASE WHEN p_sort_by = 'total_amount'  THEN d.total_amount   END DESC NULLS LAST,
            CASE WHEN p_sort_by = 'customer_name' THEN d.customer_name  END ASC,
            CASE WHEN p_sort_by = 'status'        THEN d.status         END ASC,
            CASE WHEN p_sort_by = 'total_quantity' THEN d.quantity      END DESC NULLS LAST,
            d.order_id DESC, d.product_name;
    ELSE
        RETURN QUERY
        WITH lab AS (
            SELECT d.*,
                   CASE p_group_by
                       WHEN 'product'      THEN d.product_name
                       WHEN 'product_type' THEN d.product_type
                       WHEN 'gender'       THEN CASE d.gender WHEN 'M' THEN 'Male' WHEN 'F' THEN 'Female' ELSE d.gender END
                       WHEN 'age_group'    THEN d.age_group
                       WHEN 'member'       THEN d.customer_name
                       WHEN 'month'        THEN to_char(d.order_datetime, 'YYYY-MM')
                       WHEN 'status'       THEN d.status
                       ELSE 'All'
                   END AS lbl
            FROM public.sale_order_detail(p_start_date, p_end_date, p_product_type,
                                          p_gender, p_status, p_age_group) d
        )
        SELECT NULL::integer, max(l.order_datetime), NULL::text, NULL::text, NULL::text,
               NULL::text, NULL::text, NULL::numeric, NULL::numeric,
               sum(l.total_amount), NULL::text,
               l.lbl,
               count(DISTINCT l.order_id),
               count(DISTINCT l.member_id),
               sum(l.quantity),
               round(sum(l.total_amount) / NULLIF(count(DISTINCT l.order_id), 0), 2)
        FROM lab l
        GROUP BY l.lbl
        ORDER BY
            CASE WHEN p_sort_by = 'order_date'     THEN max(l.order_datetime)        END DESC NULLS LAST,
            CASE WHEN p_sort_by = 'total_amount'   THEN sum(l.total_amount)          END DESC NULLS LAST,
            CASE WHEN p_sort_by = 'order_count'    THEN count(DISTINCT l.order_id)   END DESC,
            CASE WHEN p_sort_by = 'total_quantity' THEN sum(l.quantity)              END DESC NULLS LAST,
            l.lbl ASC;
    END IF;
END;
$function$;

--
-- Name: sale_order_detail(p_start_date date, p_end_date date, p_product_type text, p_gender text, p_status text, p_age_group text); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.sale_order_detail(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_product_type text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_age_group text DEFAULT NULL::text)
 RETURNS TABLE(order_id integer, order_datetime timestamp without time zone, member_id integer, customer_name text, gender text, age_group text, product_id integer, product_name text, product_type text, quantity numeric, unit_price numeric, total_amount numeric, status text)
 LANGUAGE sql
 STABLE
AS $function$
    SELECT d.*
    FROM (
        SELECT so.id AS order_id,
               so.order_datetime,
               m.id AS member_id,
               m.username::text AS customer_name,
               m.gender::text AS gender,
               CASE
                   WHEN date_part('year', age(so.order_datetime, m.dob)) < 20 THEN '<20'
                   WHEN date_part('year', age(so.order_datetime, m.dob)) < 30 THEN '20-29'
                   WHEN date_part('year', age(so.order_datetime, m.dob)) < 40 THEN '30-39'
                   WHEN date_part('year', age(so.order_datetime, m.dob)) < 50 THEN '40-49'
                   ELSE '50+'
               END AS age_group,
               p.id AS product_id,
               p.name::text AS product_name,
               p.product_type::text AS product_type,
               soi.quantity,
               p.unit_price,
               soi.quantity * p.unit_price AS total_amount,
               so.status::text AS status
        FROM public.sale_order so
        JOIN public.member m ON m.id = so.member_id
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p ON p.id = soi.product_id
    ) d
    WHERE (p_start_date   IS NULL OR d.order_datetime >= p_start_date)
      AND (p_end_date     IS NULL OR d.order_datetime <  p_end_date + 1)
      AND (p_product_type IS NULL OR d.product_type = p_product_type)
      AND (p_gender       IS NULL OR d.gender = p_gender)
      AND (p_status       IS NULL OR d.status = p_status)
      AND (p_age_group    IS NULL OR d.age_group = p_age_group);
$function$;

--
-- Name: update_review(p_member_id integer, p_review_id integer, p_rating integer, p_review_text text); Type: FUNCTION; Schema: public
--

CREATE OR REPLACE FUNCTION public.update_review(p_member_id integer, p_review_id integer, p_rating integer, p_review_text text)
 RETURNS TABLE(id integer, member_id integer, product_id integer, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
 LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_owner integer;
    v_text  text := NULLIF(btrim(p_review_text), '');
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.' USING ERRCODE = 'RV400';
    END IF;
    SELECT r.member_id INTO v_owner FROM public.review r WHERE r.id = p_review_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found.' USING ERRCODE = 'RV404';
    END IF;
    IF v_owner IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only update your own reviews.' USING ERRCODE = 'RV403';
    END IF;
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be a whole number between 1 and 5.' USING ERRCODE = 'RV400';
    END IF;
    IF length(coalesce(v_text, '')) > 1000 THEN
        RAISE EXCEPTION 'Review text cannot be longer than 1000 characters.' USING ERRCODE = 'RV400';
    END IF;

    RETURN QUERY
    UPDATE public.review
    SET rating = p_rating, review_text = v_text, updated_at = NOW()
    WHERE review.id = p_review_id
    RETURNING review.id, review.member_id, review.product_id, review.rating,
              review.review_text, review.created_at, review.updated_at;
END;
$function$;

