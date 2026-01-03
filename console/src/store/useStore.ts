import { create } from 'zustand';
import type { Job } from '../types';

interface AppState {
  isAuthenticated: boolean;
  apiKey: string | null;
  jobs: Job[];
  selectedJob: Job | null;
  setApiKey: (key: string) => void;
  clearApiKey: () => void;
  setJobs: (jobs: Job[]) => void;
  addJob: (job: Job) => void;
  updateJob: (jobId: string, updates: Partial<Job>) => void;
  selectJob: (job: Job | null) => void;
}

export const useStore = create<AppState>((set) => ({
  isAuthenticated: !!localStorage.getItem('apiKey'),
  apiKey: localStorage.getItem('apiKey'),
  jobs: [],
  selectedJob: null,

  setApiKey: (key: string) => {
    set({ isAuthenticated: true, apiKey: key });
  },

  clearApiKey: () => {
    set({ isAuthenticated: false, apiKey: null, jobs: [], selectedJob: null });
  },

  setJobs: (jobs: Job[]) => {
    set({ jobs });
  },

  addJob: (job: Job) => {
    set((state) => ({ jobs: [job, ...state.jobs] }));
  },

  updateJob: (jobId: string, updates: Partial<Job>) => {
    set((state) => ({
      jobs: state.jobs.map((j) => (j.id === jobId ? { ...j, ...updates } : j)),
      selectedJob:
        state.selectedJob?.id === jobId ? { ...state.selectedJob, ...updates } : state.selectedJob,
    }));
  },

  selectJob: (job: Job | null) => {
    set({ selectedJob: job });
  },
}));
