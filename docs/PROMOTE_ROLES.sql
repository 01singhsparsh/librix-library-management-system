-- LIBRIX: how to create the first librarian / administrator safely.
-- There is deliberately NO auto-admin and NO demo password in the code base.
--
-- 1. Register normally in the app at /register using the email you want to promote.
-- 2. Run ONE of the statements below in the Supabase SQL editor (or Lovable Cloud > Database),
--    replacing the email. This runs with database-owner rights, so it is not exposed to the browser.
-- 3. Sign out and back in. After that, administrators can grant/remove roles in the app at /admin/users.

-- Make a user an administrator (admin also holds librarian/staff rights via is_staff()):
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'YOUR-ADMIN@university.edu'
ON CONFLICT DO NOTHING;

-- Make a user a librarian:
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'librarian' FROM auth.users WHERE email = 'YOUR-LIBRARIAN@university.edu'
ON CONFLICT DO NOTHING;
