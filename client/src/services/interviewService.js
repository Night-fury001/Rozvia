import api, { unwrap } from '../utils/axiosInstance';

export const interviewService = {
  // Get all upcoming interviews for the recruiter via the dashboard data
  // We reuse the applications endpoint filtered by status=INTERVIEWING
  getInterviewingApplications: (params) =>
    unwrap(api.get('/recruiter/applications', { params: { status: 'INTERVIEWING', ...params } })),

  getApplicationInterviews: (applicationId) =>
    unwrap(api.get(`/recruiter/applications/${applicationId}/interviews`)),

  scheduleInterview: (applicationId, payload) =>
    unwrap(api.post(`/recruiter/applications/${applicationId}/interviews`, payload)),

  updateInterview: (interviewId, payload) =>
    unwrap(api.put(`/recruiter/interviews/${interviewId}`, payload)),

  updateInterviewStatus: (interviewId, status) =>
    unwrap(api.patch(`/recruiter/interviews/${interviewId}/status`, { status })),
};
