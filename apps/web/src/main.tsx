import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import './styles.css';
import { Registration } from './Registration';

const registration = ['/', '/register'].includes(window.location.pathname);
document.title = registration ? 'Create account · EventVerse' : 'Page unavailable · EventVerse';
createRoot(document.getElementById('root')!).render(
  registration ? <Registration /> : <main className="p-8"><h1>Page unavailable</h1></main>,
);
