import api from './axiosInstance';
import toast from 'react-hot-toast';
// Resumes are private: fetch through the authenticated API and open as a blob,
// so the file URL alone never grants access.
export async function openResume(url) {
  const filename = String(url || '').split('/').pop();
  if (!filename) return;
  try {
    const res = await api.get(`/files/resume/${encodeURIComponent(filename)}`, { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(res.data);
    window.open(objectUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  } catch {
    toast.error('Could not open this resume. It may no longer be available.');
  }
}
