import hashlib, json, os, pathlib, subprocess, zipfile, io
repo='tamorok44/dalton-dashboard'
aid=15370473767
expected='9d16c09ce24405c572d99616ff094449f0d741964f11ab4533487a9eb85a45db'
data=subprocess.check_output(['gh','api',f'repos/{repo}/actions/artifacts/{aid}/zip'])
assert hashlib.sha256(data).hexdigest()==expected
with zipfile.ZipFile(io.BytesIO(data)) as z:
    assert z.testzip() is None
    names=z.namelist()
    assert len(names)==len(set(names))
    print(json.dumps({'scope':'exact synthetic mobile artifact transport','artifact':aid,'names':names}),flush=True)
    import base64
    from pathlib import PurePosixPath
    label=os.environ['MOBILE_LABEL']
    group=int(os.environ['MOBILE_GROUP'])
    files=sorted(n for n in names if n.startswith(label+'/') and not n.endswith('/'))
    assert files and all('..' not in PurePosixPath(n).parts for n in files)
    for i,n in enumerate(files):
        if i%4!=group: continue
        raw=z.read(n)
        b64=base64.b64encode(raw).decode('ascii')
        for seq in range(0,len(b64),12000):
            print('DALTON_MOBILE_CHUNK '+json.dumps({'path':n,'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'offset':seq,'data':b64[seq:seq+12000]},separators=(',',':')),flush=True)
