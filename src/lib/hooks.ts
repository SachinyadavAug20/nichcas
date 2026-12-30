import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title === 'NIHCAS' ? 'NIHCAS — Turn any SVG into 3D in one click' : `${title} · NIHCAS`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
