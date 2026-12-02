import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  ActivityIcon,
  BoardIcon,
  BotIcon,
  CheckIcon,
  ChartIcon,
  LogoMark,
  SparkleIcon,
  UsersIcon,
} from '../components/Icons';
import LanguageToggle from '../components/LanguageToggle';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

import { t } from '../i18n';
const STEPS = [
  { n: '01', title: 'Describe the goal', text: 'Write what you want to build in a few sentences. No templates, no forms.' },
  { n: '02', title: 'Let the AI plan', text: 'Gemini turns it into user stories with acceptance criteria, priorities and story points.' },
  { n: '03', title: 'Ship with your team', text: 'Drag tasks across the board, assign by role and watch the burndown fall.' },
];

const FEATURES = [
  { icon: <SparkleIcon width={22} height={22} />, title: 'AI sprint generation', text: 'User stories and acceptance criteria written for every task, aware of your team and existing work.' },
  { icon: <BoardIcon width={22} height={22} />, title: 'Drag-and-drop Kanban', text: 'Move work from To Do to Done with a drag, or one click on any device.' },
  { icon: <UsersIcon width={22} height={22} />, title: 'Auto-assign by role', text: 'Frontend tasks go to frontend developers. Workload is balanced automatically.' },
  { icon: <ChartIcon width={22} height={22} />, title: 'Burndown & insights', text: 'Track points against the ideal line and see who is carrying the most work.' },
  { icon: <ActivityIcon width={22} height={22} />, title: 'Live team updates', text: 'The board refreshes itself, so everyone always sees the latest state.' },
  { icon: <BotIcon width={22} height={22} />, title: 'Sprint assistant', text: 'Ask the floating assistant what is left, who is busy, or what to do first.' },
];

const COLUMNS = [
  { name: 'To Do', cards: [['High', 'Design database schema', '5'], ['Medium', 'Write API docs', '2']] },
  { name: 'In Progress', cards: [['High', 'Build REST API', '8'], ['Medium', 'Login screen', '3']] },
  { name: 'Done', cards: [['Low', 'Project setup', '1']] },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const cta = isAuthenticated ? { to: '/app', label: 'Open dashboard' } : { to: '/register', label: 'Get started free' };

  return (
    <div className="landing">
      <div className="announce">
        <SparkleIcon width={14} height={14} /> {t("New: AI now writes user stories and acceptance criteria for every task")}</div>

      <header className="land-nav">
        <Container className="d-flex align-items-center justify-content-between">
          <Link to="/" className="brand">
            <LogoMark size={32} />
            <span>{t("AI Sprint")}</span>
          </Link>
          <nav className="land-links d-none d-md-flex">
            <a href="#how">{t("How it works")}</a>
            <a href="#features">{t("Features")}</a>
            <a href="#story">{t("AI stories")}</a>
          </nav>
          <div className="d-flex align-items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
            {!isAuthenticated && (
              <Link to="/login" className="btn btn-ghost btn-sm d-none d-sm-inline-flex">
                {t("Sign in")}</Link>
            )}
            <Link to={cta.to} className="btn btn-gold btn-sm">
              {t(cta.label)}
            </Link>
          </div>
        </Container>
      </header>

      <section className="hero">
        <Container>
          <div className="row align-items-center g-5">
            <div className="col-12 col-lg-6">
              <span className="eyebrow">{t("AI-powered agile planning")}</span>
              <h1 className="hero-title">
                {t('Turn big ideas into')} <em>{t('sprint-ready work.')}</em></h1>
              <p className="hero-sub">
                {t("Describe your project goal and AI Sprint breaks it into user stories, acceptance criteria and a board your whole team can work from.")}</p>
              <div className="d-flex flex-wrap gap-2 mb-4">
                <Link to={cta.to} className="btn btn-gold btn-lg">
                  {t(cta.label)}
                </Link>
                <a href="#how" className="btn btn-ghost btn-lg">
                  {t("See how it works")}</a>
              </div>
              <ul className="trust">
                <li><CheckIcon width={14} height={14} /> {t("Powered by Gemini")}</li>
                <li><CheckIcon width={14} height={14} /> {t('Drag & drop board')}</li>
                <li><CheckIcon width={14} height={14} /> {t("Docker ready")}</li>
              </ul>
            </div>

            <div className="col-12 col-lg-6">
              <div className="mock" aria-hidden="true">
                <div className="mock-bar">
                  <span /><span /><span />
                  <em>{t("AI Sprint · Student Portal")}</em>
                </div>
                <div className="mock-board">
                  {COLUMNS.map((c) => (
                    <div key={c.name} className="mock-col">
                      <h4>{t(c.name)}</h4>
                      {c.cards.map(([pri, title, pts]) => (
                        <div key={title} className="mock-card">
                          <div className="d-flex justify-content-between mb-1">
                            <span className={`badge pri-badge pri-${pri.toLowerCase()}`}>{t(pri)}</span>
                            <span className="badge pts-badge">{t('{n} pts', { n: pts })}</span>
                          </div>
                          <p>{t(title)}</p>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mock-ai">
                  <SparkleIcon width={16} height={16} /> {t("12 tasks generated from your goal")}</div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="how" className="land-section">
        <Container>
          <div className="section-head">
            <span className="eyebrow">{t("How it works")}</span>
            <h2>{t("From idea to board in three steps")}</h2>
          </div>
          <div className="row g-4">
            {STEPS.map((s) => (
              <div key={s.n} className="col-12 col-md-4">
                <div className="card step-card h-100">
                  <span className="step-n">{s.n}</span>
                  <h3>{t(s.title)}</h3>
                  <p className="muted mb-0">{t(s.text)}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="features" className="land-section alt">
        <Container>
          <div className="section-head">
            <span className="eyebrow">{t("Features")}</span>
            <h2>{t("Everything a sprint needs")}</h2>
          </div>
          <div className="row g-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="col-12 col-sm-6 col-lg-4">
                <div className="card feature-card h-100">
                  <span className="feature-icon">{f.icon}</span>
                  <h3>{t(f.title)}</h3>
                  <p className="muted mb-0">{t(f.text)}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="story" className="land-section">
        <Container>
          <div className="row align-items-center g-5">
            <div className="col-12 col-lg-6">
              <span className="eyebrow">{t("Prompt engineering")}</span>
              <h2 className="mb-3">{t("Stories your team can actually build")}</h2>
              <p className="muted">
                {t("The prompt knows your project, your team roles and the tasks you already have. The result is specific, testable work instead of vague to-dos.")}</p>
              <ul className="check-list">
                <li><CheckIcon width={16} height={16} /> {t("“As a… I want… so that…” user stories")}</li>
                <li><CheckIcon width={16} height={16} /> {t("Three to four acceptance criteria per task")}</li>
                <li><CheckIcon width={16} height={16} /> {t("Priority, story points and labels")}</li>
                <li><CheckIcon width={16} height={16} /> {t("Rewrite or break down any task with one click")}</li>
              </ul>
            </div>
            <div className="col-12 col-lg-6">
              <div className="card story-sample">
                <div className="d-flex gap-2 mb-3">
                  <span className="badge pri-badge pri-high">{t("High")}</span>
                  <span className="badge pts-badge">{t("5 pts")}</span>
                  <span className="badge label-badge">{t("backend")}</span>
                </div>
                <h3>{t("Build the login endpoint")}</h3>
                <p className="story">{t("As a student, I want to sign in with my email and password so that I can see my grades.")}</p>
                <h4 className="detail-h">{t("Acceptance criteria")}</h4>
                <ul className="criteria">
                  <li>{t("A valid email and password return a signed token")}</li>
                  <li>{t("A wrong password returns a clear error")}</li>
                  <li>{t("Tokens expire after seven days")}</li>
                </ul>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="land-section">
        <Container>
          <div className="cta-card">
            <SparkleIcon width={26} height={26} />
            <h2>{t("Ready to plan your next sprint?")}</h2>
            <p>{t("Create an account, describe your goal, and have a full board in seconds.")}</p>
            <Link to={cta.to} className="btn btn-gold btn-lg">
              {t(cta.label)}
            </Link>
          </div>
        </Container>
      </section>

      <footer className="land-footer">
        <Container className="d-flex flex-wrap justify-content-between gap-2">
          <span className="brand">
            <LogoMark size={24} /> {t("AI Sprint")}</span>
          <span className="muted small">{t('Agile project management & task automator')} · React · TypeScript · Redux Toolkit · Node · MongoDB · Docker</span>
        </Container>
      </footer>
    </div>
  );
}
