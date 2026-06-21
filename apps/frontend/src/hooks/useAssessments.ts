import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { AskQuestionInput, SimulationInput } from '@credit-scoring/shared-types';
import { assessmentsApi } from '../lib/endpoints';
import { useUserId } from './useUserId';

export function useAssessments() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['assessments', userId],
    queryFn: assessmentsApi.list,
  });
}

export function useFairness() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['fairness', userId],
    queryFn: assessmentsApi.fairness,
  });
}

export function useAssessment(id: number) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['assessment', userId, id],
    queryFn: () => assessmentsApi.get(id),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useRunAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (applicantId: number) => assessmentsApi.create(applicantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      queryClient.invalidateQueries({ queryKey: ['fairness'] });
    },
  });
}

export function useAskQuestion(assessmentId: number) {
  return useMutation({
    mutationFn: (input: AskQuestionInput) =>
      assessmentsApi.ask(assessmentId, input),
  });
}

export function useSimulate(applicantId: number) {
  return useMutation({
    mutationFn: (input: SimulationInput) =>
      assessmentsApi.simulate(applicantId, input),
  });
}
