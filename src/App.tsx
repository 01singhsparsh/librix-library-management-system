import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './components/ui';
import { ConfigGate, RequireAuth, RequireRole } from './components/Guards';
import { Layout } from './components/Layout';
import { MaybeAuthLayout } from './components/PublicShell';
import Landing from './pages/Landing';
import { ForgotPassword, Login, Register, ResetPassword } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Catalogue from './pages/Catalogue';
import BookDetails from './pages/BookDetails';
import ManageBooks from './pages/ManageBooks';
import { Borrowing, Members, Returns } from './pages/Circulation';
import { Fines, Membership, Notifications, Profile, ReadingStats, Reservations } from './pages/Account';
import { Analytics, AdminUsers, AuditLogs, SettingsPage } from './pages/Admin';
import { Categories, History } from './pages/Extra';
import Agile, { ProductBacklog, SprintPlanning, Testing } from './pages/Agile';
import UseCaseDiagram from './pages/UseCaseDiagram';

const BookRedirect = () => { const { id } = useParams(); return <Navigate to={`/catalogue/${id}`} replace />; };

export default function App() {
  return (
    <ConfigGate>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              {/* public, shell adapts to session */}
              <Route element={<MaybeAuthLayout />}>
                <Route path="/catalogue" element={<Catalogue />} />
                <Route path="/catalogue/:bookId" element={<BookDetails />} />
                <Route path="/books/:id" element={<BookRedirect />} />
                <Route path="/use-case-diagram" element={<UseCaseDiagram />} />
              </Route>

              {/* signed-in */}
              <Route element={<RequireAuth />}>
                <Route element={<Layout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/reservations" element={<Reservations />} />
                  <Route path="/fines" element={<Fines />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/membership" element={<Membership />} />
                  <Route path="/reading-stats" element={<ReadingStats />} />
                  <Route path="/history" element={<History />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/agile" element={<Agile />} />
                  <Route path="/backlog" element={<ProductBacklog />} />
                  <Route path="/sprints" element={<SprintPlanning />} />

                  <Route element={<RequireRole role="staff" />}>
                    <Route path="/borrowing" element={<Borrowing />} />
                    <Route path="/returns" element={<Returns />} />
                    <Route path="/members" element={<Members />} />
                    <Route path="/manage/books" element={<ManageBooks />} />
                    <Route path="/testing" element={<Testing />} />
                  </Route>
                  <Route element={<RequireRole role="admin" />}>
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/admin/users" element={<AdminUsers />} />
                    <Route path="/admin/categories" element={<Categories />} />
                    <Route path="/audit-logs" element={<AuditLogs />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<div className="p-16 text-center"><h1 className="text-3xl font-semibold">404 — Page not found</h1><a className="mt-4 inline-block text-gold-deep underline" href="/">Go home</a></div>} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ConfigGate>
  );
}
