import hashlib,json,os,pathlib,subprocess,tempfile,zipfile,io
from pathlib import PurePosixPath
REPO='tamorok44/dalton-dashboard'
def digest(b): return hashlib.sha256(b).hexdigest()
def target(release,product,variant):
    e=next(g[product] for k in ('products','interfaces','tools','deployments') if product in (g:=release[k]))
    v=e.get('version') or release['contracts'][e['versionFrom']]
    name=(e['deployment'] if variant=='deployment' else e['packages'][variant])+'-'+v
    cs=e.get('contracts')
    if cs is None: cs=[c for p in e['products'] for c in release['products'][p]['contracts']]
    return name,v,{c:release['contracts'][c] for c in cs}
rows=json.loads(pathlib.Path('evidence/artifact-integrity-input.json').read_text())
assert len(rows)==10
report=[]
with tempfile.TemporaryDirectory() as tmp:
    for row in rows:
        aid,commit,expected_hash,expected_size,specs,*fallback=row
        workflow_head=fallback[0] if fallback else commit
        meta=json.loads(subprocess.check_output(['gh','api',f'repos/{REPO}/actions/artifacts/{aid}']))
        assert meta['id']==aid and not meta['expired'] and meta['workflow_run']['head_sha']==workflow_head
        assert meta['digest']=='sha256:'+expected_hash and meta['size_in_bytes']==expected_size
        release=json.loads(subprocess.check_output(['git','-C','candidate','show',commit+':docs/releases/products.json']))
        path=pathlib.Path(tmp)/f'{aid}.zip'
        with path.open('wb') as out:
            subprocess.run(['gh','api',f'repos/{REPO}/actions/artifacts/{aid}/zip'],stdout=out,check=True)
        raw=path.read_bytes()
        assert len(raw)==expected_size and digest(raw)==expected_hash,'outer transport mismatch'
        proofs=[]
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            assert archive.testzip() is None
            names=archive.namelist()
            assert len(names)==len(set(names))
            assert all(not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts for n in names)
            for product,variant in specs:
                name,version,contracts=target(release,product,variant)
                ev_name=name+'.evidence.json'
                matches=[n for n in names if PurePosixPath(n).name==ev_name]
                assert len(matches)==1,ev_name
                ev_bytes=archive.read(matches[0]);ev=json.loads(ev_bytes)
                assert ev['schemaVersion']==2 and ev['commit']==commit and ev['sourceDirty'] is False
                assert ev['product']==product and ev['variant']==variant and ev['version']==version and ev['contracts']==contracts
                entry={'product':product,'variant':variant,'version':version,'evidenceSha256':digest(ev_bytes)}
                if variant=='deployment':
                    assert ev['artifact'] is None and ev['sha256'] is None and ev['bytes'] is None
                else:
                    assert ev['artifact']==name+'.zip'
                    matched=[n for n in names if PurePosixPath(n).name==ev['artifact']]
                    assert len(matched)==1
                    data=archive.read(matched[0])
                    assert len(data)==ev['bytes'] and digest(data)==ev['sha256']
                    with zipfile.ZipFile(io.BytesIO(data)) as package:
                        assert package.testzip() is None
                        assert len(package.namelist())==len(set(package.namelist()))
                    entry.update({'innerSha256':digest(data),'innerBytes':len(data)})
                proofs.append(entry)
        path.unlink()
        item={'artifactId':aid,'workflowHead':workflow_head,'commit':commit,'outerSha256':expected_hash,'outerBytes':expected_size,'proofs':proofs}
        report.append(item);print(json.dumps(item),flush=True)
pathlib.Path('artifact-integrity-report.json').write_text(json.dumps({'scope':'downloaded CI bytes only; not local reproducibility or device acceptance','releaseAuthorized':False,'artifacts':report},indent=2)+'\n')
print(json.dumps({'status':'passed','outerArchives':len(report),'evidenceRecords':sum(len(r['proofs']) for r in report),'innerArchives':sum('innerSha256' in p for r in report for p in r['proofs']),'releaseAuthorized':False}),flush=True)
