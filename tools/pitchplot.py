import sys,numpy as np,scipy.io.wavfile as w,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
fig,ax=plt.subplots(2,1,figsize=(10,5))
for a,(f,t) in zip(ax,[(sys.argv[2],'before'),(sys.argv[3],'after')]):
    sr,x=w.read(f);x=x.astype(float)/32768
    a.specgram(x,NFFT=2048,Fs=sr,noverlap=1900,cmap='magma',vmin=-110);a.set_ylim(0,1200);a.set_title(t+' (low band: harmonics show pitch)')
plt.tight_layout();plt.savefig(sys.argv[1],dpi=70)
