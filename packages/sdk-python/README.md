# Voice & Document AI Python SDK

Python client library for Voice & Document AI platform.

## Installation

```bash
pip install voice-doc-ai
```

## Usage

```python
from voice_doc_ai import VoiceDocAIClient

client = VoiceDocAIClient(api_key="your-api-key")

# Create OCR job
job = client.create_job("ocr", params={}, input_file_id="file-id")

# Get job status
status = client.get_job(job["id"])

# Upload file
file_id = client.upload_file("audio", open("audio.mp3", "rb"), "audio.mp3")

# Synthesize speech
file_id = client.synthesize_speech("Hello, world!")
```
