import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Key } from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiService } from '../services/api';

export default function LoginPage() {
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const setStoreApiKey = useStore((state) => state.setApiKey);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!apiKey.trim()) {
      setError('Please enter your API key');
      return;
    }

    try {
      // Set API key and test it
      apiService.setApiKey(apiKey);
      await apiService.listJobs(); // Test the key

      // Success - save to store and navigate
      setStoreApiKey(apiKey);
      navigate('/');
    } catch (err) {
      setError('Invalid API key. Please check and try again.');
      apiService.clearApiKey();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-gray-100">
      <div className="max-w-md w-full mx-4">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-500 rounded-lg flex items-center justify-center mx-auto mb-4">
            <Key className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold mb-2">Voice & Document AI</h1>
          <p className="text-gray-600">Enter your API key to continue</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="apiKey" className="label">
                API Key
              </label>
              <input
                id="apiKey"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter your API key"
                className="input"
                autoFocus
              />
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary w-full">
              Login
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-200 text-center text-sm text-gray-600">
            <p>Don't have an API key?</p>
            <a
              href="https://voicedocai.com/signup"
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Sign up for free
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
