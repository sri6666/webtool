import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, FileText, Clock, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { apiService } from '../services/api';
import { formatDistanceToNow } from 'date-fns';

export default function JobDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: job, isLoading, refetch } = useQuery({
    queryKey: ['job', id],
    queryFn: () => apiService.getJob(id!),
    enabled: !!id,
    refetchInterval: (data) => {
      // Only poll if job is not finished
      return data?.status === 'running' || data?.status === 'queued' ? 3000 : false;
    },
  });

  const handleDownload = async (fileId: string, filename: string) => {
    const { downloadUrl } = await apiService.requestFileDownload(fileId);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    link.click();
  };

  const getStatusIcon = () => {
    if (!job) return null;
    switch (job.status) {
      case 'queued':
        return <Clock className="text-yellow-500" size={32} />;
      case 'running':
        return <RefreshCw className="text-blue-500 animate-spin" size={32} />;
      case 'succeeded':
        return <CheckCircle2 className="text-green-500" size={32} />;
      case 'failed':
        return <XCircle className="text-red-500" size={32} />;
    }
  };

  const getJobTypeLabel = () => {
    if (!job) return '';
    switch (job.type) {
      case 'stt':
        return 'Speech-to-Text';
      case 'ocr':
        return 'OCR';
      case 'tts':
        return 'Text-to-Speech';
    }
  };

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent"></div>
        <p className="mt-4 text-gray-600">Loading job details...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Job not found</p>
        <button onClick={() => navigate('/')} className="btn btn-primary mt-4">
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft size={20} />
        Back to Dashboard
      </button>

      <div className="card mb-6">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            {getStatusIcon()}
            <div>
              <h1 className="text-2xl font-bold">{getJobTypeLabel()}</h1>
              <p className="text-gray-600">
                Created {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
              </p>
            </div>
          </div>

          <span
            className={`px-4 py-2 rounded-full font-medium ${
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
        </div>

        {/* Job Info */}
        <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm text-gray-600">Job ID</p>
            <p className="font-mono text-sm">{job.id}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Type</p>
            <p className="font-medium">{getJobTypeLabel()}</p>
          </div>
          {job.params && Object.keys(job.params).length > 0 && (
            <div className="col-span-2">
              <p className="text-sm text-gray-600 mb-2">Parameters</p>
              <pre className="text-sm bg-white p-3 rounded border border-gray-200 overflow-x-auto">
                {JSON.stringify(job.params, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Error Message */}
        {job.status === 'failed' && job.error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-6">
            <p className="font-medium text-red-900 mb-1">Error</p>
            <p className="text-red-700">{job.error}</p>
          </div>
        )}

        {/* Results */}
        {job.status === 'succeeded' && job.result && (
          <div>
            <h2 className="text-xl font-semibold mb-4">Results</h2>

            {/* STT Results */}
            {job.type === 'stt' && job.result.transcript && (
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between items-center mb-3">
                  <p className="font-medium">Transcript</p>
                  <button
                    onClick={() => navigator.clipboard.writeText(job.result.transcript!)}
                    className="btn btn-secondary btn-sm"
                  >
                    Copy
                  </button>
                </div>
                <p className="whitespace-pre-wrap">{job.result.transcript}</p>
              </div>
            )}

            {/* OCR Results */}
            {job.type === 'ocr' && (
              <div className="space-y-4">
                {job.result.textUrl && (
                  <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-gray-400" />
                      <div>
                        <p className="font-medium">Extracted Text</p>
                        <p className="text-sm text-gray-500">Full text document</p>
                      </div>
                    </div>
                    <button className="btn btn-primary flex items-center gap-2">
                      <Download size={16} />
                      Download
                    </button>
                  </div>
                )}

                {job.result.tableUrls && job.result.tableUrls.length > 0 && (
                  <div>
                    <p className="font-medium mb-3">Extracted Tables ({job.result.tableUrls.length})</p>
                    <div className="space-y-2">
                      {job.result.tableUrls.map((url, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <FileText size={24} className="text-gray-400" />
                            <p className="font-medium">Table {index + 1}.csv</p>
                          </div>
                          <button className="btn btn-primary flex items-center gap-2">
                            <Download size={16} />
                            Download
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {job.result.summary && (
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <p className="font-medium mb-3">AI Summary</p>
                    <p className="whitespace-pre-wrap">{job.result.summary}</p>
                  </div>
                )}
              </div>
            )}

            {/* TTS Results */}
            {job.type === 'tts' && (
              <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <FileText size={24} className="text-gray-400" />
                  <div>
                    <p className="font-medium">Synthesized Audio</p>
                    <p className="text-sm text-gray-500">MP3 format</p>
                  </div>
                </div>
                <button className="btn btn-primary flex items-center gap-2">
                  <Download size={16} />
                  Download
                </button>
              </div>
            )}
          </div>
        )}

        {/* Refresh Button for Pending Jobs */}
        {(job.status === 'queued' || job.status === 'running') && (
          <button onClick={() => refetch()} className="btn btn-secondary w-full mt-6 flex items-center justify-center gap-2">
            <RefreshCw size={20} />
            Refresh Status
          </button>
        )}
      </div>
    </div>
  );
}
