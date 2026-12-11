import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { pageNames } from './navigation';
import { getMatchedPage } from './route-paths';

// Keep the browser tab and assistive technology informed of the current route.
export function RouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `${pageNames[getMatchedPage(pathname)]} | Mini CRM`;
  }, [pathname]);

  return null;
}
