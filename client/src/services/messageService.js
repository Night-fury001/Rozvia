import api, { unwrap } from '../utils/axiosInstance';

export const messageService = {
  getThreads: () => unwrap(api.get('/messages/threads')),
  getConversation: (userId) => unwrap(api.get(`/messages/with/${userId}`)),
  sendMessage: (userId, body) => unwrap(api.post(`/messages/with/${userId}`, { body })),
};
