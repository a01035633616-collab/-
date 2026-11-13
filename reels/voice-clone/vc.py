"""Voice conversion: make TTS narration sound like the user's own recorded voice (OpenVoice V2 tone color converter, MIT)."""
import sys, types
sys.path.insert(0, "/opt/vc/OpenVoice")
txt = types.ModuleType("openvoice.text"); txt.text_to_sequence = None
sys.modules["openvoice.text"] = txt
import torch
from openvoice.api import ToneColorConverter, OpenVoiceBaseClass

class TC(ToneColorConverter):
    def __init__(self, cfg, device="cpu"):
        OpenVoiceBaseClass.__init__(self, cfg, device=device)
        self.watermark_model = None
        self.version = getattr(self.hps, "_version_", "v1")

CK = "/opt/vc/ckpt/converter"
_c = None
def conv():
    global _c
    if _c is None:
        _c = TC(f"{CK}/config.json", device="cpu")
        _c.load_ckpt(f"{CK}/checkpoint.pth")
    return _c

def se(paths, save=None):
    return conv().extract_se(paths if isinstance(paths, list) else [paths], se_save_path=save)

def convert(src, tgt_se, out, tau=0.3, src_se=None):
    c = conv()
    if src_se is None: src_se = se(src)
    c.convert(audio_src_path=src, src_se=src_se, tgt_se=tgt_se, output_path=out, tau=tau)
