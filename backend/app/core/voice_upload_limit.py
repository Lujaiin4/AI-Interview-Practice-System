"""Bound voice request bodies before multipart parsing can spool them to disk."""

import re

from starlette.responses import JSONResponse

from app.services.voice_service import MAX_AUDIO_BYTES

MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 64 * 1024
VOICE_PATH = re.compile(r"^/interview/\d+/voice-answer/?$")


class VoiceUploadLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or not VOICE_PATH.match(scope["path"]):
            await self.app(scope, receive, send)
            return

        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > MAX_MULTIPART_BYTES:
                await JSONResponse({"detail": "recording_too_large"}, status_code=413)(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        body = bytes(body)
        delivered = False

        async def limited_receive():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        await self.app(scope, limited_receive, send)
