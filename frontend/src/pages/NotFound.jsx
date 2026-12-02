import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function NotFound() {
  useDocumentTitle('Page introuvable');
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-primary">Erreur 404</p>
      <h1 className="mt-4 text-5xl font-extrabold tracking-tight text-white sm:text-7xl">Page introuvable</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
        La page que vous cherchez n’existe pas ou a été déplacée. Revenez à l’accueil ou explorez les parkings.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="btn-primary text-xs"><Home size={15} /> Accueil</Link>
        <Link to="/parkings" className="btn-secondary text-xs"><Compass size={15} /> Explorer les parkings</Link>
      </div>
    </div>
  );
}
