import api, { unwrap } from '../utils/axiosInstance';

export const candidateExtraService = {
  // Job alerts
  getJobAlerts: () => unwrap(api.get('/client/job-alerts')),
  createJobAlert: (payload) => unwrap(api.post('/client/job-alerts', payload)),
  updateJobAlert: (id, payload) => unwrap(api.patch(`/client/job-alerts/${id}`, payload)),
  deleteJobAlert: (id) => unwrap(api.delete(`/client/job-alerts/${id}`)),

  // Interviews
  getInterviews: () => unwrap(api.get('/client/interviews')),

  // Resumes (multiple)
  getResumes: () => unwrap(api.get('/client/resumes')),
  uploadResume: (file, onProgress) => {
    const formData = new FormData();
    formData.append('resume', file);
    return unwrap(
      api.post('/client/resumes', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: onProgress,
      })
    );
  },
  setDefaultResume: (id) => unwrap(api.patch(`/client/resumes/${id}/default`)),
  deleteResume: (id) => unwrap(api.delete(`/client/resumes/${id}`)),
  extractSkillsFromResume: () => unwrap(api.post('/client/resumes/extract-skills')),

  // Settings / account
  getSettings: () => unwrap(api.get('/client/settings')),
  updateSettings: (payload) => unwrap(api.put('/client/settings', payload)),
  deleteAccount: (payload = {}) => unwrap(api.delete('/client/account', { data: payload })),
  changePassword: (payload) => unwrap(api.post('/auth/change-password', payload)),

  // Reports (any signed-in role)
  createReport: (payload) => unwrap(api.post('/reports', payload)),
};
