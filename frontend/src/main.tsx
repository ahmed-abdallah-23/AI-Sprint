import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/outfit';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/cairo';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { applyDocumentLang, LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { getLang } from './i18n';
import { applyBootstrap } from './i18n/bootstrapCss';
import { store } from './store';
import './styles/theme.css';
import './styles/auth.css';
import './styles/landing.css';

// نحمّل Bootstrap بالاتجاه الصح (LTR أو RTL) قبل أول رسم عشان ما يحصلش وميض
async function start() {
  const lang = getLang();
  applyDocumentLang(lang);
  await applyBootstrap(lang);

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Provider store={store}>
        <BrowserRouter>
          <LanguageProvider>
            <ThemeProvider>
              <AuthProvider>
                <ToastProvider>
                  <App />
                </ToastProvider>
              </AuthProvider>
            </ThemeProvider>
          </LanguageProvider>
        </BrowserRouter>
      </Provider>
    </StrictMode>,
  );
}

void start();
