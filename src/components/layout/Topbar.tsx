import Badge from '../ui/Badge';
import Icon from '../ui/Icon';
type SyncStatus = 'local' | 'signed-out' | 'syncing' | 'synced' | 'error';
interface TopbarProps { isSidebarOpen: boolean; onMenuClick: () => void; onSignIn: () => void; onSignOut: () => void; signedIn: boolean; syncStatus: SyncStatus; }
export default function Topbar({ isSidebarOpen, onMenuClick, onSignIn, onSignOut, signedIn, syncStatus }: TopbarProps) {
  const label = syncStatus === 'synced' ? 'Cloud synced' : syncStatus === 'syncing' ? 'Syncing…' : syncStatus === 'error' ? 'Sync issue' : syncStatus === 'local' ? 'Local only' : 'Not signed in';
  const tone = syncStatus === 'synced' ? 'success' : syncStatus === 'error' ? 'danger' : 'info';
  return <div className="topbar"><div className="topbar__left"><button type="button" className="icon-button topbar__menu" onClick={onMenuClick} aria-label="Open navigation" aria-controls="primary-sidebar" aria-expanded={isSidebarOpen}><Icon name="menu" /></button><span className="topbar__workspace">Business workspace</span></div><div className="topbar__right"><Badge tone={tone}>{label}</Badge>{signedIn ? <button type="button" className="btn btn--secondary" onClick={onSignOut}>Sign out</button> : <button type="button" className="btn btn--primary" onClick={onSignIn}>Sign in</button>}</div></div>;
}
