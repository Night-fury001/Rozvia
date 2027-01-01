import api, { unwrap } from '../utils/axiosInstance';

export const adminUserService = {
  listUsers: (params) => unwrap(api.get('/admin/users', { params })),
  toggleUserActive: (id, isActive) => unwrap(api.patch(`/admin/users/${id}/status`, { isActive })),
  deleteUser: (id) => unwrap(api.delete(`/admin/users/${id}`)),
  supportSearch: (search) => unwrap(api.get('/admin/support/users', { params: { search } })),
  supportReset: (id, mode) => unwrap(api.post(`/admin/support/users/${id}/reset-password`, { mode })),
  updateUserRole: (id, role, adminLevel, adminPermissions) => unwrap(api.patch(`/admin/users/${id}/role`, { role, adminLevel, adminPermissions })),
};
