# uv run --python 3.12 --with librosa python tools/ses-olc.py dosya.wav ...  Düzey, tepe, tıklama, dar bant rezonans ölçümü
import sys, subprocess, re, numpy as np, soundfile as sf
from scipy.signal import welch
for p in sys.argv[1:]:
    e = subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr.split('Summary:')[1]
    I=re.search(r'I:\s+(\S+)',e)[1]; L=re.search(r'LRA:\s+(\S+)',e)[1]; P=re.search(r'Peak:\s+(\S+)',e)[1]
    x,sr=sf.read(p); m=x.mean(1); f,s=welch(m,sr,nperseg=16384); db=10*np.log10(s+1e-14)
    b=[10*np.log10(s[(f>=a)&(f<c)].sum()/s.sum()+1e-9) for a,c in ((20,80),(80,250),(250,800),(800,2500),(2500,6000),(6000,16000))]
    env=np.convolve(db,np.ones(61)/61,'same'); ok=(f>150)&(f<12000); r=(db-env)*ok; i=np.argsort(r)[-3:][::-1]
    d=np.abs(np.diff(m,2)); w=960; n=len(d)//w; q=d[:n*w].reshape(n,w); k=q.max(1)/(np.sqrt((q**2).mean(1))+2e-4); t=np.argsort(k)[-3:][::-1]
    n2=len(m)//(sr//2); lv=[f'{20*np.log10(np.sqrt((m[j*sr//2:(j+1)*sr//2]**2).mean())+1e-6):.0f}' for j in range(n2)]
    print(f"{p.split('/')[-1]:26} {I} LUFS LRA {L} tepe {P} dBTP kırpık {(np.abs(x)>0.99).sum()} | bant "+' '.join(f'{v:.0f}' for v in b)+' | rez '+' '.join(f'{f[j]:.0f}Hz+{r[j]:.0f}' for j in i)+' | sıçrama '+' '.join(f'{j*w/sr:.2f}s:{k[j]:.0f}' for j in t)+'\n    '+' '.join(lv[:60]))
