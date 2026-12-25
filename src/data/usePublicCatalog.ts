import { useCallback, useEffect, useState } from 'react';
import { loadCatalog, type LoadedCatalog } from '../catalog';
import { catalogBackend, type CatalogBackend } from './backend';

export type PublicCatalogState =
  | { status: 'loading'; catalog: LoadedCatalog; errorMessage: null }
  | { status: 'ready'; catalog: LoadedCatalog; errorMessage: null }
  | { status: 'error'; catalog: LoadedCatalog; errorMessage: string };

const EMPTY_CATALOG: LoadedCatalog = loadCatalog({ subjects: [] });

export async function loadPublicCatalogSnapshot(
  backend: CatalogBackend,
): Promise<PublicCatalogState> {
  try {
    const catalog = await backend.fetchPublicCatalog();
    return { status: 'ready', catalog, errorMessage: null };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Une erreur inattendue est survenue lors du chargement du catalogue.';
    return { status: 'error', catalog: EMPTY_CATALOG, errorMessage: message };
  }
}

export function usePublicCatalog(backend: CatalogBackend = catalogBackend) {
  const [state, setState] = useState<PublicCatalogState>({
    status: 'loading',
    catalog: EMPTY_CATALOG,
    errorMessage: null,
  });

  const reload = useCallback(async () => {
    setState((prev) => ({
      status: 'loading',
      catalog: prev.catalog,
      errorMessage: null,
    }));
    const next = await loadPublicCatalogSnapshot(backend);
    setState(next);
  }, [backend]);

  useEffect(() => {
    let active = true;
    loadPublicCatalogSnapshot(backend).then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [backend]);

  return {
    ...state,
    reload,
  };
}
