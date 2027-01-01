import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './components/PageTransition';
import ProtectedRoute from './components/ProtectedRoute';

import PublicLayout from './layouts/PublicLayout';
import ClientLayout from './layouts/ClientLayout';
import RecruiterLayout from './layouts/RecruiterLayout';
import AdminLayout from './layouts/AdminLayout';

import LandingPage from './pages/LandingPage';
import NotFoundPage from './pages/NotFoundPage';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage';
import CompleteProfilePage from './pages/auth/CompleteProfilePage';

import CompaniesPage from './pages/public/CompaniesPage';
import CompanyProfilePage from './pages/public/CompanyProfilePage';
import CategoriesPage from './pages/public/CategoriesPage';
import SalariesPage from './pages/public/SalariesPage';
import PricingPage from './pages/public/PricingPage';
import AboutPage from './pages/public/AboutPage';
import ContactPage from './pages/public/ContactPage';
import FaqPage from './pages/public/FaqPage';
import { PrivacyPolicyPage, TermsPage, CookiePolicyPage } from './pages/public/LegalPage';

import CandidateOnboardingPage from './pages/onboarding/CandidateOnboardingPage';
import RecruiterOnboardingPage from './pages/onboarding/RecruiterOnboardingPage';

import ForbiddenPage from './pages/system/ForbiddenPage';
import ServerErrorPage from './pages/system/ServerErrorPage';
import MaintenancePage from './pages/system/MaintenancePage';

import JobExplorerPage from './pages/client/JobExplorerPage';
import JobDetailPage from './pages/client/JobDetailPage';
import DashboardPage from './pages/client/DashboardPage';
import RecommendationsPage from './pages/client/RecommendationsPage';
import ApplicationsPage from './pages/client/ApplicationsPage';
import SavedJobsPage from './pages/client/SavedJobsPage';
import ProfilePage from './pages/client/ProfilePage';
import ResumesPage from './pages/candidate/ResumesPage';
import JobAlertsPage from './pages/candidate/JobAlertsPage';
import CandidateInterviewsPage from './pages/candidate/CandidateInterviewsPage';
import NotificationsPage from './pages/candidate/NotificationsPage';
import CandidateSettingsPage from './pages/candidate/CandidateSettingsPage';
import MessagesPage from './pages/candidate/MessagesPage';
import ReportPage from './pages/candidate/ReportPage';

import RecruiterDashboardPage from './pages/recruiter/RecruiterDashboardPage';
import CompaniesManagePage from './pages/recruiter/CompaniesPage';
import JobsPage from './pages/recruiter/JobsPage';
import JobFormPage from './pages/recruiter/JobFormPage';
import JobPipelinePage from './pages/recruiter/JobPipelinePage';
import ApplicationsOverviewPage from './pages/recruiter/ApplicationsOverviewPage';
import InterviewsPage from './pages/recruiter/InterviewsPage';
import CandidatesPage from './pages/recruiter-extra/CandidatesPage';
import CandidateProfilePage from './pages/recruiter-extra/CandidateProfilePage';
import RecruiterMessagesPage from './pages/recruiter-extra/RecruiterMessagesPage';
import CompanyProfileEditPage from './pages/recruiter-extra/CompanyProfileEditPage';
import TeamPage from './pages/recruiter-extra/TeamPage';
import AnalyticsPage from './pages/recruiter-extra/AnalyticsPage';
import BillingPage from './pages/recruiter-extra/BillingPage';
import RecruiterSettingsPage from './pages/recruiter-extra/RecruiterSettingsPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import UsersPage from './pages/admin/UsersPage';
import AdminCompaniesPage from './pages/admin/CompaniesPage';
import JobsModerationPage from './pages/admin/JobsModerationPage';
import ResumeBuilderPage from './pages/client/ResumeBuilderPage';
import MockInterviewPage from './pages/client/MockInterviewPage';
import PasswordResetPage from './pages/admin/PasswordResetPage';
import AchievementsPage from './pages/admin/AchievementsPage';
import ForceChangePasswordPage from './pages/auth/ForceChangePasswordPage';
import TaxonomyPage from './pages/admin/TaxonomyPage';
import ActivityLogPage from './pages/admin/ActivityLogPage';
import ReportsPage from './pages/admin-extra/ReportsPage';
import CmsPage from './pages/admin-extra/CmsPage';
import PaymentsPage from './pages/admin-extra/PaymentsPage';
import ContactMessagesPage from './pages/admin-extra/ContactMessagesPage';

function withTransition(element) {
  return <PageTransition>{element}</PageTransition>;
}

const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE === 'true';

export default function App() {
  const location = useLocation();

  if (MAINTENANCE_MODE && location.pathname !== '/maintenance') {
    return (
      <Routes>
        <Route path="*" element={<Navigate to="/maintenance" replace />} />
      </Routes>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* 1. Public / guest + 2. Auth */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={withTransition(<LandingPage />)} />
          <Route path="/jobs" element={withTransition(<JobExplorerPage />)} />
          <Route path="/jobs/:slug" element={withTransition(<JobDetailPage />)} />
          <Route path="/companies" element={withTransition(<CompaniesPage />)} />
          <Route path="/companies/:slug" element={withTransition(<CompanyProfilePage />)} />
          <Route path="/categories" element={withTransition(<CategoriesPage />)} />
          <Route path="/salaries" element={withTransition(<SalariesPage />)} />
          <Route path="/pricing" element={withTransition(<PricingPage />)} />
          <Route path="/about" element={withTransition(<AboutPage />)} />
          <Route path="/contact" element={withTransition(<ContactPage />)} />
          <Route path="/faq" element={withTransition(<FaqPage />)} />
          <Route path="/privacy-policy" element={withTransition(<PrivacyPolicyPage />)} />
          <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
          <Route path="/terms" element={withTransition(<TermsPage />)} />
          <Route path="/cookie-policy" element={withTransition(<CookiePolicyPage />)} />
          <Route path="/cookies" element={<Navigate to="/cookie-policy" replace />} />

          <Route path="/login" element={withTransition(<LoginPage />)} />
          <Route path="/register" element={withTransition(<RegisterPage />)} />
          <Route path="/verify-email" element={withTransition(<VerifyEmailPage />)} />
          <Route path="/verify-email/:token" element={withTransition(<VerifyEmailPage />)} />
          <Route path="/forgot-password" element={withTransition(<ForgotPasswordPage />)} />
          <Route path="/force-change-password" element={<ProtectedRoute allowedRoles={['CLIENT', 'RECRUITER', 'ADMIN']}><ForceChangePasswordPage /></ProtectedRoute>} />
          <Route path="/reset-password/:token" element={withTransition(<ResetPasswordPage />)} />
          <Route path="/auth/callback" element={withTransition(<AuthCallbackPage />)} />
          <Route path="/auth/complete-profile" element={withTransition(<CompleteProfilePage />)} />

          {/* 6. System */}
          <Route path="/403" element={withTransition(<ForbiddenPage />)} />
          <Route path="/500" element={withTransition(<ServerErrorPage />)} />
          <Route path="/maintenance" element={withTransition(<MaintenancePage />)} />
          <Route path="/404" element={withTransition(<NotFoundPage />)} />
        </Route>

        {/* Onboarding wizards */}
        <Route element={<ProtectedRoute allowedRoles={['CLIENT']} />}>
          <Route element={<PublicLayout />}>
            <Route path="/onboarding/candidate" element={withTransition(<CandidateOnboardingPage />)} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['RECRUITER']} />}>
          <Route element={<PublicLayout />}>
            <Route path="/onboarding/recruiter" element={withTransition(<RecruiterOnboardingPage />)} />
          </Route>
        </Route>

        {/* 3. Job seeker — /candidate/* canonical, /client/* legacy aliases */}
        <Route element={<ProtectedRoute allowedRoles={['CLIENT']} />}>
          <Route element={<ClientLayout />}>
            {['/candidate', '/client'].map((base) => [
              <Route key={`${base}-dashboard`} path={`${base}/dashboard`} element={withTransition(<DashboardPage />)} />,
              <Route key={`${base}-profile`} path={`${base}/profile`} element={withTransition(<ProfilePage />)} />,
              <Route key={`${base}-resumes`} path={`${base}/resumes`} element={withTransition(<ResumesPage />)} />,
              <Route key={`${base}-applications`} path={`${base}/applications`} element={withTransition(<ApplicationsPage />)} />,
              <Route key={`${base}-saved`} path={`${base}/saved-jobs`} element={withTransition(<SavedJobsPage />)} />,
              <Route key={`${base}-alerts`} path={`${base}/job-alerts`} element={withTransition(<JobAlertsPage />)} />,
              <Route key={`${base}-interviews`} path={`${base}/interviews`} element={withTransition(<CandidateInterviewsPage />)} />,
              <Route key={`${base}-messages`} path={`${base}/messages`} element={withTransition(<MessagesPage />)} />,
              <Route key={`${base}-notifications`} path={`${base}/notifications`} element={withTransition(<NotificationsPage />)} />,
              <Route key={`${base}-settings`} path={`${base}/settings`} element={withTransition(<CandidateSettingsPage />)} />,
              <Route key={`${base}-report`} path={`${base}/report`} element={withTransition(<ReportPage />)} />,
              <Route key={`${base}-recommendations`} path={`${base}/recommendations`} element={withTransition(<RecommendationsPage />)} />,
              <Route key={`${base}-resume-builder`} path={`${base}/resume-builder`} element={withTransition(<ResumeBuilderPage />)} />,
              <Route key={`${base}-mock-interview`} path={`${base}/mock-interview`} element={withTransition(<MockInterviewPage />)} />,
            ])}
          </Route>
        </Route>

        {/* 4. Recruiter */}
        <Route element={<ProtectedRoute allowedRoles={['RECRUITER']} />}>
          <Route element={<RecruiterLayout />}>
            <Route path="/recruiter/dashboard" element={withTransition(<RecruiterDashboardPage />)} />
            <Route path="/recruiter/jobs" element={withTransition(<JobsPage />)} />
            <Route path="/recruiter/jobs/new" element={withTransition(<JobFormPage />)} />
            <Route path="/recruiter/jobs/:id/edit" element={withTransition(<JobFormPage />)} />
            <Route path="/recruiter/jobs/:jobId/applicants" element={withTransition(<JobPipelinePage />)} />
            <Route path="/recruiter/jobs/:jobId/pipeline" element={withTransition(<JobPipelinePage />)} />
            <Route path="/recruiter/applications" element={withTransition(<ApplicationsOverviewPage />)} />
            <Route path="/recruiter/candidates" element={withTransition(<CandidatesPage />)} />
            <Route path="/recruiter/candidates/:id" element={withTransition(<CandidateProfilePage />)} />
            <Route path="/recruiter/interviews" element={withTransition(<InterviewsPage />)} />
            <Route path="/recruiter/messages" element={withTransition(<RecruiterMessagesPage />)} />
            <Route path="/recruiter/company-profile" element={withTransition(<CompanyProfileEditPage />)} />
            <Route path="/recruiter/companies" element={withTransition(<CompaniesManagePage />)} />
            <Route path="/recruiter/team" element={withTransition(<TeamPage />)} />
            <Route path="/recruiter/analytics" element={withTransition(<AnalyticsPage />)} />
            <Route path="/recruiter/billing" element={withTransition(<BillingPage />)} />
            <Route path="/recruiter/settings" element={withTransition(<RecruiterSettingsPage />)} />
            <Route path="/recruiter/report" element={withTransition(<ReportPage />)} />
            <Route path="/recruiter/notifications" element={withTransition(<NotificationsPage />)} />
          </Route>
        </Route>

        {/* 5. Admin */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={withTransition(<AdminDashboardPage />)} />
            <Route path="/admin/users" element={withTransition(<UsersPage />)} />
            <Route path="/admin/companies" element={withTransition(<AdminCompaniesPage />)} />
            <Route path="/admin/jobs" element={withTransition(<JobsModerationPage />)} />
            <Route path="/admin/achievements" element={withTransition(<AchievementsPage />)} />
            <Route path="/admin/password-reset" element={withTransition(<PasswordResetPage />)} />
            <Route path="/admin/reports" element={withTransition(<ReportsPage />)} />
            <Route path="/admin/contact-messages" element={withTransition(<ContactMessagesPage />)} />
            <Route path="/admin/taxonomy" element={withTransition(<TaxonomyPage />)} />
            <Route path="/admin/cms" element={withTransition(<CmsPage />)} />
            <Route path="/admin/payments" element={withTransition(<PaymentsPage />)} />
            <Route path="/admin/audit-logs" element={withTransition(<ActivityLogPage />)} />
            <Route path="/admin/activity-log" element={withTransition(<ActivityLogPage />)} />
          </Route>
        </Route>

        <Route path="*" element={withTransition(<NotFoundPage />)} />
      </Routes>
    </AnimatePresence>
  );
}
