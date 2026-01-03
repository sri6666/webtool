# Voice & Document AI - Web Console

Interactive web console for managing AI processing jobs (STT, OCR, TTS).

## Features

- 🎤 **Speech-to-Text** - Upload audio files, view transcripts
- 📄 **OCR** - Process PDFs and images, extract tables to CSV
- 🔊 **Text-to-Speech** - Synthesize speech from text
- 📊 **Job Dashboard** - Real-time job status monitoring
- 🔐 **API Key Authentication** - Secure access management
- 📈 **Usage Stats** - Track your API usage

## Tech Stack

- **React 18** with TypeScript
- **Vite** for fast builds
- **TailwindCSS** for styling
- **React Router** for navigation
- **TanStack Query** for data fetching
- **Zustand** for state management
- **Lucide React** for icons

## Development

### Prerequisites

- Node.js 20+
- npm 10+

### Setup

```bash
# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Start dev server
npm run dev
```

Visit http://localhost:3000

### Build for Production

```bash
npm run build
```

Output will be in `dist/` directory.

## Deployment

The console is automatically deployed to CloudFront + S3 when you deploy the infrastructure:

```bash
cd ../infra
npm run deploy
```

The CloudFront URL will be output after deployment.

## Environment Variables

- `VITE_API_URL` - Backend API endpoint (default: https://api.voicedocai.com)

## Usage

1. **Login** - Enter your API key (get one at https://voicedocai.com)
2. **Create Job** - Choose STT/OCR/TTS, upload file or enter text
3. **Monitor** - View real-time job status on dashboard
4. **Download Results** - Get transcripts, extracted text, or audio files

## Components

- **Layout** - Sidebar navigation
- **LoginPage** - API key authentication
- **DashboardPage** - Job list and stats
- **CreateJobPage** - File upload and job creation
- **JobDetailsPage** - Results viewer
- **SettingsPage** - API key and usage management

## API Integration

All API calls go through `src/services/api.ts`:

- File upload (presigned S3 URLs)
- Job creation and monitoring
- Result retrieval
- TTS synthesis

## State Management

Using Zustand for global state:

- Authentication status
- API key storage
- Job list cache
- Selected job

## License

MIT
