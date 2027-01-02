import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './components/PageTransition';
import ProtectedRoute from './components/ProtectedRoute';
import FeedbackButton from './components/FeedbackButton';

import PublicLayout from './layouts/PublicLayout';
import ClientLayout from './layouts/ClientLayout';
import RecruiterLayout from './layouts/RecruiterLayout';
import AdminLayout from './layouts/AdminLayout';

import LandingPage from './pages/LandingPage';
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const AuthCallbackPage = lazy(() => import('./pages/auth/AuthCallbackPage'));
const CompleteProfilePage = lazy(() => import('./pages/auth/CompleteProfilePage'));

const CompaniesPage = lazy(() => import('./pages/public/CompaniesPage'));
const CompanyProfilePage = lazy(() => import('./pages/public/CompanyProfilePage'));
const CategoriesPage = lazy(() => import('./pages/public/CategoriesPage'));
const SalariesPage = lazy(() => import('./pages/public/SalariesPage'));
const PricingPage = lazy(() => import('./pages/public/PricingPage'));
const AboutPage = lazy(() => import('./pages/public/AboutPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const FaqPage = lazy(() => import('./pages/public/FaqPage'));
import { PrivacyPolicyPage, TermsPage, CookiePolicyPage } from './pages/public/LegalPage';

const CandidateOnboardingPage = lazy(() => import('./pages/onboarding/CandidateOnboardingPage'));
const RecruiterOnboardingPage = lazy(() => import('./pages/onboarding/RecruiterOnboardingPage'));

const ForbiddenPage = lazy(() => import('./pages/system/ForbiddenPage'));
const ServerErrorPage = lazy(() => import('./pages/system/ServerErrorPage'));
const MaintenancePage = lazy(() => import('./pages/system/MaintenancePage'));

const JobExplorerPage = lazy(() => import('./pages/client/JobExplorerPage'));
const JobDetailPage = lazy(() => import('./pages/client/JobDetailPage'));
const DashboardPage = lazy(() => import('./pages/client/DashboardPage'));
const RecommendationsPage = lazy(() => import('./pages/client/RecommendationsPage'));
const ApplicationsPage = lazy(() => import('./pages/client/ApplicationsPage'));
const SavedJobsPage = lazy(() => import('./pages/client/SavedJobsPage'));
const ProfilePage = lazy(() => import('./pages/client/ProfilePage'));
const ResumesPage = lazy(() => import('./pages/candidate/ResumesPage'));
const JobAlertsPage = lazy(() => import('./pages/candidate/JobAlertsPage'));
const CandidateInterviewsPage = lazy(() => import('./pages/candidate/CandidateInterviewsPage'));
const NotificationsPage = lazy(() => import('./pages/candidate/NotificationsPage'));
const CandidateSettingsPage = lazy(() => import('./pages/candidate/CandidateSettingsPage'));
const MessagesPage = lazy(() => import('./pages/candidate/MessagesPage'));
const ReportPage = lazy(() => import('./pages/candidate/ReportPage'));

const RecruiterDashboardPage = lazy(() => import('./pages/recruiter/RecruiterDashboardPage'));
const CompaniesManagePage = lazy(() => import('./pages/recruiter/CompaniesPage'));
const JobsPage = lazy(() => import('./pages/recruiter/JobsPage'));
const JobFormPage = lazy(() => import('./pages/recruiter/JobFormPage'));
const JobPipelinePage = lazy(() => import('./pages/recruiter/JobPipelinePage'));
const ApplicationsOverviewPage = lazy(() => import('./pages/recruiter/ApplicationsOverviewPage'));
const InterviewsPage = lazy(() => import('./pages/recruiter/InterviewsPage'));
const CandidatesPage = lazy(() => import('./pages/recruiter-extra/CandidatesPage'));
const CandidateProfilePage = lazy(() => import('./pages/recruiter-extra/CandidateProfilePage'));
const RecruiterMessagesPage = lazy(() => import('./pages/recruiter-extra/RecruiterMessagesPage'));
const CompanyProfileEditPage = lazy(() => import('./pages/recruiter-extra/CompanyProfileEditPage'));
const TeamPage = lazy(() => import('./pages/recruiter-extra/TeamPage'));
const AnalyticsPage = lazy(() => import('./pages/recruiter-extra/AnalyticsPage'));
const BillingPage = lazy(() => import('./pages/recruiter-extra/BillingPage'));
const RecruiterSettingsPage = lazy(() => import('./pages/recruiter-extra/RecruiterSettingsPage'));

const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const AdminCompaniesPage = lazy(() => import('./pages/admin/CompaniesPage'));
const JobsModerationPage = lazy(() => import('./pages/admin/JobsModerationPage'));
const ResumeBuilderPage = lazy(() => import('./pages/client/ResumeBuilderPage'));
const MockInterviewPage = lazy(() => import('./pages/client/MockInterviewPage'));
const PasswordResetPage = lazy(() => import('./pages/admin/PasswordResetPage'));
const AchievementsPage = lazy(() => import('./pages/admin/AchievementsPage'));
const GovExamsPage = lazy(() => import('./pages/admin/GovExamsPage'));
const PlusPage = lazy(() => import('./pages/client/PlusPage'));
const ForceChangePasswordPage = lazy(() => import('./pages/auth/ForceChangePasswordPage'));
const TaxonomyPage = lazy(() => import('./pages/admin/TaxonomyPage'));
const ActivityLogPage = lazy(() => import('./pages/admin/ActivityLogPage'));
const ReportsPage = lazy(() => import('./pages/admin-extra/ReportsPage'));
const CmsPage = lazy(() => import('./pages/admin-extra/CmsPage'));
const PaymentsPage = lazy(() => import('./pages/admin-extra/PaymentsPage'));
const ContactMessagesPage = lazy(() => import('./pages/admin-extra/ContactMessagesPage'));
const FeedbackPage = lazy(() => import('./pages/admin-extra/FeedbackPage'));
const AccountProfilePage = lazy(() => import('./pages/AccountProfilePage'));

function withTransition(element) {
  return <Suspense fallback={<div className="p-8 text-center text-ink-500">Loading…</div>}><PageTransition>{element}</PageTransition></Suspense>;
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
    <>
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

        <Route element={<ProtectedRoute allowedRoles={['CLIENT', 'RECRUITER', 'ADMIN']} />}>
          <Route element={<PublicLayout />}>
            <Route path="/account/profile" element={withTransition(<AccountProfilePage />)} />
          </Route>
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
              <Route key={`${base}-plus`} path={`${base}/plus`} element={withTransition(<PlusPage />)} />,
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
            <Route path="/admin/gov-exams" element={withTransition(<GovExamsPage />)} />
            <Route path="/admin/achievements" element={withTransition(<AchievementsPage />)} />
            <Route path="/admin/password-reset" element={withTransition(<PasswordResetPage />)} />
            <Route path="/admin/reports" element={withTransition(<ReportsPage />)} />
            <Route path="/admin/contact-messages" element={withTransition(<ContactMessagesPage />)} />
            <Route path="/admin/feedback" element={withTransition(<FeedbackPage />)} />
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
    <FeedbackButton />
    </>
  );
}
