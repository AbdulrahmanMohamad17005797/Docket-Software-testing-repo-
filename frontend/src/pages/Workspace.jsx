import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useHotkeys } from '../hooks/useHotkeys';
import { useNotifications, useProjectTasks, useProjects } from '../hooks/useProjectData';
import { STAGE } from '../domain/stages';
import { activeFilterCount, applyFilters, groupTasks, initialFilters, summarize } from '../domain/taskView';
import BoardView from '../components/BoardView';
import CommandPalette from '../components/CommandPalette';
import Docket from '../components/Docket';
import FilterBar from '../components/FilterBar';
import InboxView from '../components/InboxView';
import Masthead from '../components/Masthead';
import ProjectPulse from '../components/ProjectPulse';
import QuickAdd from '../components/QuickAdd';
import ReportView from '../components/ReportView';
import ShareDialog from '../components/ShareDialog';
import TaskSheet from '../components/TaskSheet';
import WorkloadView from '../components/WorkloadView';
import EmptyState from '../components/ui/EmptyState';
import InlineMessage from '../components/ui/InlineMessage';
import Skeleton from '../components/ui/Skeleton';
import Toast from '../components/ui/Toast';

const TOAST_MS = 8000;
const isWorkView = (value) => value === 'docket' || value === 'board';

/** Move keyboard focus to a task's control after the list re-renders (the row may have moved to another group). */
function focusTaskControl(taskId) {
  const row = document.querySelector(`[data-task-id="${taskId}"]`);
  (row?.querySelector('[data-focus="advance"]') ?? row?.querySelector('[data-focus="open"]'))?.focus();
}

/**
 * The signed-in workspace. Project, view, filters and the open task all live here, so opening or closing a task
 * (or switching view) never throws away what the user was looking at.
 */
export default function Workspace() {
  const { user, logout } = useAuth();
  const isManager = user.role === 'manager';

  const projectsState = useProjects();
  const [projectId, setProjectId] = useState(null);
  const tasksState = useProjectTasks(projectId);
  const notifications = useNotifications();

  const [view, setView] = useState('docket');
  const [filters, setFilters] = useState(() => initialFilters(user));
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const searchRef = useRef(null);
  const titleRef = useRef(null);
  const openerRef = useRef(null);

  const { projects } = projectsState;
  const project = projects.find((item) => item.id === projectId) ?? null;
  const { tasks } = tasksState;
  const selectedTask = tasks.find((task) => task.id === selectedId) ?? null;

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  useEffect(() => {
    document.title = project ? `${project.name} · Docket` : 'Docket';
  }, [project]);

  const filtered = useMemo(() => applyFilters(tasks, filters, user), [tasks, filters, user]);
  const groups = useMemo(() => groupTasks(filtered, filters.groupBy), [filtered, filters.groupBy]);
  const summary = useMemo(() => summarize(tasks), [tasks]);
  const filterCount = activeFilterCount(filters, user);

  const openTask = useCallback((id) => {
    openerRef.current = document.activeElement;
    setSelectedId(id);
  }, []);

  const closeTask = useCallback(() => {
    setSelectedId(null);
    requestAnimationFrame(() => {
      const opener = openerRef.current;
      if (opener?.isConnected) opener.focus();
    });
  }, []);

  const showToast = useCallback((next) => {
    setToast({ id: Date.now(), ...next });
  }, []);

  // Toasts dismiss themselves, unless the user is mid-undo.
  useEffect(() => {
    if (!toast || toast.busy) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const toggleFocus = useCallback(() => {
    const next = !focusMode;
    setFocusMode(next);
    if (next) setView((currentView) => (isWorkView(currentView) ? currentView : 'docket'));
    setAnnouncement(next ? 'Focus mode on' : 'Focus mode off');
  }, [focusMode]);

  useHotkeys({
    '/': (event) => { if (searchRef.current) { event.preventDefault(); searchRef.current.focus(); } },
    n: (event) => { if (isManager && titleRef.current) { event.preventDefault(); titleRef.current.focus(); } },
    f: (event) => { if (!selectedId) { event.preventDefault(); toggleFocus(); } },
    Escape: () => {
      if (selectedId) closeTask();
      else if (focusMode) toggleFocus();
    },
  });

  // Ctrl/⌘-K opens the palette from anywhere, including while typing in a field.
  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!shareOpen) setPaletteOpen((open) => !open);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [shareOpen]);

  const changeProject = (id) => {
    setProjectId(id);
    setSelectedId(null);
    setActionError('');
  };

  async function undoToast() {
    if (!toast?.onUndo || toast.busy) return;
    const action = toast.onUndo;
    setToast((current) => (current ? { ...current, busy: true } : current));
    try {
      await action();
      setToast(null);
    } catch (err) {
      setToast({ id: Date.now(), tone: 'error', message: `Could not undo: ${err.message}` });
    }
  }

  async function advance(task) {
    const next = STAGE[task.status].next;
    if (!next) return;
    setActionError('');
    setBusyId(task.id);
    try {
      await api.changeStatus(task.id, next);
      await tasksState.reload({ silent: true });
      if (next === 'Done') {
        setDoneOpen(true);
        showToast({
          message: `“${task.title}” moved to Done`,
          undoLabel: 'Undo',
          onUndo: async () => {
            await api.reopenTask(task.id);
            setDoneOpen(false);
            await tasksState.reload({ silent: true });
            setAnnouncement(`Reopened “${task.title}”`);
          },
        });
      }
      setAnnouncement(`“${task.title}” moved to ${STAGE[next].label}`);
      requestAnimationFrame(() => focusTaskControl(task.id));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function created(task) {
    setAnnouncement(`Added “${task.title}” for ${task.assigneeName}`);
    tasksState.reload({ silent: true });
  }

  function deleted(task) {
    setAnnouncement(`Deleted “${task.title}”`);
    setSelectedId(null);
    tasksState.reload({ silent: true });
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  async function openFromNotification(item) {
    setActionError('');
    if (!item.isRead) await notifications.markRead(item.id).catch(() => {});
    if (tasks.some((task) => task.id === item.taskId)) openTask(item.taskId);
    else setActionError('That task is not in the project you have open (it may have been deleted).');
  }

  const clearFilters = () => setFilters({ ...initialFilters(user), groupBy: filters.groupBy });
  const showWork = isWorkView(view);

  const goToView = (nextView) => {
    setView(nextView);
    if (!isWorkView(nextView) && focusMode) setFocusMode(false);
  };

  const paletteItems = project
    ? [
      { id: 'view-docket', label: 'Go to Docket', group: 'Views', hint: 'Task list, grouped', keywords: ['list'], run: () => goToView('docket') },
      { id: 'view-board', label: 'Go to Board', group: 'Views', hint: 'Kanban by stage', keywords: ['columns'], run: () => goToView('board') },
      { id: 'view-inbox', label: 'Go to Inbox', group: 'Views', hint: 'Notifications', keywords: ['messages'], run: () => goToView('inbox') },
      ...(isManager ? [
        { id: 'view-workload', label: 'Go to Workload', group: 'Views', hint: 'Who is carrying what', keywords: ['team load capacity'], run: () => goToView('workload') },
        { id: 'view-report', label: 'Go to Report', group: 'Views', hint: 'Stage counts and overdue', keywords: ['charts status'], run: () => goToView('report') },
      ] : []),
      ...(isManager ? [
        { id: 'action-add', label: 'Add a task', group: 'Actions', hint: 'Jump to quick add', keywords: ['create new'], run: () => { setView('docket'); setFocusMode(false); requestAnimationFrame(() => titleRef.current?.focus()); } },
        { id: 'action-share', label: 'Share project', group: 'Actions', hint: 'Create a read-only link', keywords: ['link public'], run: () => setShareOpen(true) },
      ] : []),
      { id: 'action-focus', label: focusMode ? 'Exit focus mode' : 'Enter focus mode', group: 'Actions', hint: 'Distraction-free view', keywords: ['zen quiet'], run: toggleFocus },
      ...(filterCount > 0 ? [{ id: 'action-clear-filters', label: 'Clear filters', group: 'Actions', hint: 'Show every task again', run: clearFilters }] : []),
      ...tasks.map((task) => ({
        id: `task-${task.id}`,
        label: task.title,
        group: 'Tasks',
        hint: `${task.assigneeName} · ${STAGE[task.status].label}`,
        keywords: [task.description, task.priority, task.status, task.assigneeName],
        run: () => openTask(task.id),
      })),
    ]
    : [];

  return (
    <div className={`app${focusMode ? ' app--focus' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <Masthead
        user={user} view={view} onView={goToView} unread={notifications.unread} onLogout={logout}
        onShare={isManager && project ? () => setShareOpen(true) : undefined}
        onPalette={project ? () => setPaletteOpen(true) : undefined}
        focusMode={focusMode} onToggleFocus={project ? toggleFocus : undefined} projectName={project?.name}
      />

      <div className="page">
        <div className={`workspace${selectedTask ? ' workspace--sheet' : ''}`}>
          <main className="main" id="main" tabIndex={-1}>
            {projectsState.loading && <Skeleton label="Loading projects" rows={3} />}
            {projectsState.error && <InlineMessage onRetry={projectsState.reload}>{projectsState.error}</InlineMessage>}

            {!projectsState.loading && !projectsState.error && !project && (
              <EmptyState title="No project yet">
                {isManager ? 'You do not manage a project yet.' : 'You have not been added to a project yet. Ask your manager.'}
              </EmptyState>
            )}

            {project && (
              <>
                {!focusMode && (
                  <div className="page-head">
                    <div className="page-head__title">
                      <p className="page-head__kicker">Work register</p>
                      <h1 className="page-title">
                        {projects.length > 1 ? (
                          <>
                            <label className="sr-only" htmlFor="project-select">Project</label>
                            <select id="project-select" className="project-select" value={projectId ?? ''} onChange={(event) => changeProject(event.target.value)}>
                              {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                            </select>
                          </>
                        ) : project.name}
                      </h1>
                    </div>
                    <div className="page-head__signals">
                      <ProjectPulse tasks={tasks} />
                      <p className="summary">
                        <span><strong>{summary.open}</strong> open</span>
                        {summary.late > 0 && <span className="summary__late"><strong>{summary.late}</strong> late</span>}
                        <span><strong>{project.members.length}</strong> {project.members.length === 1 ? 'member' : 'members'}</span>
                      </p>
                    </div>
                  </div>
                )}

                <InlineMessage onDismiss={() => setActionError('')}>{actionError}</InlineMessage>

                {showWork && !focusMode && (
                  <>
                    {isManager && <QuickAdd project={project} titleRef={titleRef} onCreated={created} />}
                    <FilterBar
                      filters={filters} onChange={setFilters} user={user} members={project.members}
                      total={tasks.length} shown={filtered.length} activeCount={filterCount} onClear={clearFilters}
                      searchRef={searchRef} showGroup={view === 'docket'}
                    />
                  </>
                )}

                {view === 'docket' && (
                  <Docket
                    groups={groups} tasks={tasks} loading={tasksState.loading} error={tasksState.error} onRetry={() => tasksState.reload()}
                    totalCount={tasks.length} shownCount={filtered.length} user={user} isManager={isManager}
                    selectedId={selectedId} busyId={busyId} doneOpen={doneOpen} onToggleDone={() => setDoneOpen((open) => !open)}
                    onOpen={openTask} onAdvance={advance} onClearFilters={clearFilters} onAddFirst={() => titleRef.current?.focus()}
                  />
                )}
                {view === 'board' && (
                  <BoardView
                    tasks={filtered} loading={tasksState.loading} error={tasksState.error} onRetry={() => tasksState.reload()}
                    totalCount={tasks.length} user={user} selectedId={selectedId} busyId={busyId} onOpen={openTask} onAdvance={advance}
                  />
                )}
                {view === 'inbox' && (
                  <InboxView items={notifications.items} loading={notifications.loading} error={notifications.error} onRetry={notifications.reload} onOpen={openFromNotification} />
                )}
                {view === 'workload' && isManager && <WorkloadView project={project} tasks={tasks} />}
                {view === 'report' && isManager && <ReportView project={project} tasks={tasks} onOpen={openTask} />}
              </>
            )}
          </main>

          {selectedTask && (
            <TaskSheet
              key={selectedTask.id} task={selectedTask} project={project} user={user} isManager={isManager} busy={busyId === selectedTask.id}
              tasks={tasks} onClose={closeTask} onAdvance={advance} onChanged={() => tasksState.reload({ silent: true })} onDeleted={deleted}
              onAnnounce={setAnnouncement} onToast={showToast}
            />
          )}
        </div>
      </div>

      {shareOpen && project && (
        <ShareDialog project={project} onClose={() => setShareOpen(false)} onAnnounce={setAnnouncement} />
      )}

      {paletteOpen && project && (
        <CommandPalette open items={paletteItems} onClose={() => setPaletteOpen(false)} />
      )}

      <Toast
        toast={toast ? { ...toast, onUndo: toast.onUndo ? undoToast : undefined } : null}
        onDismiss={() => setToast(null)}
      />

      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
    </div>
  );
}
