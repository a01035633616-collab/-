import asyncio, ssl, os, sys
import edge_tts, edge_tts.communicate as c
c._SSL_CTX = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
async def main(text, out, voice="ko-KR-InJoonNeural", rate="+15%", pitch="-2Hz"):
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, proxy=os.environ.get("HTTPS_PROXY"))
    await com.save(out)
asyncio.run(main(sys.argv[1], sys.argv[2], *sys.argv[3:]))
