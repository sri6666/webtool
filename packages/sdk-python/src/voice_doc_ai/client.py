import requests
from typing import Dict, Any, Optional, BinaryIO

class VoiceDocAIClient:
    def __init__(self, api_key: str, api_endpoint: str = "https://api.voicedocai.com"):
        self.api_key = api_key
        self.api_endpoint = api_endpoint

    def _headers(self) -> Dict[str, str]:
        return {
            "X-Api-Key": self.api_key,
            "Content-Type": "application/json"
        }

    def create_job(self, job_type: str, params: Dict[str, Any], input_file_id: Optional[str] = None) -> Dict[str, Any]:
        response = requests.post(
            f"{self.api_endpoint}/v1/jobs",
            json={"type": job_type, "params": params, "inputFileId": input_file_id},
            headers=self._headers()
        )
        response.raise_for_status()
        return response.json()

    def get_job(self, job_id: str) -> Dict[str, Any]:
        response = requests.get(
            f"{self.api_endpoint}/v1/jobs/{job_id}",
            headers=self._headers()
        )
        response.raise_for_status()
        return response.json()

    def upload_file(self, kind: str, file: BinaryIO, file_name: str) -> str:
        # Request presigned upload URL
        response = requests.post(
            f"{self.api_endpoint}/v1/files",
            json={"kind": kind, "fileName": file_name},
            headers=self._headers()
        )
        response.raise_for_status()
        data = response.json()

        # Upload file to S3
        upload_response = requests.put(
            data["uploadUrl"],
            data=file.read()
        )
        upload_response.raise_for_status()

        return data["fileId"]

    def download_file(self, file_id: str) -> str:
        response = requests.get(
            f"{self.api_endpoint}/v1/files/{file_id}",
            headers=self._headers()
        )
        response.raise_for_status()
        return response.json()["downloadUrl"]

    def synthesize_speech(self, text: str, voice_id: str = "Joanna", engine: str = "neural") -> str:
        response = requests.post(
            f"{self.api_endpoint}/v1/tts",
            json={"text": text, "voiceId": voice_id, "engine": engine},
            headers=self._headers()
        )
        response.raise_for_status()
        return response.json()["fileId"]

    def register_webhook(self, url: str) -> Dict[str, str]:
        response = requests.post(
            f"{self.api_endpoint}/v1/webhooks",
            json={"url": url},
            headers=self._headers()
        )
        response.raise_for_status()
        return response.json()
