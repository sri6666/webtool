import { useState } from 'react';
import { Key, Copy, CheckCircle } from 'lucide-react';
import { useStore } from '../store/useStore';

export default function SettingsPage() {
  const apiKey = useStore((state) => state.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (apiKey) {
      navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">Settings</h1>
      <p className="text-gray-600 mb-8">Manage your account and API settings</p>

      {/* API Key Section */}
      <div className="card mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Key size={24} className="text-primary-500" />
          <h2 className="text-xl font-semibold">API Key</h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label">Your API Key</label>
            <div className="flex gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey || ''}
                readOnly
                className="input font-mono"
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="btn btn-secondary px-4"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
              <button
                onClick={handleCopy}
                className="btn btn-secondary px-4 flex items-center gap-2"
              >
                {copied ? (
                  <>
                    <CheckCircle size={16} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={16} />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-sm text-gray-500 mt-2">
              Keep your API key secure. Don't share it publicly.
            </p>
          </div>
        </div>
      </div>

      {/* Usage Section */}
      <div className="card mb-6">
        <h2 className="text-xl font-semibold mb-4">Usage Stats</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">STT Minutes</p>
            <p className="text-2xl font-bold">0 / 200</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500" style={{ width: '0%' }}></div>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">OCR Pages</p>
            <p className="text-2xl font-bold">0 / 100</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500" style={{ width: '0%' }}></div>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">TTS Characters</p>
            <p className="text-2xl font-bold">0 / 200k</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500" style={{ width: '0%' }}></div>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Summary Jobs</p>
            <p className="text-2xl font-bold">0 / 20</p>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500" style={{ width: '0%' }}></div>
            </div>
          </div>
        </div>
        <p className="text-sm text-gray-500 mt-4">
          Usage resets monthly. Current plan: <span className="font-medium">Starter ($19/month)</span>
        </p>
      </div>

      {/* Account Section */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Account</h2>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-2">Plan</p>
            <div className="flex justify-between items-center p-4 border border-gray-200 rounded-lg">
              <div>
                <p className="font-medium">Starter Plan</p>
                <p className="text-sm text-gray-500">$19/month</p>
              </div>
              <a href="https://voicedocai.com/pricing" className="btn btn-outline">
                Upgrade
              </a>
            </div>
          </div>

          <div>
            <p className="text-sm text-gray-600 mb-2">Billing</p>
            <div className="flex justify-between items-center p-4 border border-gray-200 rounded-lg">
              <p className="text-sm">Manage your billing and payment methods</p>
              <a href="https://voicedocai.com/billing" className="btn btn-outline">
                Manage Billing
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
