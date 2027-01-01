import api, { unwrap } from '../utils/axiosInstance';

export const adminJobService = {
  listJobs: (params) => unwrap(api.get('/admin/jobs', { params })),
  importJobs: () => unwrap(api.post('/admin/jobs/import')),
  flagJob: (id, flagReason) => unwrap(api.patch(`/admin/jobs/${id}/flag`, { flagReason })),
  approveJob: (id, reviewNote) => unwrap(api.patch(`/admin/jobs/${id}/approve`, { reviewNote })),
  rejectJob: (id, reviewNote) => unwrap(api.patch(`/admin/jobs/${id}/reject`, { reviewNote })),
  resolveJobFlag: (id, action) => unwrap(api.patch(`/admin/jobs/${id}/resolve-flag`, { action })),
};
