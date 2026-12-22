"""Rebuild the game's collision library with Python, numpy, scipy, soundfile, and FFmpeg.

Supply a directory of CC0 Ogg recordings named by their Freesound IDs
(list and credits in docs/sound.md). The generated MP3 ships with the game.
"""
from pathlib import Path
import json
import sys
from subprocess import run
import numpy as np
from scipy import signal
import soundfile

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
sr = 44100
rng = np.random.default_rng(24122026)
raw = {}
table = {}
blocks = []
cursor = 0
pi2 = 2 * np.pi
metal = [.410, 1.048, 1.733, 2.410, 3.05, 3.73, 4.412, 5.047]
steel = [.036, 2.46, 3.331, 4.774, 5.253, 7.992, 10.823, 15.253]


def filt(x, lo, hi):
    return signal.sosfilt(signal.butter(2, [lo, hi], btype='band', fs=sr, output='sos'), x)


def trim(x, start=.001, end=.025):
    t = np.arange(len(x)) / sr
    return x * np.minimum(1, t / start) * np.minimum(1, (len(x)/sr-t)/end)**1.35


def norm(x):
    return x / max(.000001, np.max(abs(x)))


class Sound:
    def __init__(self, seconds):
        self.t = np.arange(int(sr*seconds))/sr
        self.x = np.zeros_like(self.t)

    def layer(self, start, samples, level):
        i = round(sr * start)
        n = min(len(samples), len(self.x)-i)
        if n > 0:
            self.x[i:i+n] += level * norm(samples)[:n]

    def take(self, uid, position, duration, speed, level, start=0, lo=38, hi=16700, decay=0):
        if uid not in raw:
            y, rate = soundfile.read(src/(str(uid)+'.ogg'), always_2d=True)
            raw[uid] = y.mean(axis=1), rate
        y, rate = raw[uid]
        index = (position + np.arange(round(sr * duration))/sr*speed) * rate
        v = np.interp(index, np.arange(len(y)), y, right=0)
        v = trim(filt(v,lo,hi),.001,min(.14,duration*.34))
        if decay:
            v *= np.exp(-decay*np.arange(len(v))/sr)
        self.layer(start, v, level)

    def bang(self, pitch, weight, sustain=.119, start=0, edge=.7):
        t = self.t
        # The short steep part excites the shell, the rest shakes the frame.
        phase = pi2*pitch*(t+.022*(1-np.exp(-t/.009))+.057*(1-np.exp(-t/.13)))
        kick = np.sin(phase)+.18*np.sin(2.012*phase)+.12*np.sin(3.117*phase)
        self.layer(start, trim(np.tanh(kick*1.28)*np.exp(-t/sustain),.0007), weight)
        self.noise(210, 3500, .019, edge*weight, start, .0006)

    def noise(self, lo, hi, decay, level, start=0, attack=.003):
        n = filt(rng.normal(size=len(self.t)),lo,hi)
        self.layer(start, trim(n * np.exp(-self.t/decay),attack),level)

    def ring(self, pitch, level, decay, start=0):
        wave = sum(np.sin(pi2*pitch*r*self.t)*a*np.exp(-self.t*d/decay)
                   for r, a, d in [(1,1,1),(1.41,.43,1.72),(2.12,.33,2),(3.92,.26,3.15)])
        self.layer(start, trim(wave, .002), level)

    def snap(self, i, speed, vol, start=0, length=.37):
        self.take(876237,metal[i%8]-.009,length,speed,vol,start,82,14800,2)

    def scrap(self, i, speed, vol, start, length):
        self.take(587443,steel[i%8]-.008,length,speed,vol,start,141,13500,2.62)

    def shell(self, speed, vol, start=0, length=.65):
        self.take(346300,3.628,length,speed,vol,start,34,7100,1.78)
        self.take(346299,3.641,length,speed,vol*.77,start+.013,186,14220,1.3)

    def store(self, name, drive=1.56):
        global cursor
        # Keep a little air between zones for resampling / codec delay.
        a = filt(self.x, 32, 17500)
        y = norm(trim(np.tanh(norm(a)*drive),.0009,min(.088,len(a)/sr*.23)))*.835
        head,tail=int(sr*.017),int(sr*.058)
        block = np.pad(y,(head,tail))
        table.setdefault(name,[]).append([round(cursor/sr,6),round((len(y)+head+.012*sr)/sr,6)])
        blocks.append(block)
        cursor += len(block)


for i in range(4):
    s = Sound(.24)
    s.snap(i,1.28+i*.089,.83,length=.194)
    s.bang(80+i*7,.46,.044)
    s.ring(314+i*23,.19,.061,.019)
    s.store('tap')

    s = Sound(.58)
    s.shell(1.25-i*.042,.8,length=.371)
    s.snap(i+3,1.24,.42,.023,.32)
    s.bang(66+i*4,.72,.081,.005)
    s.scrap(i,1.45,.18,.078,.267)
    s.store('ram',1.78)

    s = Sound(.83)
    s.shell(.88+i*.069,.88)
    s.bang(52+i*4,.88,.14,.009)
    s.scrap(7-i,1.17,.427,.053,.54)
    s.snap(i,.87,.492,.061)
    s.take(332058,.003,.259,1.63,.302,.113,379,13030,3.1)
    s.store('crash',1.66)

for i in range(3):
    s = Sound(.69)
    s.snap(i+2,1.12,.72,length=.294)
    s.bang(84-i*5,.47,.061)
    s.take(530075,.046+i*.21,.555,.86+i*.24,.449,.018,510,10502,2)
    s.take(448408,.214 if i!=1 else 1.207,.385,1.41,.429,.047,155,6202,2.8)
    for j in range(4):
        s.noise(3700,9600,.016,.19-.035*j,.09+j*.047)
    s.store('rail')

    s = Sound(.55)
    s.bang(62+i*5,.82,.084)
    s.bang(81,.49,.057,.047+.01*i)
    s.take(346300,3.63,.26,1.16+.1*i,.593,.005,50,2230,4.6)
    s.noise(312,2330,.117,.32,.038)
    s.store('land')

    s = Sound(.4)
    s.bang(92-i*7,.9,.045)
    s.bang(118-i*6,.49,.036,.107)
    s.noise(123,732,.038,.443)
    s.take(346300,3.71,.121,1.18,.248,.019,42,712,4.7)
    s.store('rubber')

    s = Sound(.36)
    s.scrap(i*3,1.364+.14*i,.93,0,.325)
    s.snap(i-1,1.64,.373,.012,.162)
    s.ring(624+i*241,.122,.084,.032)
    s.store('clink')

    s = Sound(.47)
    s.take(203378,.004,.436,.845+i*.257,.95,0,1048,15720,2)
    s.ring(1763+251*i,.13,.071,.026)
    s.store('tink')

    s = Sound(1.03)
    s.take([613879,141563,660214][i],[.25,.201,0][i],.88,[1.14,1.38,1.19][i],.91,.003,347,16600,1.78)
    s.take(141563,.64,.487,1.22-i*.14,.475,.012,232,13800,2.67)
    s.bang(107+i*8,.45,.053)
    s.take(203378,.003,.56,1.05,.175,.258,1189,15180)
    s.noise(3430,13000,.062,.27,.015)
    s.store('glass',1.33)

    s = Sound(.84)
    s.snap(i,1.012+i*.15,.74)
    s.bang(71+i*3,.61,.067)
    s.scrap(i+4,1.227,.66,.057,.623)
    s.take(332058,.101,.336,1.18,.499,.016,251,10472,3.51)
    s.store('break')

    s = Sound(1.21)
    s.shell(.72+i*.07,.726,length=.91)
    s.bang(51+i*2,.81,.156)
    s.snap(6-i,.86,.715,.018,.56)
    s.scrap(i,.921,.545,.084,.79)
    s.take(448408,.195,.35,1.642,.41,.07,236,6500)
    s.store('machine')

    s = Sound(1.493)
    s.bang(41+3*i,.845,.197,.012)
    s.noise(31,133,.28,.761,.023,.026)
    s.noise(41,821,.248,.678,.036)
    s.noise(171,3700,.103,.562)
    s.noise(50,382,.171,.378,.185,.041)
    s.take(346299,3.641,.789,.583,.593,.005,174,12500)
    s.scrap(i+2,.96,.348,.126,.72)
    s.store('blast',1.53)

    # Each signature is a new mix, with fast brittle layers ahead of the
    # sustained metal fold and a separate, lower-frequency seat impact.
    s = Sound(1.337)
    s.shell(.844-.052*i,.879,length=1.042)
    s.bang(46+2*i,.844,.161,.016)
    s.snap(1+i,.78+.12*i,.662,.009,.64)
    s.take(613879,.248,.639,.953+i*.12,.41,.049,462,12944,2.74)
    s.scrap(i+1,.81,.499,.096,.793)
    s.take(332058,.104,.55,.91,.32,.193,162,7901,1.94)
    s.scrap(i+4,1.31,.227,.422,.632)
    s.noise(51,691,.227,.394,.021,.01)
    s.store('wreck',1.912)

    s = Sound(.762)
    s.take(448408,.206,.62,1.644,.596,.011,740,10780)
    s.take(530075,.442,.387,1.38,.51,.033,980,13800)
    s.noise(2145,10964,.112,.55,0,.024)
    s.ring(1787+i*127,.195,.183,.042)
    s.bang(90+i*4,.473,.055)
    s.store('blade')

s = Sound(1.29)
s.take(346300,3.624,1.27,.291,.73,0,52,3600)
s.take(587443,.029,1.21,.313,.527,.033,180,3108,2)
s.noise(140,660,.34,.48,.03,.022)
s.bang(41,.74,.213,.029)
s.ring(328,.133,.291,.046)
s.take(203378,.004,.83,.44,.237,.183,221,4500)
s.noise(510,5930,.082,.273,.718,.159)
s.store('time',1.46)
s = Sound(.9)
s.noise(120,1170,.203,.467,0,.104)
s.noise(720,9164,.142,.261,.058,.048)
s.bang(59,.351,.089,.171)
s.store('pass')
out = np.concatenate(blocks)
run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-',
     '-map_metadata','-1','-c:a','libmp3lame','-b:a','192k',str(root/'assets/impacts.mp3')],
    input=out.astype('<f4').tobytes(), check=True)
(root/'src/impact-bank.js').write_text('// Generated by tools/foley.py. Start and duration in seconds.\nexport const bank='+json.dumps(table,indent=1)+'\n')
print(sum(map(len,table.values())), 'takes', len(table), 'families', round(cursor/sr,3), 'seconds')
