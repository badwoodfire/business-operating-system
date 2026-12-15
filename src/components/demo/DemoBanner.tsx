import { useBusinessStore } from '../../store/BusinessStore';
import Icon from '../ui/Icon';
export default function DemoBanner() {
  const { cloudEnabled, signedIn } = useBusinessStore();
  if (cloudEnabled && signedIn) return null;
  const message = cloudEnabled ? 'You are using a local workspace. Sign in to sync your business records securely across devices.' : 'This workspace is saved only in this browser. Add Supabase settings to enable secure accounts and cloud sync.';
  return <div className="demo-banner" role="note"><Icon name="info" size={18} /><p><strong>{cloudEnabled ? 'Cloud account not connected.' : 'Local workspace mode.'}</strong> {message}</p></div>;
}
