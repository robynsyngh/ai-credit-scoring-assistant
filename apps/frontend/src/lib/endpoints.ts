import type {
  Applicant,
  ApplicantInput,
  Assessment,
  AssessmentDetail,
  AskQuestionInput,
  AskQuestionResult,
  FairnessReport,
  LoginInput,
  LoginResponse,
  SimulationInput,
  SimulationResult,
} from '@credit-scoring/shared-types';
import { api } from './api';

export const authApi = {
  login: async (input: LoginInput): Promise<LoginResponse> => {
    const { data } = await api.post<LoginResponse>('/auth/login', input);
    return data;
  },
};

export const applicantsApi = {
  list: async (): Promise<Applicant[]> => {
    const { data } = await api.get<Applicant[]>('/applicants');
    return data;
  },
  get: async (id: number): Promise<Applicant> => {
    const { data } = await api.get<Applicant>(`/applicants/${id}`);
    return data;
  },
  create: async (input: ApplicantInput): Promise<Applicant> => {
    const { data } = await api.post<Applicant>('/applicants', input);
    return data;
  },
};

export const assessmentsApi = {
  list: async (): Promise<Assessment[]> => {
    const { data } = await api.get<Assessment[]>('/assessments');
    return data;
  },
  fairness: async (): Promise<FairnessReport> => {
    const { data } = await api.get<FairnessReport>('/assessments/fairness');
    return data;
  },
  get: async (id: number): Promise<AssessmentDetail> => {
    const { data } = await api.get<AssessmentDetail>(`/assessments/${id}`);
    return data;
  },
  create: async (applicantId: number): Promise<AssessmentDetail> => {
    const { data } = await api.post<AssessmentDetail>(
      `/assessments/${applicantId}`,
    );
    return data;
  },
  ask: async (
    id: number,
    input: AskQuestionInput,
  ): Promise<AskQuestionResult> => {
    const { data } = await api.post<AskQuestionResult>(
      `/assessments/${id}/ask`,
      input,
    );
    return data;
  },
  simulate: async (
    applicantId: number,
    input: SimulationInput,
    signal?: AbortSignal,
  ): Promise<SimulationResult> => {
    const { data } = await api.post<SimulationResult>(
      `/assessments/${applicantId}/simulate`,
      input,
      { signal },
    );
    return data;
  },
  reportUrl: (id: number): string => `/assessments/${id}/report`,
};
