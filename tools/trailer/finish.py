"""Finish The World Above in 4K AVC with the original stereo score. The game renders each plate in sRGB."""
import os
import sys
import wave
from pathlib import Path
from subprocess import Popen,run
from time import monotonic,sleep

out=Path(os.getenv('OUT','../private/trailer'))
master=Path(os.getenv('MOVIE','../Deliverables/The-World-Above.mp4'))
master.parent.mkdir(exist_ok=True,parents=True)
temp=master.with_suffix('.unverified.mp4')
picture=out/'extended-picture.mp4'
# This is the exact edit list. Each in and out point is inclusive at 30 fps.
timeline=[
    ('wide',0,299),
    ('extended/home',0,299),
    ('wide',300,374),
    ('extended/landmarks',0,299),
    ('extended/quay',0,299),
    ('extended/works',0,299),
    ('extended/transit',0,299),
    ('extended/skies',0,74),   # Sunset over the water
    ('wide',450,524),          # The landing at blue hour
    ('extended/skies',75,299),
    ('wide',375,449),
    ('wide',525,659)
]
assert sum(b-a+1 for _,a,b in timeline)==2460
def mux():
    soundtrack=Path(os.getenv('SCORE',out/'score.wav'))
    with wave.open(str(soundtrack)) as music:
        assert music.getframerate()==48000 and music.getnchannels()==2 and music.getnframes()==82*48000
    run(['ffmpeg','-loglevel','error','-y','-i',str(picture),'-i',str(soundtrack),
         '-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','320k','-ar','48000',
         '-movflags','+faststart',str(temp)],check=True)
    temp.replace(master)
    print(master,master.stat().st_size)
if '--mux' in sys.argv:
    mux()
    sys.exit(0)
cmd=['ffmpeg','-v','warning','-stats','-stats_period','5','-y','-threads','4','-f','image2pipe','-framerate','30','-c:v','png','-i','pipe:0']
for name in ('wake','sky','title','join'):
    cmd+=['-framerate','30','-i',str(out/'plates'/f'{name}.png')]
# Overlay the 1:1 title plates in RGB before converting to limited-range Rec.709 YUV.
# Optical motion comes from the rendering camera. The lettering stays on the film plane.
graph="""
[0:v]format=rgb24[world];
[1:v]loop=loop=94:size=1:start=0,setpts=N/30/TB,format=rgba,fade=t=out:s=76:n=18:alpha=1[wake];
[2:v]loop=loop=129:size=1:start=0,format=rgba,fade=t=in:s=0:n=24:alpha=1,setpts=(N+2330)/30/TB[sky];
[3:v]loop=loop=120:size=1:start=0,format=rgba,fade=t=in:s=0:n=21:alpha=1,setpts=(N+2339)/30/TB[title];
[4:v]loop=loop=104:size=1:start=0,format=rgba,fade=t=in:s=0:n=19:alpha=1,setpts=(N+2355)/30/TB[join];
[world][wake]overlay=format=rgb:eof_action=pass[a];
[a][sky]overlay=format=rgb:eof_action=pass[b];
[b][title]overlay=format=rgb:eof_action=pass:y='round(34*pow(max(0,1-(t-77.967)/1.1),3))'[c];
[c][join]overlay=format=rgb:eof_action=pass,
fade=type=out:start_frame=2445:nb_frames=14,
scale=iw:ih:flags=bicubic+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,
format=yuv420p[screen]
"""
cmd+=['-filter_complex_threads','4','-filter_complex',graph,'-map','[screen]',
      '-threads','11','-c:v','libx264','-preset','fast','-crf','13','-profile:v','high','-level','5.1','-pix_fmt','yuv420p',
      '-g','60','-force_key_frames','10,12.5,13.733,15,17.5,20,22.5,24,25.5,27,28.5,30.5,32.5,35,37.5,40,42.5,44.5,46.5,48.5,50.5,52.5,55,57.5,60,62.5,65,67.5,70,72.5,75,77.5','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
      '-an','-metadata','title=The World Above',
      '-metadata','comment=Three.js footage of Aster VIII. Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo.',
      str(picture)]
# Frames arrive from one or more captures. A frame appears only after its atomic rename.
with Popen(cmd,stdin=-1) as process:
    frames=[out/scene/f'{n:04d}.png' for scene,a,b in timeline for n in range(a,b+1)]
    for number,frame in enumerate(frames):
        if number%75==0: print(f'Editorial frame {number} from {frame}',flush=True)
        stop=monotonic()+750
        while not frame.exists():
            if monotonic()>stop: raise FileNotFoundError(frame)
            sleep(.5)
        with frame.open('rb') as source:
            while data:=source.read(1024*1024): process.stdin.write(data)
    process.stdin.close()
    if process.wait(): raise RuntimeError('AVC encode failed')
mux()
