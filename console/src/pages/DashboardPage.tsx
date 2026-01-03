import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { FileText, Clock, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import type { Job } from '../types';
import { formatDistanceToNow } from 'date-fns';

export default function DashboardPage() {
  const navigate = useNavigate();
  const setJobs = useStore((state) => state.setJobs);

  const { data: jobs, isLoading } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => apiService.listJobs(),
    refetchInterval: 5000, // Poll every 5 seconds
  });

  useEffect(() => {
    if (jobs) {
      setJobs(jobs);
    }
  }, [jobs, setJobs]);

  const getStatusIcon = (status: Job['status']) => {
    switch (status) {
      case 'queued':
        return <Clock className="text-yellow-500" size={20} />;
      case 'running':
        return <Clock className="text-blue-500 animate-spin" size={20} />;
      case 'succeeded':
        return <CheckCircle2 className="text-green-500" size={20} />;
      case 'failed':
        return <XCircle className="text-red-500" size={20} />;
    }
  };

  const getJobTypeLabel = (type: Job['type']) => {
    switch (type) {
      case 'stt':
        return 'Speech-to-Text';
      case 'ocr':
        return 'OCR';
      case 'tts':
        return 'Text-to-Speech';
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Dashboard</h1>
          <p className="text-gray-600">Manage your AI processing jobs</p>
        </div>
        <button
          onClick={() => navigate('/create')}
          className="btn btn-primary flex items-center gap-2"
        >
          <FileText size={20} />
          Create Job
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        {[
          { label: 'Total Jobs', value: jobs?.length || 0, color: 'blue' },
          {
            label: 'Running',
            value: jobs?.filter((j) => j.status === 'running').length || 0,
            color: 'yellow',
          },
          {
            label: 'Completed',
            value: jobs?.filter((j) => j.status === 'succeeded').length || 0,
            color: 'green',
          },
          {
            label: 'Failed',
            value: jobs?.filter((j) => j.status === 'failed').length || 0,
            color: 'red',
          },
        ].map((stat) => (
          <div key={stat.label} className="card">
            <p className="text-sm text-gray-600 mb-1">{stat.label}</p>
            <p className="text-3xl font-bold">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Jobs List */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Recent Jobs</h2>

        {isLoading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent"></div>
            <p className="mt-2 text-gray-600">Loading jobs...</p>
          </div>
        ) : jobs && jobs.length > 0 ? (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => navigate(`/jobs/${job.id}`)}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-4">
                  {getStatusIcon(job.status)}
                  <div>
                    <p className="font-medium">{getJobTypeLabel(job.type)}</p>
                    <p className="text-sm text-gray-500">
                      Created {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium ${
                      job.status === 'succeeded'
                        ? 'bg-green-100 text-green-700'
                        : job.status === 'failed'
                        ? 'bg-red-100 text-red-700'
                        : job.status === 'running'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    {job.status}
                  </span>
                  <ArrowRight size={20} className="text-gray-400" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-600 mb-4">No jobs yet</p>
            <button onClick={() => navigate('/create')} className="btn btn-primary">
              Create Your First Job
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
