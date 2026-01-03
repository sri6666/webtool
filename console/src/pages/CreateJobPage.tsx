import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileAudio, FileImage, FileText, Loader2 } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiService } from '../services/api';
import { useStore } from '../store/useStore';

type JobType = 'stt' | 'ocr' | 'tts';

export default function CreateJobPage() {
  const navigate = useNavigate();
  const addJob = useStore((state) => state.addJob);
  const [jobType, setJobType] = useState<JobType>('stt');
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [params, setParams] = useState({
    language: 'en-US',
    voiceId: 'Joanna',
    engine: 'neural',
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (jobType === 'tts') {
        // TTS doesn't need file upload
        const result = await apiService.synthesizeSpeech(text, {
          voiceId: params.voiceId,
          engine: params.engine,
        });
        const job = await apiService.createJob('tts', { text, ...params });
        return job;
      } else {
        if (!file) throw new Error('No file selected');

        // Request upload URL
        const kind = jobType === 'stt' ? 'audio' : jobType === 'ocr' ? 'pdf' : 'image';
        const { fileId, uploadUrl } = await apiService.requestFileUpload(kind, file.name);

        // Upload file to S3
        await apiService.uploadFile(uploadUrl, file);

        // Create job
        const job = await apiService.createJob(jobType, params, fileId);
        return job;
      }
    },
    onSuccess: (job) => {
      addJob(job);
      navigate(`/jobs/${job.id}`);
    },
  });

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const getAcceptedFormats = () => {
    switch (jobType) {
      case 'stt':
        return '.mp3,.wav,.m4a,.webm';
      case 'ocr':
        return '.pdf,.png,.jpg,.jpeg';
      case 'tts':
        return '';
      default:
        return '*';
    }
  };

  const getFileIcon = () => {
    switch (jobType) {
      case 'stt':
        return <FileAudio size={48} />;
      case 'ocr':
        return <FileImage size={48} />;
      case 'tts':
        return <FileText size={48} />;
    }
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">Create Job</h1>
      <p className="text-gray-600 mb-8">Upload a file or enter text to process</p>

      {/* Job Type Selection */}
      <div className="card mb-6">
        <label className="label">Job Type</label>
        <div className="grid grid-cols-3 gap-4">
          {[
            { value: 'stt', label: 'Speech-to-Text', icon: FileAudio },
            { value: 'ocr', label: 'OCR', icon: FileImage },
            { value: 'tts', label: 'Text-to-Speech', icon: FileText },
          ].map((type) => {
            const Icon = type.icon;
            return (
              <button
                key={type.value}
                onClick={() => setJobType(type.value as JobType)}
                className={`p-4 border-2 rounded-lg flex flex-col items-center gap-2 transition-colors ${
                  jobType === type.value
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <Icon size={32} className={jobType === type.value ? 'text-primary-600' : 'text-gray-400'} />
                <span className={`font-medium ${jobType === type.value ? 'text-primary-600' : 'text-gray-700'}`}>
                  {type.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* File Upload for STT/OCR */}
      {jobType !== 'tts' && (
        <div className="card mb-6">
          <label className="label">Upload File</label>
          <div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
              isDragging ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            {file ? (
              <div>
                <FileText size={48} className="mx-auto text-primary-500 mb-4" />
                <p className="font-medium mb-1">{file.name}</p>
                <p className="text-sm text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="btn btn-secondary mt-4"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                {getFileIcon()}
                <p className="mt-4 font-medium">Drop your file here or click to browse</p>
                <p className="text-sm text-gray-500 mt-2">
                  Accepted formats: {getAcceptedFormats().split(',').join(', ')}
                </p>
                <input
                  type="file"
                  accept={getAcceptedFormats()}
                  onChange={handleFileChange}
                  className="hidden"
                  id="file-input"
                />
                <label htmlFor="file-input" className="btn btn-primary mt-4 inline-block cursor-pointer">
                  <Upload size={20} className="inline mr-2" />
                  Choose File
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Text Input for TTS */}
      {jobType === 'tts' && (
        <div className="card mb-6">
          <label className="label">Text to Synthesize</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter the text you want to convert to speech..."
            className="input min-h-[200px] resize-y"
          />
          <p className="text-sm text-gray-500 mt-2">{text.length} characters</p>
        </div>
      )}

      {/* Parameters */}
      <div className="card mb-6">
        <label className="label">Parameters</label>
        <div className="space-y-4">
          {jobType === 'stt' && (
            <div>
              <label className="label text-sm">Language</label>
              <select
                value={params.language}
                onChange={(e) => setParams({ ...params, language: e.target.value })}
                className="input"
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="es-ES">Spanish</option>
                <option value="fr-FR">French</option>
                <option value="de-DE">German</option>
                <option value="hi-IN">Hindi</option>
              </select>
            </div>
          )}

          {jobType === 'tts' && (
            <>
              <div>
                <label className="label text-sm">Voice</label>
                <select
                  value={params.voiceId}
                  onChange={(e) => setParams({ ...params, voiceId: e.target.value })}
                  className="input"
                >
                  <option value="Joanna">Joanna (Female, US)</option>
                  <option value="Matthew">Matthew (Male, US)</option>
                  <option value="Amy">Amy (Female, UK)</option>
                  <option value="Brian">Brian (Male, UK)</option>
                </select>
              </div>
              <div>
                <label className="label text-sm">Engine</label>
                <select
                  value={params.engine}
                  onChange={(e) => setParams({ ...params, engine: e.target.value })}
                  className="input"
                >
                  <option value="neural">Neural (High Quality)</option>
                  <option value="standard">Standard</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex gap-4">
        <button
          onClick={() => navigate('/')}
          className="btn btn-secondary"
        >
          Cancel
        </button>
        <button
          onClick={() => uploadMutation.mutate()}
          disabled={uploadMutation.isPending || (jobType !== 'tts' && !file) || (jobType === 'tts' && !text)}
          className="btn btn-primary flex-1 flex items-center justify-center gap-2"
        >
          {uploadMutation.isPending ? (
            <>
              <Loader2 size={20} className="animate-spin" />
              Creating Job...
            </>
          ) : (
            'Create Job'
          )}
        </button>
      </div>

      {uploadMutation.isError && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          Error: {(uploadMutation.error as Error).message}
        </div>
      )}
    </div>
  );
}
