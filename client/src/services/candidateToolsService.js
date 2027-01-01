import api, { unwrap } from '../utils/axiosInstance';
export const candidateToolsService = {
  resumeScore: (params) => unwrap(api.get('/client/tools/resume-score', { params })),
  listDrafts: () => unwrap(api.get('/client/tools/resume-drafts')),
  saveDraft: (payload) => unwrap(api.post('/client/tools/resume-drafts', payload)),
  setDefaultDraft: (id) => unwrap(api.patch(`/client/tools/resume-drafts/${id}/default`)),
  startMock: (payload) => unwrap(api.post('/client/tools/mock-interview/start', payload)),
  submitMock: (payload) => unwrap(api.post('/client/tools/mock-interview/submit', payload)),
};
