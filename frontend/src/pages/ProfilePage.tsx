import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { activityApi, authApi } from '../api/services';
import { CheckIcon, FolderIcon, LogoutIcon, MoonIcon, SparkleIcon, SunIcon, UsersIcon, FlagIcon, ChartIcon, ListIcon } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchMembers } from '../store/membersSlice';
import { fetchProjects } from '../store/projectsSlice';
import { fetchAllTasks } from '../store/tasksSlice';
import type { ActivityItem } from '../types';
import { formatDate, initials, isOverdue, progressOf, relativeTime, activityText } from '../utils/format';

import { t } from '../i18n';
export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { lang, setLang } = useLang();
  const toast = useToast();
  const dispatch = useAppDispatch();

  const projects = useAppSelector((s) => s.projects.items);
  const members = useAppSelector((s) => s.members.items);
  const byProject = useAppSelector((s) => s.tasks.byProject);
  const [activity, setActivity] = useState<ActivityItem[]>([]);

  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState('');

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwOk, setPwOk] = useState(false);

  const load = useCallback(() => {
    void dispatch(fetchProjects());
    void dispatch(fetchAllTasks());
    void dispatch(fetchMembers());
    activityApi.list(undefined, 8).then(setActivity).catch(() => undefined);
    // نجيب "عضو من تاريخ" من السيرفر (مش متخزن في الـ session القديمة)
    authApi
      .me()
      .then((r) => {
        updateUser(r.user);
        setName((n) => n || r.user.name);
      })
      .catch(() => undefined);
  }, [dispatch, updateUser]);

  useEffect(load, [load]);

  const tasks = useMemo(() => Object.values(byProject).flat(), [byProject]);
  const prog = progressOf(tasks);
  const donePoints = tasks.filter((t) => t.status === 'Completed').reduce((s, t) => s + t.storyPoints, 0);
  const overdue = tasks.filter(isOverdue).length;
  const weekAgo = Date.now() - 7 * 86400000;
  const doneThisWeek = tasks.filter((t) => t.completedAt && new Date(t.completedAt).getTime() >= weekAgo).length;
  const finished = projects.some((p) => {
    const list = byProject[p._id] ?? [];
    return list.length > 0 && list.every((t) => t.status === 'Completed');
  });

  const achievements = [
    { icon: <FolderIcon />, title: t('First project'), text: t('Create a project'), on: projects.length >= 1 },
    { icon: <UsersIcon />, title: t('Team builder'), text: t('Add 3 team members'), on: members.length >= 3 },
    { icon: <ListIcon />, title: t('Task crusher'), text: t('Complete 10 tasks'), on: prog.done >= 10 },
    { icon: <FlagIcon />, title: t('Sprint finisher'), text: t('Finish every task of a project'), on: finished },
  ];

  if (!user) return null;

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return setNameError(t("Name cannot be empty"));
    if (clean === user?.name) return setNameError(t("That is already your name"));
    setSavingName(true);
    setNameError('');
    try {
      const res = await authApi.updateProfile(clean);
      updateUser(res.user);
      toast.success(t("Profile updated"));
    } catch (err) {
      setNameError(err instanceof Error ? err.message : t("Could not update your profile"));
    } finally {
      setSavingName(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPwOk(false);
    if (!current) return setPwError(t("Enter your current password"));
    if (next.length < 6) return setPwError(t("The new password must be at least 6 characters"));
    if (next !== confirm) return setPwError(t("The new passwords do not match"));
    setSavingPw(true);
    setPwError('');
    try {
      await authApi.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setPwOk(true);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : t("Could not change the password"));
    } finally {
      setSavingPw(false);
    }
  }

  const R = 36;
  const C = 2 * Math.PI * R;

  const stats = [
    { label: t('Projects'), value: projects.length },
    { label: t('Tasks'), value: tasks.length },
    { label: t('Completed'), value: prog.done },
    { label: t('Points done'), value: donePoints },
    { label: t('This week'), value: doneThisWeek },
    { label: t('Overdue'), value: overdue, warn: overdue > 0 },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("My profile")}</h1>
          <p className="muted mb-0">{t("Your account, progress and preferences.")}</p>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="card profile-hero h-100">
            <span className="avatar-xl">{initials(user.name)}</span>
            <h2>{user.name}</h2>
            <p className="meta">{user.email}</p>
            {user.createdAt && <p className="meta">{t('Member since {date}', { date: formatDate(user.createdAt) })}</p>}
            <div className="ring-wrap">
              <div className="ring" role="img" aria-label={t('{p}% of your tasks are done', { p: prog.percent })}>
                <svg width="84" height="84" viewBox="0 0 84 84">
                  <defs>
                    <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#f1d98a" />
                      <stop offset="1" stopColor="#b8921f" />
                    </linearGradient>
                  </defs>
                  <circle cx="42" cy="42" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
                  <circle cx="42" cy="42" r={R} fill="none" stroke="url(#ring-grad)" strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - prog.percent / 100)} />
                </svg>
                <b><bdi dir="ltr">{prog.percent}%</bdi></b>
              </div>
              <div>
                <strong>{t("Overall progress")}</strong>
                <p className="muted small mb-0">
                  {t('{done} of {total} tasks done', { done: prog.done, total: prog.total })}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-8">
          <div className="card panel mb-3">
            <h2 className="panel-title">{t("Your numbers")}</h2>
            <div className="stat-grid">
              {stats.map((s) => (
                <div key={s.label} className={`card stat-card${s.warn ? " stat-warn" : ''}`}>
                  <span className="stat-label">{s.label}</span>
                  <span className="stat-value">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card panel">
            <h2 className="panel-title">{t("Achievements")}</h2>
            <div className="achievements">
              {achievements.map((a) => (
                <div key={a.title} className={`achv${a.on ? '' : " locked"}`}>
                  <span className="achv-icon">{a.on ? <CheckIcon /> : a.icon}</span>
                  <div>
                    <b>{a.title}</b>
                    <span>{a.text}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <form className="card panel h-100" onSubmit={(e) => void saveName(e)} noValidate>
            <h2 className="panel-title">{t("Account details")}</h2>
            <div className="mb-3">
              <label className="form-label" htmlFor="profile-name">{t("Name")}</label>
              <input id="profile-name" className="form-control" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="profile-email">{t("Email")}</label>
              <input id="profile-email" className="form-control" value={user.email} readOnly disabled />
              <p className="muted small mt-1 mb-0">{t("Your email is your sign-in and cannot be changed.")}</p>
            </div>
            {nameError && (
              <div className="form-error mb-3" role="alert">
                {nameError}
              </div>
            )}
            <button className="btn btn-gold align-self-start" type="submit" disabled={savingName}>
              {savingName ? t("Saving…") : t("Save changes")}
            </button>
          </form>
        </div>

        <div className="col-12 col-lg-6">
          <form className="card panel h-100" onSubmit={(e) => void savePassword(e)} noValidate>
            <h2 className="panel-title">{t("Change password")}</h2>
            <div className="mb-3">
              <label className="form-label" htmlFor="pw-current">{t("Current password")}</label>
              <input id="pw-current" type="password" className="form-control" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="row g-3 mb-3">
              <div className="col-12 col-sm-6">
                <label className="form-label" htmlFor="pw-new">{t("New password")}</label>
                <input id="pw-new" type="password" className="form-control" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
              </div>
              <div className="col-12 col-sm-6">
                <label className="form-label" htmlFor="pw-confirm">{t("Confirm")}</label>
                <input id="pw-confirm" type="password" className="form-control" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
              </div>
            </div>
            {pwError && (
              <div className="form-error mb-3" role="alert">
                {pwError}
              </div>
            )}
            {pwOk && (
              <div className="form-ok mb-3" role="status">
                {t("Password updated.")}</div>
            )}
            <button className="btn btn-gold align-self-start" type="submit" disabled={savingPw}>
              {savingPw ? t("Updating…") : t("Update password")}
            </button>
          </form>
        </div>

        <div className="col-12 col-lg-5">
          <div className="card panel h-100">
            <h2 className="panel-title">{t("Preferences")}</h2>
            <p className="muted small">{t("Choose how AI Sprint looks on this device.")}</p>
            <div className="theme-choice mb-4" role="group" aria-label={t("Theme")}>
              <button type="button" className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'}>
                <MoonIcon width={16} height={16} /> {t("Dark")}</button>
              <button type="button" className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-pressed={theme === 'light'}>
                <SunIcon width={16} height={16} /> {t("Light")}</button>
            </div>
            <p className="muted small">{t("Language")}</p>
            <div className="theme-choice mb-4" role="group" aria-label={t("Language")}>
              <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'} lang="en">
                English</button>
              <button type="button" className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')} aria-pressed={lang === 'ar'} lang="ar">
                العربية
              </button>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/app/projects" className="btn btn-soft btn-sm">
                <ChartIcon width={15} height={15} /> {t("My projects")}</Link>
              <Link to="/app/team" className="btn btn-soft btn-sm">
                <UsersIcon width={15} height={15} /> {t("My team")}</Link>
              <button className="btn btn-ghost btn-sm" onClick={logout}>
                <LogoutIcon width={15} height={15} /> {t("Log out")}</button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="card panel h-100">
            <h2 className="panel-title">{t("Recent activity")}</h2>
            {activity.length === 0 ? (
              <div className="text-center py-3">
                <SparkleIcon width={26} height={26} />
                <p className="muted mb-0 mt-2">{t("No activity yet. Create a project to get started.")}</p>
              </div>
            ) : (
              <ul className="feed">
                {activity.map((a) => (
                  <li key={a._id}>
                    <span className="feed-dot" />
                    <div>
                      <p className="mb-0">{activityText(a)}</p>
                      <span className="muted small">{relativeTime(a.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
