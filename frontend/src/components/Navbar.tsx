import { useEffect, useState } from 'react';
import { Container, Nav, Navbar as BsNavbar } from 'react-bootstrap';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';
import { FolderIcon, GridIcon, LogoMark, LogoutIcon, UsersIcon } from './Icons';
import LanguageToggle from './LanguageToggle';
import ThemeToggle from './ThemeToggle';

import { t } from '../i18n';
// Navbar من Bootstrap (بتتحول لقائمة منسدلة على الموبايل)
//
// ملاحظة مهمة: Nav.Link من غير eventKey، والقائمة بتتقفل يدوياً لما الصفحة تتغير.
// السبب: react-bootstrap بيحتفظ بآخر Link اتداس عليه كـ "active" جوه الـ Nav نفسه،
// فلما تتنقل بطريقة تانية (لوجو، زرار جوه الصفحة) كان بيظهر لينكين متظللين مع بعض.
export default function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => setExpanded(false), [pathname]);

  return (
    <BsNavbar expand="md" sticky="top" expanded={expanded} onToggle={setExpanded} className="app-navbar">
      <Container>
        {/* اللوجو بيرجّع للصفحة الرئيسية (Landing)، والـ Dashboard ليها لينك لوحدها */}
        <BsNavbar.Brand as={Link} to="/" className="brand" aria-label={t("AI Sprint home page")} title={t("Back to the home page")}>
          <LogoMark size={32} />
          <span>{t("AI Sprint")}</span>
        </BsNavbar.Brand>
        <BsNavbar.Toggle aria-controls="main-nav" />
        <BsNavbar.Collapse id="main-nav">
          <Nav className="me-auto mt-2 mt-md-0" as="nav" aria-label={t("Main")}>
            <Nav.Link as={NavLink} to="/app" end>
              <GridIcon /> {t("Dashboard")}</Nav.Link>
            <Nav.Link as={NavLink} to="/app/projects">
              <FolderIcon /> {t("Projects")}</Nav.Link>
            <Nav.Link as={NavLink} to="/app/team">
              <UsersIcon /> {t("Team")}</Nav.Link>
          </Nav>
          <div className="nav-user d-flex align-items-center gap-2 mt-3 mt-md-0">
            <LanguageToggle />
            <ThemeToggle />
            {user && (
              <NavLink to="/app/profile" className="user-chip" title={t("Open your profile")} aria-label={t("Open your profile")}>
                <span className="avatar">{initials(user.name)}</span>
                <span className="user-name">{user.name}</span>
              </NavLink>
            )}
            <button className="btn btn-ghost btn-sm" onClick={logout}>
              <LogoutIcon /> {t("Logout")}</button>
          </div>
        </BsNavbar.Collapse>
      </Container>
    </BsNavbar>
  );
}
