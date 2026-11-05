-- LIBRIX: Agile workspace seed (sprints, user stories) and the test case register.
-- All stories start as 'todo' and all tests as 'not_run': nothing is pre-marked as done or passed.

INSERT INTO public.agile_sprints (number, name, goal, tasks, deliverables, acceptance_criteria, definition_of_done) VALUES
(1,'Foundation and Authentication','A member can register, sign in and see only the pages their role allows, on a secured database.',
 '["Initialise project and design tokens","Design normalised PostgreSQL schema","Enable Row Level Security on all tables","Implement Supabase Auth (register, login, logout, reset)","Create user_roles and has_role / is_staff functions","Build route guards and role-aware navigation","Build profile page"]'::jsonb,
 '["Running application shell","Database schema with migrations","Authentication pages","Role-based route protection"]'::jsonb,
 '["A new user can register and sign in","A student cannot open librarian or admin pages","A student cannot read another member''s rows","Password reset email flow works"]'::jsonb,
 '["Code typechecks and builds","Acceptance criteria demonstrated","RLS verified for each new table","Relevant test cases executed and recorded","No secrets in source control"]'::jsonb),
(2,'Core Library Management','Staff can maintain the catalogue and its physical copies; members can find books and request them.',
 '["Catalogue search, filter, sort, pagination","Book details with per-copy status","Add / edit / delete book","Copy management with statuses","request_borrow function with row locking","Issue / reject request at the desk"]'::jsonb,
 '["Catalogue and book details pages","Book management screen","Borrow request and issue workflow"]'::jsonb,
 '["Search returns correct results with filters","Copies track availability accurately","Two simultaneous requests for the last copy cannot both succeed","Issued loan has a due date from library settings"]'::jsonb,
 '["Code typechecks and builds","Acceptance criteria demonstrated","Concurrency behaviour tested","Relevant test cases executed and recorded"]'::jsonb),
(3,'Transactions and Automation','Returns, renewals, reservations, fines and notifications work consistently end to end.',
 '["return_book with automatic fine","renew_book with limits","reserve_book and cancel_reservation","Automatic queue promotion on return","Fine calculation and manual payment recording","Notifications for loan events","Digital membership card"]'::jsonb,
 '["Return desk","Reservation queues","Fine management","Notification centre","Membership card"]'::jsonb,
 '["Late return creates a fine at the configured daily rate","Returned copy is held for the first queued reservation","Duplicate active reservation is rejected","Members are notified of key events"]'::jsonb,
 '["Code typechecks and builds","Acceptance criteria demonstrated","Fine arithmetic verified","Relevant test cases executed and recorded"]'::jsonb),
(4,'Analytics and Delivery','Administrators get insight and governance tools, and the product is documented, tested and deployed.',
 '["Analytics RPCs and charts","Recommendations from real history","Use case diagram page with exports","Audit log viewer","Fine rule settings and category management","Agile workspace and test register","Bug fixing","Deployment"]'::jsonb,
 '["Admin analytics","Recommendations","Use case diagram with SVG/PNG/PlantUML","Agile workspace and testing dashboard","Deployed application"]'::jsonb,
 '["Charts reflect real data","Diagram matches implemented functionality","Test register shows true execution state","Production build deployed"]'::jsonb,
 '["Code typechecks and builds","All planned test cases executed or explicitly marked Not run","Known limitations documented","Deployed and verified"]'::jsonb)
ON CONFLICT (number) DO NOTHING;

INSERT INTO public.agile_stories (code, role, want, benefit, priority, story_points, acceptance_criteria, sprint_id)
SELECT v.code, v.role, v.want, v.benefit, v.priority, v.pts, v.ac::jsonb, (SELECT id FROM public.agile_sprints WHERE number = v.sprint)
FROM (VALUES
('US-01','student','to register with my university email','I can become a library member','Must',3,'["Registration creates an account, profile and student role","Duplicate emails are rejected","Weak passwords are rejected"]',1),
('US-02','student','to sign in and stay signed in','I do not have to log in on every visit','Must',3,'["Valid credentials open the dashboard","Invalid credentials show an error","Session persists after refresh"]',1),
('US-03','student','to sign out','my account is safe on shared computers','Must',1,'["Sign out ends the session","Protected pages redirect to login afterwards"]',1),
('US-04','student','to reset a forgotten password by email','I can regain access to my account','Should',3,'["Reset link is emailed","New password can be set from the link","Expired link shows a clear message"]',1),
('US-05','administrator','roles kept separate from user profiles','users cannot grant themselves privileges','Must',5,'["Roles live in user_roles","A student cannot insert or update roles","Only admin_set_role changes roles"]',1),
('US-06','student','to edit my profile and reading interests','my details and recommendations stay accurate','Should',3,'["Name, department and phone can be saved","I can only edit my own profile","Interests are saved"]',1),
('US-07','administrator','every table protected by Row Level Security','private data is never exposed','Must',5,'["RLS enabled on all tables","Student cannot read another member''s loans, fines or notifications"]',1),
('US-08','student','pages protected by role','I only see what I am allowed to use','Must',3,'["Unauthenticated users are redirected to login","Students see a 403 on staff pages"]',1),
('US-09','student','to search and filter the catalogue','I can quickly find a book','Must',5,'["Search by title, author, ISBN","Filter by category and availability","Sort and paginate results"]',2),
('US-10','student','to view full book details and copy status','I know exactly what is on the shelf','Must',3,'["Metadata and description shown","Each copy and its status listed"]',2),
('US-11','student','to see whether a book is available','I do not travel to the library for nothing','Must',2,'["Available and total copy counts shown","Count excludes borrowed, reserved, lost, damaged"]',2),
('US-12','librarian','to add a book with its copies','the catalogue stays current','Must',5,'["Duplicate ISBN rejected","Copies get unique accession numbers"]',2),
('US-13','librarian','to edit book details','mistakes can be corrected','Should',2,'["Changes persist","Copy status can be set to lost / damaged / available"]',2),
('US-14','librarian','to delete a book without loan history','obsolete records are removed','Could',2,'["Deletion succeeds when no history","Deletion is refused when history exists"]',2),
('US-15','librarian','to manage individual copies','availability is accurate per copy','Must',5,'["Borrowed/reserved copies cannot be edited by hand","Total copies stay in sync"]',2),
('US-16','student','to request an available book','I can borrow without queuing at the desk','Must',8,'["One copy is locked and held","Loan limit and unpaid fines are enforced","Two concurrent requests cannot take the same copy"]',2),
('US-17','librarian','to approve and issue or reject a request','I control what leaves the library','Must',5,'["Issue sets due date from settings","Reject releases the copy"]',2),
('US-18','librarian','to accept a returned book','copies return to circulation','Must',5,'["Return marks loan returned","Copy becomes available or held for a reservation"]',3),
('US-19','student','to renew a loan','I can keep a book I still need','Should',3,'["Renewal extends the due date","Max renewals enforced","Blocked when someone has reserved it"]',3),
('US-20','student','to reserve a book that is out','I get it when it comes back','Must',5,'["Queue position assigned","Duplicate active reservation rejected"]',3),
('US-21','student','to cancel a reservation','I free my place for others','Should',2,'["Cancel updates the queue","Notification not sent for cancelled"]',3),
('US-22','student','to be notified when my reserved copy is ready','I can collect it in time','Must',5,'["First in queue is promoted on return","Hold expires after configured days"]',3),
('US-23','librarian','fines calculated automatically from a daily rate','fines are fair and consistent','Must',5,'["Fine = days late x rate","Recalculation updates unpaid fines only"]',3),
('US-24','librarian','to record that a fine was paid or waived','the fine ledger is accurate','Must',3,'["Payment recorded with timestamp","No online payment is implied"]',3),
('US-25','student','in-app notifications for loan events','I never miss a due date','Should',5,'["Unread count shown","Mark read and delete work"]',3),
('US-26','student','a digital membership card','I can identify myself at the desk','Could',2,'["Shows name, role, member number"]',3),
('US-27','administrator','analytics on borrowing and categories','I can plan the collection','Should',8,'["Monthly borrowing chart","Category distribution","Most borrowed titles","CSV export"]',4),
('US-28','student','recommendations based on what I read','I discover relevant books','Should',5,'["Uses real borrow history and declared interests","No hardcoded results"]',4),
('US-29','administrator','a UML use case diagram of the system','the design is documented and defensible','Must',8,'["Correct UML notation and boundary","Include/extend justified","Exports to SVG, PNG, PlantUML","Every use case traceable to implementation"]',4),
('US-30','administrator','to view the audit log','I can trace every critical action','Should',3,'["Borrows, returns, fines, roles logged","Admin-only access"]',4),
('US-31','administrator','to configure fine and loan rules','policy can change without code','Should',3,'["Fine per day, loan days, limits editable","Changes apply to future transactions"]',4),
('US-32','administrator','to manage categories','the collection is well organised','Could',2,'["Create, rename, delete categories"]',4),
('US-33','librarian','a test case register','quality evidence is recorded honestly','Must',3,'["Cases start as Not run","Pass / Fail recorded with actual result and date"]',4),
('US-34','administrator','the application deployed','faculty can use it live','Must',3,'["Production build deployed","Environment variables set"]',4)
) AS v(code, role, want, benefit, priority, pts, ac, sprint)
ON CONFLICT (code) DO NOTHING;

UPDATE public.agile_sprints s SET planned_points = COALESCE((SELECT sum(story_points) FROM public.agile_stories WHERE sprint_id = s.id), 0);
-- The 34-row test_cases register (TC-01..TC-34) is seeded in 20261103000003_test_cases_seed.sql
