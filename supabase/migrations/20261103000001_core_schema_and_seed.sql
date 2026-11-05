
-- ===================== ENUMS =====================
CREATE TYPE public.app_role AS ENUM ('student','librarian','admin');
CREATE TYPE public.copy_status AS ENUM ('available','borrowed','reserved','lost','damaged');
CREATE TYPE public.txn_status AS ENUM ('requested','issued','returned','overdue','rejected');
CREATE TYPE public.reservation_status AS ENUM ('active','ready','fulfilled','cancelled','expired');
CREATE TYPE public.fine_status AS ENUM ('unpaid','paid','waived');
CREATE TYPE public.story_status AS ENUM ('todo','in_progress','done');
CREATE TYPE public.test_status AS ENUM ('not_run','pass','fail');

-- ===================== HELPERS =====================
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ===================== PROFILES & ROLES =====================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text,
  member_code text UNIQUE NOT NULL DEFAULT ('LBX-' || upper(substr(md5(random()::text),1,8))),
  department text,
  phone text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX idx_user_roles_user ON public.user_roles(user_id);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('librarian','admin'))
$$;

CREATE POLICY "profiles: read own or staff" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "profiles: update own" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles: admin update" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "roles: read own or admin" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

-- ===================== CATALOGUE =====================
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "categories: public read" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "categories: staff insert" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "categories: staff update" ON public.categories FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "categories: admin delete" ON public.categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  author text NOT NULL,
  isbn text NOT NULL UNIQUE,
  publisher text,
  publication_year int,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  description text,
  cover_url text,
  shelf_location text,
  total_copies int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_books_category ON public.books(category_id);
CREATE INDEX idx_books_title ON public.books(lower(title));
CREATE INDEX idx_books_author ON public.books(lower(author));
CREATE INDEX idx_books_created ON public.books(created_at DESC);
GRANT SELECT ON public.books TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.books TO authenticated;
GRANT ALL ON public.books TO service_role;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_books_updated BEFORE UPDATE ON public.books FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "books: public read" ON public.books FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "books: staff insert" ON public.books FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "books: staff update" ON public.books FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "books: staff delete" ON public.books FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.book_copies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  accession_number text NOT NULL UNIQUE,
  shelf_location text,
  status public.copy_status NOT NULL DEFAULT 'available',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_copies_book_status ON public.book_copies(book_id, status);
GRANT SELECT ON public.book_copies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.book_copies TO authenticated;
GRANT ALL ON public.book_copies TO service_role;
ALTER TABLE public.book_copies ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_copies_updated BEFORE UPDATE ON public.book_copies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "copies: public read" ON public.book_copies FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "copies: staff insert" ON public.book_copies FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "copies: staff update" ON public.book_copies FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "copies: staff delete" ON public.book_copies FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.sync_total_copies() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b uuid;
BEGIN
  b := COALESCE(NEW.book_id, OLD.book_id);
  UPDATE public.books SET total_copies = (SELECT count(*) FROM public.book_copies WHERE book_id = b) WHERE id = b;
  IF TG_OP = 'UPDATE' AND OLD.book_id <> NEW.book_id THEN
    UPDATE public.books SET total_copies = (SELECT count(*) FROM public.book_copies WHERE book_id = OLD.book_id) WHERE id = OLD.book_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER trg_copies_sync AFTER INSERT OR DELETE OR UPDATE OF book_id ON public.book_copies FOR EACH ROW EXECUTE FUNCTION public.sync_total_copies();

CREATE VIEW public.books_catalogue WITH (security_invoker = true) AS
SELECT b.*, c.name AS category_name, c.slug AS category_slug,
  (SELECT count(*) FROM public.book_copies bc WHERE bc.book_id = b.id AND bc.status = 'available')::int AS available_copies
FROM public.books b LEFT JOIN public.categories c ON c.id = b.category_id;
GRANT SELECT ON public.books_catalogue TO anon, authenticated, service_role;

-- ===================== SETTINGS =====================
CREATE TABLE public.library_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  fine_per_day numeric(10,2) NOT NULL DEFAULT 0.50 CHECK (fine_per_day >= 0),
  loan_days int NOT NULL DEFAULT 14 CHECK (loan_days > 0),
  max_loans int NOT NULL DEFAULT 5 CHECK (max_loans > 0),
  max_renewals int NOT NULL DEFAULT 2 CHECK (max_renewals >= 0),
  reservation_hold_days int NOT NULL DEFAULT 3 CHECK (reservation_hold_days > 0),
  currency text NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.library_settings TO anon;
GRANT SELECT, UPDATE ON public.library_settings TO authenticated;
GRANT ALL ON public.library_settings TO service_role;
ALTER TABLE public.library_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.library_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "settings: public read" ON public.library_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "settings: admin update" ON public.library_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ===================== CIRCULATION =====================
CREATE TABLE public.borrow_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copy_id uuid NOT NULL REFERENCES public.book_copies(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.txn_status NOT NULL DEFAULT 'requested',
  requested_at timestamptz NOT NULL DEFAULT now(),
  issued_at timestamptz,
  due_date timestamptz,
  returned_at timestamptz,
  renewal_count int NOT NULL DEFAULT 0,
  issued_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  returned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_txn_user_status ON public.borrow_transactions(user_id, status);
CREATE INDEX idx_txn_copy_status ON public.borrow_transactions(copy_id, status);
CREATE INDEX idx_txn_status_due ON public.borrow_transactions(status, due_date);
CREATE UNIQUE INDEX uq_txn_open_copy ON public.borrow_transactions(copy_id) WHERE status IN ('requested','issued','overdue');
GRANT SELECT ON public.borrow_transactions TO authenticated;
GRANT ALL ON public.borrow_transactions TO service_role;
ALTER TABLE public.borrow_transactions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_txn_updated BEFORE UPDATE ON public.borrow_transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "txn: read own or staff" ON public.borrow_transactions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.reservation_status NOT NULL DEFAULT 'active',
  queue_position int NOT NULL DEFAULT 1,
  copy_id uuid REFERENCES public.book_copies(id) ON DELETE SET NULL,
  ready_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_reservation_active ON public.reservations(user_id, book_id) WHERE status IN ('active','ready');
CREATE INDEX idx_res_book_queue ON public.reservations(book_id, status, queue_position);
CREATE INDEX idx_res_user ON public.reservations(user_id, status);
GRANT SELECT ON public.reservations TO authenticated;
GRANT ALL ON public.reservations TO service_role;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_res_updated BEFORE UPDATE ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "res: read own or staff" ON public.reservations FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE public.fines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL UNIQUE REFERENCES public.borrow_transactions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  days_overdue int NOT NULL DEFAULT 0,
  status public.fine_status NOT NULL DEFAULT 'unpaid',
  paid_at timestamptz,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_fines_user_status ON public.fines(user_id, status);
GRANT SELECT ON public.fines TO authenticated;
GRANT ALL ON public.fines TO service_role;
ALTER TABLE public.fines ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_fines_updated BEFORE UPDATE ON public.fines FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "fines: read own or staff" ON public.fines FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

-- ===================== NOTIFICATIONS / PREFS / AUDIT =====================
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'info',
  title text NOT NULL,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notif_user ON public.notifications(user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_notif_updated BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "notif: read own" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notif: update own" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notif: delete own" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_preferences TO authenticated;
GRANT ALL ON public.user_preferences TO service_role;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_prefs_updated BEFORE UPDATE ON public.user_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "prefs: read own" ON public.user_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "prefs: insert own" ON public.user_preferences FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "prefs: delete own" ON public.user_preferences FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_created ON public.audit_logs(created_at DESC);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit: admin read" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- ===================== AGILE / TESTING =====================
CREATE TABLE public.agile_sprints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number int NOT NULL UNIQUE,
  name text NOT NULL,
  goal text NOT NULL,
  tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  acceptance_criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  definition_of_done jsonb NOT NULL DEFAULT '[]'::jsonb,
  planned_points int NOT NULL DEFAULT 0,
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.agile_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  role text NOT NULL,
  want text NOT NULL,
  benefit text NOT NULL,
  priority text NOT NULL DEFAULT 'Should',
  story_points int NOT NULL DEFAULT 3,
  acceptance_criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  status public.story_status NOT NULL DEFAULT 'todo',
  sprint_id uuid REFERENCES public.agile_sprints(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stories_sprint ON public.agile_stories(sprint_id);
CREATE TABLE public.test_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  scenario text NOT NULL,
  preconditions text,
  steps text NOT NULL,
  expected text NOT NULL,
  actual text,
  status public.test_status NOT NULL DEFAULT 'not_run',
  tested_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  tested_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agile_sprints, public.agile_stories, public.test_cases TO authenticated;
GRANT ALL ON public.agile_sprints, public.agile_stories, public.test_cases TO service_role;
ALTER TABLE public.agile_sprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agile_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_cases ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_sprints_updated BEFORE UPDATE ON public.agile_sprints FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_stories_updated BEFORE UPDATE ON public.agile_stories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tests_updated BEFORE UPDATE ON public.test_cases FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "sprints: read" ON public.agile_sprints FOR SELECT TO authenticated USING (true);
CREATE POLICY "sprints: staff write" ON public.agile_sprints FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "stories: read" ON public.agile_stories FOR SELECT TO authenticated USING (true);
CREATE POLICY "stories: staff write" ON public.agile_stories FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "tests: read" ON public.test_cases FOR SELECT TO authenticated USING (true);
CREATE POLICY "tests: staff write" ON public.test_cases FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ===================== SIGNUP TRIGGER =====================
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, department)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NEW.email, NEW.raw_user_meta_data->>'department')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student') ON CONFLICT DO NOTHING;
  INSERT INTO public.notifications (user_id, kind, title, body, link)
  VALUES (NEW.id, 'welcome', 'Welcome to LIBRIX', 'Your digital membership is active. Browse the catalogue to borrow your first book.', '/catalogue');
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===================== INTERNAL HELPERS =====================
CREATE OR REPLACE FUNCTION public._audit(_action text, _entity text, _entity_id uuid, _details jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(), _action, _entity, _entity_id, _details);
$$;
CREATE OR REPLACE FUNCTION public._notify(_user uuid, _kind text, _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, kind, title, body, link) VALUES (_user, _kind, _title, _body, _link);
$$;
CREATE OR REPLACE FUNCTION public._settings() RETURNS public.library_settings LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.library_settings WHERE id = 1;
$$;
CREATE OR REPLACE FUNCTION public._renumber_queue(_book uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.reservations r SET queue_position = q.pos
  FROM (SELECT id, row_number() OVER (ORDER BY created_at) AS pos FROM public.reservations WHERE book_id = _book AND status = 'active') q
  WHERE r.id = q.id;
$$;

-- Releases a copy: hand it to the first queued reservation, or mark it available.
CREATE OR REPLACE FUNCTION public._release_copy(_copy uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_book uuid; v_res public.reservations; v_title text; s public.library_settings;
BEGIN
  s := public._settings();
  SELECT book_id INTO v_book FROM public.book_copies WHERE id = _copy FOR UPDATE;
  SELECT * INTO v_res FROM public.reservations WHERE book_id = v_book AND status = 'active'
    ORDER BY queue_position, created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF v_res.id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'ready', copy_id = _copy, ready_at = now(),
      expires_at = now() + make_interval(days => s.reservation_hold_days), queue_position = 0 WHERE id = v_res.id;
    UPDATE public.book_copies SET status = 'reserved' WHERE id = _copy;
    SELECT title INTO v_title FROM public.books WHERE id = v_book;
    PERFORM public._notify(v_res.user_id, 'reservation_ready', 'Your reservation is ready',
      format('"%s" is being held for you for %s days. Request it from the book page to collect it.', v_title, s.reservation_hold_days),
      '/books/' || v_book);
    PERFORM public._renumber_queue(v_book);
    PERFORM public._audit('reservation.promoted', 'reservation', v_res.id, jsonb_build_object('copy_id', _copy));
    RETURN v_res.id;
  END IF;
  UPDATE public.book_copies SET status = 'available' WHERE id = _copy;
  RETURN NULL;
END $$;

-- ===================== PUBLIC RPCs =====================
CREATE OR REPLACE FUNCTION public.request_borrow(p_book_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); s public.library_settings; v_open int; v_unpaid numeric; v_copy uuid; v_res public.reservations; v_txn uuid; v_title text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED: sign in to borrow books'; END IF;
  s := public._settings();
  SELECT count(*) INTO v_open FROM public.borrow_transactions WHERE user_id = uid AND status IN ('requested','issued','overdue');
  IF v_open >= s.max_loans THEN RAISE EXCEPTION 'LOAN_LIMIT: you already have % open loans (limit %)', v_open, s.max_loans; END IF;
  SELECT COALESCE(sum(amount),0) INTO v_unpaid FROM public.fines WHERE user_id = uid AND status = 'unpaid';
  IF v_unpaid > 0 THEN RAISE EXCEPTION 'UNPAID_FINES: settle % in unpaid fines at the desk before borrowing', v_unpaid; END IF;
  IF EXISTS (SELECT 1 FROM public.borrow_transactions t JOIN public.book_copies c ON c.id = t.copy_id
             WHERE t.user_id = uid AND c.book_id = p_book_id AND t.status IN ('requested','issued','overdue')) THEN
    RAISE EXCEPTION 'ALREADY_BORROWING: you already have an open loan or request for this book';
  END IF;

  SELECT * INTO v_res FROM public.reservations WHERE user_id = uid AND book_id = p_book_id AND status = 'ready' FOR UPDATE;
  IF v_res.id IS NOT NULL AND v_res.copy_id IS NOT NULL THEN
    v_copy := v_res.copy_id;
    UPDATE public.reservations SET status = 'fulfilled' WHERE id = v_res.id;
  ELSE
    -- Check Availability (include): lock one available copy, skipping copies another transaction holds.
    SELECT id INTO v_copy FROM public.book_copies WHERE book_id = p_book_id AND status = 'available'
      ORDER BY accession_number LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF v_copy IS NULL THEN RAISE EXCEPTION 'NO_COPY_AVAILABLE: no copy is available right now — you can reserve this book instead'; END IF;
    UPDATE public.book_copies SET status = 'reserved' WHERE id = v_copy;
  END IF;

  INSERT INTO public.borrow_transactions(copy_id, user_id, status) VALUES (v_copy, uid, 'requested') RETURNING id INTO v_txn;
  SELECT title INTO v_title FROM public.books WHERE id = p_book_id;
  PERFORM public._notify(uid, 'borrow_requested', 'Borrow request received', format('Your request for "%s" is waiting for a librarian to issue it.', v_title), '/dashboard');
  PERFORM public._audit('borrow.requested', 'borrow_transaction', v_txn, jsonb_build_object('book_id', p_book_id, 'copy_id', v_copy));
  RETURN v_txn;
END $$;

CREATE OR REPLACE FUNCTION public.issue_book(p_transaction_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.borrow_transactions; s public.library_settings; v_title text;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN: only librarians can issue books'; END IF;
  SELECT * INTO t FROM public.borrow_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF t.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND: transaction not found'; END IF;
  IF t.status <> 'requested' THEN RAISE EXCEPTION 'INVALID_STATE: only requested loans can be issued (current: %)', t.status; END IF;
  s := public._settings();
  PERFORM 1 FROM public.book_copies WHERE id = t.copy_id FOR UPDATE;
  UPDATE public.book_copies SET status = 'borrowed' WHERE id = t.copy_id;
  UPDATE public.borrow_transactions SET status = 'issued', issued_at = now(), due_date = now() + make_interval(days => s.loan_days), issued_by = auth.uid() WHERE id = t.id;
  SELECT b.title INTO v_title FROM public.book_copies c JOIN public.books b ON b.id = c.book_id WHERE c.id = t.copy_id;
  PERFORM public._notify(t.user_id, 'issued', 'Book issued', format('"%s" is issued to you. Due %s.', v_title, to_char(now() + make_interval(days => s.loan_days), 'DD Mon YYYY')), '/dashboard');
  PERFORM public._audit('borrow.issued', 'borrow_transaction', t.id, '{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.reject_borrow(p_transaction_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.borrow_transactions; v_title text;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN: only librarians can reject requests'; END IF;
  SELECT * INTO t FROM public.borrow_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF t.id IS NULL OR t.status <> 'requested' THEN RAISE EXCEPTION 'INVALID_STATE: only requested loans can be rejected'; END IF;
  UPDATE public.borrow_transactions SET status = 'rejected' WHERE id = t.id;
  PERFORM public._release_copy(t.copy_id);
  SELECT b.title INTO v_title FROM public.book_copies c JOIN public.books b ON b.id = c.book_id WHERE c.id = t.copy_id;
  PERFORM public._notify(t.user_id, 'rejected', 'Borrow request declined', format('Your request for "%s" was declined by the library.', v_title), '/dashboard');
  PERFORM public._audit('borrow.rejected', 'borrow_transaction', t.id, '{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.return_book(p_copy_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.borrow_transactions; s public.library_settings; v_days int := 0; v_amount numeric := 0; v_res uuid; v_title text;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN: only librarians can accept returns'; END IF;
  SELECT * INTO t FROM public.borrow_transactions WHERE copy_id = p_copy_id AND status IN ('issued','overdue') FOR UPDATE;
  IF t.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND: this copy has no active loan'; END IF;
  s := public._settings();
  UPDATE public.borrow_transactions SET status = 'returned', returned_at = now(), returned_to = auth.uid() WHERE id = t.id;
  -- Calculate Fine (include)
  IF t.due_date < now() THEN
    v_days := GREATEST(1, ceil(extract(epoch FROM (now() - t.due_date)) / 86400)::int);
    v_amount := round(v_days * s.fine_per_day, 2);
    INSERT INTO public.fines(transaction_id, user_id, amount, days_overdue) VALUES (t.id, t.user_id, v_amount, v_days)
    ON CONFLICT (transaction_id) DO UPDATE SET amount = EXCLUDED.amount, days_overdue = EXCLUDED.days_overdue WHERE public.fines.status = 'unpaid';
  END IF;
  v_res := public._release_copy(p_copy_id);
  SELECT b.title INTO v_title FROM public.book_copies c JOIN public.books b ON b.id = c.book_id WHERE c.id = p_copy_id;
  PERFORM public._notify(t.user_id, 'returned', 'Return recorded',
    CASE WHEN v_amount > 0 THEN format('"%s" was returned %s day(s) late. A fine of %s was recorded.', v_title, v_days, v_amount)
         ELSE format('"%s" was returned on time. Thank you!', v_title) END, '/dashboard');
  PERFORM public._audit('borrow.returned', 'borrow_transaction', t.id, jsonb_build_object('fine', v_amount, 'days_overdue', v_days, 'promoted_reservation', v_res));
  RETURN jsonb_build_object('transaction_id', t.id, 'fine', v_amount, 'days_overdue', v_days, 'promoted_reservation', v_res);
END $$;

CREATE OR REPLACE FUNCTION public.renew_book(p_transaction_id uuid) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.borrow_transactions; s public.library_settings; v_book uuid; v_new timestamptz;
BEGIN
  SELECT * INTO t FROM public.borrow_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF t.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND: transaction not found'; END IF;
  IF t.user_id <> auth.uid() AND NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF t.status <> 'issued' OR t.due_date < now() THEN RAISE EXCEPTION 'INVALID_STATE: only loans that are not overdue can be renewed'; END IF;
  s := public._settings();
  IF t.renewal_count >= s.max_renewals THEN RAISE EXCEPTION 'RENEWAL_LIMIT: maximum of % renewals reached', s.max_renewals; END IF;
  SELECT book_id INTO v_book FROM public.book_copies WHERE id = t.copy_id;
  IF EXISTS (SELECT 1 FROM public.reservations WHERE book_id = v_book AND status = 'active' AND user_id <> t.user_id) THEN
    RAISE EXCEPTION 'RESERVED: another member is waiting for this book, so it cannot be renewed';
  END IF;
  v_new := t.due_date + make_interval(days => s.loan_days);
  UPDATE public.borrow_transactions SET due_date = v_new, renewal_count = renewal_count + 1 WHERE id = t.id;
  PERFORM public._notify(t.user_id, 'renewed', 'Loan renewed', format('New due date: %s.', to_char(v_new, 'DD Mon YYYY')), '/dashboard');
  PERFORM public._audit('borrow.renewed', 'borrow_transaction', t.id, jsonb_build_object('due_date', v_new));
  RETURN v_new;
END $$;

CREATE OR REPLACE FUNCTION public.reserve_book(p_book_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); v_pos int; v_id uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED: sign in to reserve books'; END IF;
  PERFORM 1 FROM public.books WHERE id = p_book_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: book not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.book_copies WHERE book_id = p_book_id AND status = 'available') THEN
    RAISE EXCEPTION 'COPY_AVAILABLE: a copy is available now — borrow it instead of reserving';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reservations WHERE user_id = uid AND book_id = p_book_id AND status IN ('active','ready')) THEN
    RAISE EXCEPTION 'ALREADY_RESERVED: you already hold a reservation for this book';
  END IF;
  IF EXISTS (SELECT 1 FROM public.borrow_transactions t JOIN public.book_copies c ON c.id = t.copy_id
             WHERE t.user_id = uid AND c.book_id = p_book_id AND t.status IN ('requested','issued','overdue')) THEN
    RAISE EXCEPTION 'ALREADY_BORROWING: you already have this book on loan';
  END IF;
  SELECT COALESCE(max(queue_position),0) + 1 INTO v_pos FROM public.reservations WHERE book_id = p_book_id AND status = 'active';
  INSERT INTO public.reservations(book_id, user_id, queue_position) VALUES (p_book_id, uid, v_pos) RETURNING id INTO v_id;
  PERFORM public._notify(uid, 'reserved', 'Reservation placed', format('You are number %s in the queue. We will notify you when a copy is ready.', v_pos), '/books/' || p_book_id);
  PERFORM public._audit('reservation.created', 'reservation', v_id, jsonb_build_object('book_id', p_book_id, 'position', v_pos));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.cancel_reservation(p_reservation_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.reservations;
BEGIN
  SELECT * INTO r FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND: reservation not found'; END IF;
  IF r.user_id <> auth.uid() AND NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF r.status NOT IN ('active','ready') THEN RAISE EXCEPTION 'INVALID_STATE: reservation is already %', r.status; END IF;
  UPDATE public.reservations SET status = 'cancelled' WHERE id = r.id;
  IF r.status = 'ready' AND r.copy_id IS NOT NULL THEN PERFORM public._release_copy(r.copy_id); END IF;
  PERFORM public._renumber_queue(r.book_id);
  PERFORM public._audit('reservation.cancelled', 'reservation', r.id, '{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.calculate_fines() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.library_settings; v_overdue int := 0; v_fines int := 0; v_expired int := 0; r record;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN: only librarians can run fine calculation'; END IF;
  s := public._settings();
  FOR r IN SELECT * FROM public.borrow_transactions WHERE status = 'issued' AND due_date < now() FOR UPDATE SKIP LOCKED LOOP
    UPDATE public.borrow_transactions SET status = 'overdue' WHERE id = r.id;
    PERFORM public._notify(r.user_id, 'overdue', 'Loan overdue', 'One of your loans is past its due date. Fines accrue daily until it is returned.', '/dashboard');
    v_overdue := v_overdue + 1;
  END LOOP;
  FOR r IN SELECT * FROM public.borrow_transactions WHERE status = 'overdue' LOOP
    INSERT INTO public.fines(transaction_id, user_id, amount, days_overdue)
    VALUES (r.id, r.user_id, round(GREATEST(1, ceil(extract(epoch FROM (now() - r.due_date))/86400)::int) * s.fine_per_day, 2), GREATEST(1, ceil(extract(epoch FROM (now() - r.due_date))/86400)::int))
    ON CONFLICT (transaction_id) DO UPDATE SET amount = EXCLUDED.amount, days_overdue = EXCLUDED.days_overdue WHERE public.fines.status = 'unpaid';
    v_fines := v_fines + 1;
  END LOOP;
  FOR r IN SELECT * FROM public.reservations WHERE status = 'ready' AND expires_at < now() FOR UPDATE SKIP LOCKED LOOP
    UPDATE public.reservations SET status = 'expired' WHERE id = r.id;
    PERFORM public._notify(r.user_id, 'reservation_expired', 'Reservation expired', 'Your held copy was not collected in time and has been released.', '/books/' || r.book_id);
    IF r.copy_id IS NOT NULL THEN PERFORM public._release_copy(r.copy_id); END IF;
    v_expired := v_expired + 1;
  END LOOP;
  PERFORM public._audit('fines.calculated', 'fines', NULL, jsonb_build_object('newly_overdue', v_overdue, 'fines_updated', v_fines, 'reservations_expired', v_expired));
  RETURN jsonb_build_object('newly_overdue', v_overdue, 'fines_updated', v_fines, 'reservations_expired', v_expired);
END $$;

-- Records an offline payment taken at the desk. No payment gateway is involved.
CREATE OR REPLACE FUNCTION public.record_fine_payment(p_fine_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.fines;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN: only librarians can record payments'; END IF;
  SELECT * INTO f FROM public.fines WHERE id = p_fine_id FOR UPDATE;
  IF f.id IS NULL OR f.status <> 'unpaid' THEN RAISE EXCEPTION 'INVALID_STATE: only unpaid fines can be marked paid'; END IF;
  UPDATE public.fines SET status = 'paid', paid_at = now(), recorded_by = auth.uid() WHERE id = f.id;
  PERFORM public._notify(f.user_id, 'fine_paid', 'Fine payment recorded', format('A payment of %s was recorded by the library desk.', f.amount), '/dashboard');
  PERFORM public._audit('fine.paid', 'fine', f.id, jsonb_build_object('amount', f.amount));
END $$;

CREATE OR REPLACE FUNCTION public.waive_fine(p_fine_id uuid, p_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.fines;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO f FROM public.fines WHERE id = p_fine_id FOR UPDATE;
  IF f.id IS NULL OR f.status <> 'unpaid' THEN RAISE EXCEPTION 'INVALID_STATE: only unpaid fines can be waived'; END IF;
  UPDATE public.fines SET status = 'waived', paid_at = now(), recorded_by = auth.uid(), note = p_note WHERE id = f.id;
  PERFORM public._audit('fine.waived', 'fine', f.id, jsonb_build_object('amount', f.amount, 'note', p_note));
END $$;

CREATE OR REPLACE FUNCTION public.get_recommendations(p_limit int DEFAULT 6)
RETURNS TABLE(id uuid, title text, author text, cover_url text, category_name text, shelf_location text, available_copies int, reason text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH me AS (SELECT auth.uid() AS uid),
  read_books AS (SELECT DISTINCT c.book_id FROM public.borrow_transactions t JOIN public.book_copies c ON c.id = t.copy_id, me WHERE t.user_id = me.uid AND t.status IN ('issued','returned','overdue','requested')),
  hist_cats AS (SELECT b.category_id, count(*) AS n FROM read_books rb JOIN public.books b ON b.id = rb.book_id GROUP BY b.category_id),
  pref_cats AS (SELECT p.category_id FROM public.user_preferences p, me WHERE p.user_id = me.uid),
  popularity AS (SELECT c.book_id, count(*) AS n FROM public.borrow_transactions t JOIN public.book_copies c ON c.id = t.copy_id WHERE t.status IN ('issued','returned','overdue') GROUP BY c.book_id)
  SELECT bc.id, bc.title, bc.author, bc.cover_url, bc.category_name, bc.shelf_location, bc.available_copies,
    CASE WHEN hc.category_id IS NOT NULL THEN 'Because you borrowed ' || bc.category_name
         WHEN pc.category_id IS NOT NULL THEN 'From your favourite: ' || bc.category_name
         ELSE 'Popular in the library' END
  FROM public.books_catalogue bc
  LEFT JOIN hist_cats hc ON hc.category_id = bc.category_id
  LEFT JOIN pref_cats pc ON pc.category_id = bc.category_id
  LEFT JOIN popularity pop ON pop.book_id = bc.id
  WHERE bc.id NOT IN (SELECT book_id FROM read_books)
    AND (auth.uid() IS NOT NULL)
  ORDER BY (COALESCE(hc.n,0) * 3 + CASE WHEN pc.category_id IS NOT NULL THEN 2 ELSE 0 END) DESC, COALESCE(pop.n,0) DESC, bc.created_at DESC
  LIMIT p_limit;
$$;

CREATE OR REPLACE FUNCTION public.get_public_stats() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'titles', (SELECT count(*) FROM public.books),
    'copies', (SELECT count(*) FROM public.book_copies),
    'available', (SELECT count(*) FROM public.book_copies WHERE status = 'available'),
    'categories', (SELECT count(*) FROM public.categories),
    'members', (SELECT count(*) FROM public.profiles),
    'active_loans', (SELECT count(*) FROM public.borrow_transactions WHERE status IN ('issued','overdue'))
  );
$$;

CREATE OR REPLACE FUNCTION public.get_admin_totals() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN jsonb_build_object(
    'titles', (SELECT count(*) FROM public.books),
    'copies', (SELECT count(*) FROM public.book_copies),
    'members', (SELECT count(*) FROM public.profiles),
    'requested', (SELECT count(*) FROM public.borrow_transactions WHERE status = 'requested'),
    'active_loans', (SELECT count(*) FROM public.borrow_transactions WHERE status IN ('issued','overdue')),
    'overdue', (SELECT count(*) FROM public.borrow_transactions WHERE status = 'overdue' OR (status = 'issued' AND due_date < now())),
    'reservations', (SELECT count(*) FROM public.reservations WHERE status IN ('active','ready')),
    'fines_collected', (SELECT COALESCE(sum(amount),0) FROM public.fines WHERE status = 'paid'),
    'fines_outstanding', (SELECT COALESCE(sum(amount),0) FROM public.fines WHERE status = 'unpaid')
  );
END $$;

CREATE OR REPLACE FUNCTION public.analytics_monthly_borrowing(p_months int DEFAULT 12)
RETURNS TABLE(month date, issued bigint, returned bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN QUERY
  SELECT m::date,
    (SELECT count(*) FROM public.borrow_transactions t WHERE date_trunc('month', t.issued_at) = m),
    (SELECT count(*) FROM public.borrow_transactions t WHERE date_trunc('month', t.returned_at) = m)
  FROM generate_series(date_trunc('month', now()) - make_interval(months => p_months - 1), date_trunc('month', now()), interval '1 month') m
  ORDER BY m;
END $$;

CREATE OR REPLACE FUNCTION public.analytics_category_distribution()
RETURNS TABLE(category text, titles bigint, loans bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN QUERY
  SELECT c.name,
    (SELECT count(*) FROM public.books b WHERE b.category_id = c.id),
    (SELECT count(*) FROM public.borrow_transactions t JOIN public.book_copies bc ON bc.id = t.copy_id JOIN public.books b ON b.id = bc.book_id WHERE b.category_id = c.id AND t.status IN ('issued','returned','overdue'))
  FROM public.categories c ORDER BY c.name;
END $$;

CREATE OR REPLACE FUNCTION public.analytics_most_borrowed(p_limit int DEFAULT 10)
RETURNS TABLE(book_id uuid, title text, author text, loans bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN QUERY
  SELECT b.id, b.title, b.author, count(t.id)
  FROM public.borrow_transactions t JOIN public.book_copies bc ON bc.id = t.copy_id JOIN public.books b ON b.id = bc.book_id
  WHERE t.status IN ('issued','returned','overdue')
  GROUP BY b.id ORDER BY count(t.id) DESC, b.title LIMIT p_limit;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role public.app_role, p_grant boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'FORBIDDEN: admins only'; END IF;
  IF p_grant THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (p_user_id, p_role) ON CONFLICT DO NOTHING;
  ELSE
    IF p_user_id = auth.uid() AND p_role = 'admin' THEN RAISE EXCEPTION 'INVALID: you cannot remove your own admin role'; END IF;
    DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = p_role;
  END IF;
  PERFORM public._audit(CASE WHEN p_grant THEN 'role.granted' ELSE 'role.revoked' END, 'user', p_user_id, jsonb_build_object('role', p_role));
END $$;

-- Lock down internal helpers
REVOKE EXECUTE ON FUNCTION public._audit(text,text,uuid,jsonb), public._notify(uuid,text,text,text,text), public._settings(), public._renumber_queue(uuid), public._release_copy(uuid), public.handle_new_user(), public.sync_total_copies() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.request_borrow(uuid), public.issue_book(uuid), public.reject_borrow(uuid), public.return_book(uuid), public.renew_book(uuid), public.reserve_book(uuid), public.cancel_reservation(uuid), public.calculate_fines(), public.record_fine_payment(uuid), public.waive_fine(uuid,text), public.get_recommendations(int), public.get_admin_totals(), public.analytics_monthly_borrowing(int), public.analytics_category_distribution(), public.analytics_most_borrowed(int), public.admin_set_role(uuid,public.app_role,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_borrow(uuid), public.issue_book(uuid), public.reject_borrow(uuid), public.return_book(uuid), public.renew_book(uuid), public.reserve_book(uuid), public.cancel_reservation(uuid), public.calculate_fines(), public.record_fine_payment(uuid), public.waive_fine(uuid,text), public.get_recommendations(int), public.get_admin_totals(), public.analytics_monthly_borrowing(int), public.analytics_category_distribution(), public.analytics_most_borrowed(int), public.admin_set_role(uuid,public.app_role,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_stats() TO anon, authenticated;

-- ===================== SEED =====================
INSERT INTO public.library_settings(id) VALUES (1);

INSERT INTO public.categories(name, slug, description) VALUES
 ('Literature & Fiction','literature','Novels and short fiction from the canon of world literature.'),
 ('Gothic & Science Fiction','gothic-scifi','Early speculative fiction and gothic horror.'),
 ('Philosophy','philosophy','Foundational texts of ethics, politics and metaphysics.'),
 ('Science & Mathematics','science','Landmark works in natural science and mathematics.'),
 ('Politics & Economics','politics-economics','Political theory, statecraft and economic thought.'),
 ('Classics & Mythology','classics','Epic poetry and literature of the ancient world.'),
 ('History & Biography','history-biography','Memoir, autobiography and historical narrative.');

INSERT INTO public.books(title, author, isbn, publisher, publication_year, category_id, description, cover_url, shelf_location, total_copies)
SELECT v.title, v.author, v.isbn, v.publisher, v.year, c.id, v.descr, 'https://covers.openlibrary.org/b/isbn/' || v.isbn || '-L.jpg', v.shelf, v.n
FROM (VALUES
 ('Pride and Prejudice','Jane Austen','9780141439518','Penguin Classics',1813,'literature','Elizabeth Bennet navigates manners, marriage and misjudgement in Regency England.','LIT-A01',4),
 ('Great Expectations','Charles Dickens','9780141439563','Penguin Classics',1861,'literature','The orphan Pip rises from the marshes of Kent in a story of ambition and gratitude.','LIT-A02',3),
 ('Jane Eyre','Charlotte Brontë','9780141441146','Penguin Classics',1847,'literature','A governess of fierce integrity confronts the secrets of Thornfield Hall.','LIT-A03',3),
 ('Wuthering Heights','Emily Brontë','9780141439556','Penguin Classics',1847,'literature','A wild and tragic passion on the Yorkshire moors.','LIT-A04',2),
 ('Moby-Dick','Herman Melville','9780142437247','Penguin Classics',1851,'literature','Captain Ahab''s obsessive hunt for the white whale.','LIT-B01',3),
 ('War and Peace','Leo Tolstoy','9780140447934','Penguin Classics',1869,'literature','Russian society during the Napoleonic wars, told through five aristocratic families.','LIT-B02',2),
 ('Crime and Punishment','Fyodor Dostoevsky','9780140449136','Penguin Classics',1866,'literature','Raskolnikov''s crime and his psychological reckoning in St Petersburg.','LIT-B03',3),
 ('The Picture of Dorian Gray','Oscar Wilde','9780141439570','Penguin Classics',1890,'literature','A portrait ages while its subject remains young and corrupt.','LIT-B04',2),
 ('Alice''s Adventures in Wonderland','Lewis Carroll','9780141439761','Penguin Classics',1865,'literature','Alice falls down a rabbit hole into a world of logic and nonsense.','LIT-C01',3),
 ('Frankenstein','Mary Shelley','9780141439471','Penguin Classics',1818,'gothic-scifi','Victor Frankenstein''s creation and the cost of unchecked ambition.','GSF-A01',4),
 ('Dracula','Bram Stoker','9780141439846','Penguin Classics',1897,'gothic-scifi','An epistolary account of the Count''s arrival in England.','GSF-A02',3),
 ('The Time Machine','H. G. Wells','9780141439976','Penguin Classics',1895,'gothic-scifi','A Victorian inventor travels to the year 802,701.','GSF-A03',2),
 ('The Republic','Plato','9780140455113','Penguin Classics',-375,'philosophy','Socratic dialogue on justice and the ideal city.','PHI-A01',3),
 ('Meditations','Marcus Aurelius','9780140449334','Penguin Classics',180,'philosophy','Private reflections of a Stoic emperor.','PHI-A02',4),
 ('Leviathan','Thomas Hobbes','9780140431957','Penguin Classics',1651,'philosophy','The social contract and the authority of the sovereign.','PHI-A03',2),
 ('Walden','Henry David Thoreau','9780486284958','Dover Publications',1854,'philosophy','Two years of simple living beside Walden Pond.','PHI-B01',2),
 ('On the Origin of Species','Charles Darwin','9780451529060','Signet Classics',1859,'science','The theory of evolution by natural selection.','SCI-A01',3),
 ('Relativity: The Special and the General Theory','Albert Einstein','9780486417141','Dover Publications',1916,'science','Einstein''s own popular exposition of relativity.','SCI-A02',2),
 ('Euclid''s Elements','Euclid','9781888009194','Green Lion Press',-300,'science','The foundational treatise of geometry and number theory.','SCI-A03',2),
 ('The Prince','Niccolò Machiavelli','9780140449150','Penguin Classics',1532,'politics-economics','A pragmatic handbook on acquiring and keeping power.','POL-A01',3),
 ('The Wealth of Nations','Adam Smith','9780553585971','Bantam Classics',1776,'politics-economics','The founding text of classical economics.','POL-A02',2),
 ('The Federalist Papers','Alexander Hamilton, James Madison, John Jay','9780451528810','Signet Classics',1788,'politics-economics','Essays arguing for ratification of the US Constitution.','POL-A03',2),
 ('The Art of War','Sun Tzu','9781590302255','Shambhala',-500,'politics-economics','Ancient Chinese treatise on strategy.','POL-B01',3),
 ('The Odyssey','Homer','9780140268867','Penguin Classics',-700,'classics','Odysseus''s ten-year journey home from Troy.','CLS-A01',3),
 ('Narrative of the Life of Frederick Douglass','Frederick Douglass','9780486284996','Dover Publications',1845,'history-biography','The autobiography of an escaped slave and abolitionist.','HIS-A01',2)
) AS v(title, author, isbn, publisher, year, cat, descr, shelf, n)
JOIN public.categories c ON c.slug = v.cat;

INSERT INTO public.book_copies(book_id, accession_number, shelf_location)
SELECT b.id, 'ACC-' || lpad((row_number() OVER (ORDER BY b.shelf_location, g))::text, 5, '0'), b.shelf_location
FROM public.books b CROSS JOIN LATERAL generate_series(1, b.total_copies) g;
