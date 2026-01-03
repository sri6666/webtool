import asyncio
import json
import websockets
from typing import Callable, Optional

class RealtimeSession:
    def __init__(self, ws_endpoint: str = "wss://stream.voicedocai.com", api_key: str = ""):
        self.ws_endpoint = ws_endpoint
        self.api_key = api_key
        self.ws = None
        self.handlers = {}

    async def connect(self, language: str = "en-US", sample_rate: int = 16000):
        url = f"{self.ws_endpoint}?api_key={self.api_key}"
        self.ws = await websockets.connect(url)

        # Send start message
        await self.ws.send(json.dumps({
            "type": "start",
            "language": language,
            "sampleRate": sample_rate
        }))

        # Start receiving messages
        asyncio.create_task(self._receive_messages())

    async def _receive_messages(self):
        if not self.ws:
            return

        async for message in self.ws:
            data = json.loads(message)
            event_type = data.get("type")
            if event_type in self.handlers:
                for handler in self.handlers[event_type]:
                    handler(data)

    def on(self, event: str, handler: Callable):
        if event not in self.handlers:
            self.handlers[event] = []
        self.handlers[event].append(handler)

    async def send_audio(self, audio_data: bytes):
        if self.ws:
            await self.ws.send(audio_data)

    async def stop(self):
        if self.ws:
            await self.ws.send(json.dumps({"type": "stop"}))

    async def close(self):
        if self.ws:
            await self.ws.close()
