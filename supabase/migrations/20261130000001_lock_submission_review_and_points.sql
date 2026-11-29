-- Stop leaderboard point farming without touching existing points.
--
-- Before this migration a student could:
--   * flip their own submission's status between 'submitted' and 'reviewed'
--     (each flip to 'reviewed' added +25 points), and write ai_feedback;
--   * insert a submission (+100 / +50) and delete it again (no deduction),
--     repeating indefinitely.
--
-- This migration:
--   1. Lets only admins (or service-role / SQL) set review fields on submissions.
--   2. Awards the +25 review bonus at most once per submission.
--   3. Deducts a submission's points when it is deleted.
-- Existing profile points are NOT recomputed or reset.

-- 1. Track whether a submission already earned its review bonus.
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS review_points_awarded boolean NOT NULL DEFAULT false;

-- Rows already marked reviewed have (almost always) received +25 already.
UPDATE public.submissions
   SET review_points_awarded = true
 WHERE status = 'reviewed' AND review_points_awarded = false;

-- 2. Guard: non-admin clients cannot set review fields or move rows between users.
CREATE OR REPLACE FUNCTION public.guard_submission_review_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- auth.uid() is NULL for service-role and SQL-editor calls; leave those alone.
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'submitted';
    NEW.ai_feedback := NULL;
    NEW.ai_next_steps := NULL;
    NEW.review_points_awarded := false;
  ELSE
    NEW.user_id := OLD.user_id;
    NEW.phase := OLD.phase;
    NEW.status := OLD.status;
    NEW.ai_feedback := OLD.ai_feedback;
    NEW.ai_next_steps := OLD.ai_next_steps;
    NEW.review_points_awarded := OLD.review_points_awarded;
  END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.guard_submission_review_fields() FROM PUBLIC, anon, authenticated;

-- BEFORE triggers fire in name order; "a_" makes the guard run first.
DROP TRIGGER IF EXISTS submissions_a_guard_review_fields ON public.submissions;
CREATE TRIGGER submissions_a_guard_review_fields
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_submission_review_fields();

-- 3. Points: same values as before (+100 October, +50 November, +25 once on review),
--    plus deduction on delete.
CREATE OR REPLACE FUNCTION public.apply_submission_points()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE delta integer := 0;
BEGIN
  IF TG_OP = 'INSERT' THEN
    delta := CASE NEW.phase WHEN 'october_research' THEN 100 WHEN 'november_action' THEN 50 ELSE 0 END;
    UPDATE public.profiles
       SET points = points + delta,
           first_submission_at = COALESCE(first_submission_at, NEW.submitted_at)
     WHERE id = NEW.user_id;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;

-- Review bonus is handled in a BEFORE UPDATE trigger so the flag can be set atomically.
CREATE OR REPLACE FUNCTION public.apply_submission_review_points()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'reviewed'
     AND COALESCE(OLD.status, '') <> 'reviewed'
     AND NOT OLD.review_points_awarded THEN
    UPDATE public.profiles SET points = points + 25 WHERE id = NEW.user_id;
    NEW.review_points_awarded := true;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.revert_submission_points()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE delta integer := 0;
BEGIN
  delta := CASE OLD.phase WHEN 'october_research' THEN 100 WHEN 'november_action' THEN 50 ELSE 0 END
         + CASE WHEN OLD.review_points_awarded THEN 25 ELSE 0 END;
  UPDATE public.profiles SET points = GREATEST(points - delta, 0) WHERE id = OLD.user_id;
  RETURN OLD;
END $$;

REVOKE EXECUTE ON FUNCTION public.apply_submission_points() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_submission_review_points() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.revert_submission_points() FROM PUBLIC, anon, authenticated;

-- The old AFTER UPDATE trigger awarded +25 on every submitted->reviewed flip.
DROP TRIGGER IF EXISTS submissions_points_upd ON public.submissions;
DROP TRIGGER IF EXISTS submissions_b_review_points ON public.submissions;
CREATE TRIGGER submissions_b_review_points
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.apply_submission_review_points();

DROP TRIGGER IF EXISTS submissions_points_del ON public.submissions;
CREATE TRIGGER submissions_points_del
  AFTER DELETE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.revert_submission_points();

-- 4. participant_number is generated server-side; clients never edit it.
REVOKE UPDATE (participant_number) ON public.profiles FROM authenticated;
