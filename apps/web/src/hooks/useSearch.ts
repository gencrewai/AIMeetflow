import { useQuery } from '@tanstack/react-query';
import type { SearchRequest, SearchResponse, SearchType } from '@meetflow/shared-types';
import { api, type ApiError } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

interface UseSearchOptions {
  q: string;
  type?: SearchType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export function useSearch(options: UseSearchOptions) {
  const { q, type = 'all', from, to, page = 1, limit = 20 } = options;

  return useQuery<SearchResponse, ApiError>({
    queryKey: queryKeys.search(q, type, from, to, page, limit),
    queryFn: () =>
      api.search.query({
        q,
        type,
        from,
        to,
        page,
        limit,
      } as SearchRequest),
    enabled: q.trim().length > 0,
    placeholderData: (prev) => prev,
  });
}
