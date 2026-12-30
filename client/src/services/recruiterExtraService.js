import api, { unwrap } from '../utils/axiosInstance';

export const recruiterExtraService = {
  // Talent pool
  getCandidates: (params) => unwrap(api.get('/recruiter/candidates', { params })),
  getCandidate: (id) => unwrap(api.get(`/recruiter/candidates/${id}`)),

  // Analytics & billing
  getAnalytics: () => unwrap(api.get('/recruiter/analytics')),
  getBilling: () => unwrap(api.get('/recruiter/billing')),

  // Settings / account
  getSettings: () => unwrap(api.get('/recruiter/settings')),
  updateSettings: (payload) => unwrap(api.put('/recruiter/settings', payload)),
  deleteAccount: (payload = {}) => unwrap(api.delete('/recruiter/account', { data: payload })),
  changePassword: (payload) => unwrap(api.post('/auth/change-password', payload)),

  // Team invites
  getTeamInvites: () => unwrap(api.get('/recruiter/team/invites')),
  createTeamInvite: (payload) => unwrap(api.post('/recruiter/team/invites', payload)),
  deleteTeamInvite: (id) => unwrap(api.delete(`/recruiter/team/invites/${id}`)),
};
