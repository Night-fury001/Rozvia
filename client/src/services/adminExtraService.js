import api, { unwrap } from '../utils/axiosInstance';

export const adminExtraService = {
  // Reports
  getReports: (params) => unwrap(api.get('/admin/reports', { params })),
  updateReport: (id, payload) => unwrap(api.patch(`/admin/reports/${id}`, payload)),

  // CMS content
  getCms: () => unwrap(api.get('/admin/cms')),
  getCmsItem: (key) => unwrap(api.get(`/admin/cms/${encodeURIComponent(key)}`)),
  updateCmsItem: (key, payload) =>
    unwrap(api.put(`/admin/cms/${encodeURIComponent(key)}`, payload)),

  // Payments
  getPayments: (params) => unwrap(api.get('/admin/payments', { params })),

  // Contact messages
  getContactMessages: (params) => unwrap(api.get('/admin/contact-messages', { params })),
  updateContactMessage: (id, payload) =>
    unwrap(api.patch(`/admin/contact-messages/${id}`, payload)),

  // Feedback (with images)
  getFeedback: (params) => unwrap(api.get('/admin/feedback', { params })),
  updateFeedback: (id, payload) => unwrap(api.patch(`/admin/feedback/${id}`, payload)),
  deleteFeedback: (id) => unwrap(api.delete(`/admin/feedback/${id}`)),
};
