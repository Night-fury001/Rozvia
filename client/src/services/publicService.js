import api, { unwrap } from '../utils/axiosInstance';

/**
 * Public (unauthenticated) endpoints.
 * Every method resolves to the backend `data` payload, e.g.
 * getCompanies -> { companies, pagination }.
 */
export const publicService = {
  getCompanies: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    return unwrap(api.get('/public/companies', { params: clean }));
  },

  getCompanyBySlug: (slug) =>
    unwrap(api.get(`/public/companies/${encodeURIComponent(slug)}`)),

  getCategories: () => unwrap(api.get('/public/categories')),

  getSalaries: () => unwrap(api.get('/public/salaries')),

  sendContactMessage: ({ name, email, subject, message }) =>
    unwrap(api.post('/public/contact', { name, email, subject, message })),

  /** Resolves to { content: { title, body } | null }. */
  getContent: (key) => unwrap(api.get(`/public/content/${encodeURIComponent(key)}`)),
};

export default publicService;
