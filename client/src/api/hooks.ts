import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useRef } from 'react';
import { useToast } from '../components/Toast';
import { api, ApiError } from './client';
import type { Category, CurrentUser } from './types';

/** Ключ запиту збігається з адресою, тому кеш легко оновити за префіксом. */
export function useApi<T>(path: string, options: { enabled?: boolean } = {}) {
  return useQuery<T, ApiError>({
    queryKey: path.split(/[/?]/).filter(Boolean),
    queryFn: () => api.get<T>(path),
    ...options,
  });
}

export function useMe() {
  const { data, isPending } = useApi<{ user: CurrentUser | null }>('/auth/me');
  return { user: data?.user ?? null, isPending };
}

export function useCategories(): Category[] {
  return useApi<Category[]>('/categories').data ?? [];
}

interface ActionOptions<Result, Input> {
  /** Що перезавантажити після успіху. */
  refresh?: QueryKey[];
  success?: string;
  onSuccess?: (result: Result, input: Input) => void;
}

/**
 * Зміна даних: показує помилку або підтвердження й оновлює пов'язані запити.
 * Повторне натискання з тими самими даними ігнорується, доки перша дія не завершиться.
 */
export function useAction<Input = void, Result = void>(
  run: (input: Input) => Promise<Result>,
  { refresh = [], success, onSuccess }: ActionOptions<Result, Input> = {},
) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const inFlight = useRef(new Set<string>());
  const mutation = useMutation<Result, ApiError, Input>({
    mutationFn: async (input) => {
      try {
        return await run(input);
      } finally {
        inFlight.current.delete(keyOf(input));
      }
    },
    onSuccess: async (result, input) => {
      onSuccess?.(result, input);
      if (success) toast(success);
      await Promise.all(refresh.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
    onError: (error) => toast(error.message, 'error'),
  });
  const mutate = (input: Input): void => {
    if (inFlight.current.has(keyOf(input))) return;
    inFlight.current.add(keyOf(input));
    mutation.mutate(input);
  };
  return { mutate, isPending: mutation.isPending, isError: mutation.isError, error: mutation.error };
}

function keyOf(input: unknown): string {
  return JSON.stringify(input) ?? '';
}
