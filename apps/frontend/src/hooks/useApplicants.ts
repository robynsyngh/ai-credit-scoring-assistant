import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ApplicantInput } from '@credit-scoring/shared-types';
import { applicantsApi } from '../lib/endpoints';
import { useUserId } from './useUserId';

export function useApplicants() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['applicants', userId],
    queryFn: applicantsApi.list,
  });
}

export function useApplicant(id: number) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['applicant', userId, id],
    queryFn: () => applicantsApi.get(id),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useCreateApplicant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ApplicantInput) => applicantsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applicants'] });
    },
  });
}
