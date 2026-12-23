import bpy as b
from pathlib import Path
root=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.resolution_x=640;s.render.resolution_y=360;s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
seq=s.sequence_editor_create()
frames=sorted((root/'work/haze').glob('*.png'))
assert len(frames)==192
strip=seq.strips.new_image('Mist',str(frames[0]),channel=1,frame_start=1)
for f in frames[1:]:strip.elements.append(f.name)
s.frame_start=1;s.frame_end=192;s.render.fps=24
s.render.image_settings.media_type='VIDEO'
s.render.image_settings.file_format='FFMPEG'
s.render.ffmpeg.format='MPEG4'
s.render.ffmpeg.codec='H264'
s.render.ffmpeg.audio_codec='NONE'
s.render.ffmpeg.constant_rate_factor='HIGH'
s.render.filepath=str(root/'public/media/veil.mp4')
b.ops.render.render(animation=True)
