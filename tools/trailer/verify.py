"""Validate the published media container and decode the complete film for interruptions."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

master=Path(sys.argv[1] if len(sys.argv)>1 else os.getenv('MOVIE','../Deliverables/The-World-Above.mp4'))
def probe(*options):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json',*options,str(master)]))
video,audio=probe('-show_streams')['streams']
assert (video['codec_name'],video['pix_fmt'],video['width'],video['height'])==('h264','yuv420p',3840,2160)
assert (audio['codec_name'],audio['sample_rate'],audio['channels'])==('aac','48000',2)
assert float(video['duration'])==float(audio['duration'])==82.0
packets=probe('-select_streams','v:0','-show_entries','packet=pts_time,flags')['packets']
assert len(packets)==2460
for i,p in enumerate(sorted(packets,key=lambda p:float(p['pts_time']))):
    assert abs(float(p['pts_time'])-i/30)<1e-5
    if i in (0,300,375,450,525,600,675,975,1275,1575,1875,1950,2025,2250,2325):assert 'K' in p['flags']
with master.open('rb') as f:
    header=f.read(1048576)
    assert 0<header.index(b'moov')<header.index(b'mdat')
print(master,master.stat().st_size,'bytes. 2460 video frames at 30 fps. 82 seconds of 48 kHz stereo.')
check=subprocess.run(['ffmpeg','-xerror','-nostats','-threads','6','-i',str(master),
    '-filter_complex','[0:v]split[master][sample];[sample]scale=480:270,blackdetect=d=0:pix_th=.05:pic_th=.98,freezedetect=n=-55dB:d=0.1,nullsink',
    '-map','[master]','-f','framecrc','pipe:1','-map','0:a','-af','ebur128=peak=true:framelog=verbose',
    '-f','null','-'],capture_output=True,check=True,text=True)
codes=[line.rsplit(',',1)[1] for line in check.stdout.splitlines() if line and not line.startswith('#')]
assert len(codes)==2460 and all(a!=b for a,b in zip(codes,codes[1:]))
print('All 2460 native decoded images differ from adjacent images.')
issues=[line for line in check.stderr.splitlines() if 'black_start:' in line or 'freeze_start:' in line]
for event in issues:
    print(event)
    if 'freeze_start:' in event:
        # End of the 9.85 s camera tilt. The city and water still move under the resting camera.
        assert 9.75<=float(re.search(r'freeze_start: ([0-9.]+)',event)[1])<10
    else:
        assert float(re.search(r'black_start:([0-9.]+)',event)[1])>81.80
print(check.stderr.split('Summary:')[-1].strip())
