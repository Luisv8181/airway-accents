import sys, numpy as np, scipy.io.wavfile as w, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
files=sys.argv[2:]; fig,ax=plt.subplots(len(files),1,figsize=(11,2.6*len(files)))
for a,f in zip(np.atleast_1d(ax),files):
    sr,x=w.read(f); x=x.astype(float)
    a.specgram(x,NFFT=1024,Fs=sr,noverlap=900,cmap='magma',vmin=-40); a.set_ylim(0,9000); a.set_title(f,fontsize=9)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=70)
