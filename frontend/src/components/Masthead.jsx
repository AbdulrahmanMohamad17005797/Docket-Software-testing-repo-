import BrandMark from './ui/BrandMark';
import Icon from './ui/Icon';

const VIEWS = [
  { id: 'docket', label: 'Docket', icon: 'docket' },
  { id: 'board', label: 'Board', icon: 'board' },
  { id: 'inbox', label: 'Inbox', icon: 'inbox' },
  { id: 'workload', label: 'Workload', icon: 'workload', managerOnly: true }, // NFR1: manager planning view
  { id: 'report', label: 'Report', icon: 'report', managerOnly: true }, // NFR1: not even offered to members
];

export default function Masthead({ user, view, onView, unread, onLogout, onShare }) {
  const views = VIEWS.filter((item) => !item.managerOnly || user.role === 'manager');
  return (
    <header className="masthead">
      <BrandMark />
      <nav className="views" aria-label="Views">
        {views.map((item) => (
          <button key={item.id} type="button" className="views__tab" aria-current={view === item.id ? 'page' : undefined} onClick={() => onView(item.id)}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
            {item.id === 'inbox' && unread > 0 && (
              <>
                <span className="views__count" aria-hidden="true">{unread}</span>
                <span className="sr-only">, {unread} unread</span>
              </>
            )}
          </button>
        ))}
      </nav>
      <div className="who">
        <div>
          <div className="who__name">{user.name}</div>
          <div className="who__role">{user.role}</div>
        </div>
        {user.role === 'manager' && onShare && (
          <button type="button" className="btn btn--quiet" onClick={onShare} aria-label="Share project">
            <Icon name="share" />
            <span className="who__label" aria-hidden="true">Share</span>
          </button>
        )}
        <button type="button" className="btn btn--quiet" onClick={onLogout} aria-label="Log out">
          <Icon name="logout" />
          <span className="who__label" aria-hidden="true">Log out</span>
        </button>
      </div>
    </header>
  );
}
