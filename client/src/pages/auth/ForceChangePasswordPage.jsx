import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function ForceChangePasswordPage() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [busy, setBusy] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      toast.success('Password changed. Please log in again.');
      await logout(); navigate('/login');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not change password.')); }
    finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="surface p-6 w-full max-w-md space-y-4">
        <h1 className="text-xl font-display font-bold text-ink-900">Set a new password</h1>
        <p className="text-sm text-ink-500">Support reset your password. Enter the temporary password and choose your own.</p>
        <Input label="Temporary password" type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
        <Input label="New password" type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} required />
        <Button type="submit" className="w-full" isLoading={busy}>Change password</Button>
      </form>
    </div>
  );
}
