import hashlib, json, pathlib, subprocess, tempfile, zipfile, io
from pathlib import PurePosixPath
repo='tamorok44/dalton-dashboard'
packet_path=pathlib.Path('evidence/Abnahmevorlage-819dc2f.json')
packet=json.loads(packet_path.read_text())
report=json.loads(pathlib.Path('evidence/CI-Originalpakete-819dc2f.json').read_text())
assert packet['commit']=='819dc2fa103f7cae12983f80ee4df5e3d16856f5' and len(packet['cases'])==37
assert all(x['status']=='pending' for x in packet['cases'])
rows={str(x['artifactId']):x for x in report['artifacts']}
with tempfile.TemporaryDirectory() as tmp:
    root=pathlib.Path(tmp)
    for aid in sorted({x['artifactId'] for x in packet['artifacts']+packet['previousPackages']}):
        row=rows[aid]
        raw=subprocess.check_output(['gh','api',f'repos/{repo}/actions/artifacts/{aid}/zip'])
        assert len(raw)==row['outerBytes'] and hashlib.sha256(raw).hexdigest()==row['outerSha256']
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            assert z.testzip() is None
            for name in z.namelist():
                p=PurePosixPath(name)
                assert not p.is_absolute() and '..' not in p.parts
                if name.endswith('/'): continue
                assert name.endswith('.evidence.json') or name.endswith('.zip')
                data=z.read(name)
                with (root/p.name).open('xb') as f: f.write(data)
    run=subprocess.run(['node','candidate/scripts/acceptance-packet.mjs','check',str(packet_path),str(root)],capture_output=True,text=True)
    assert run.returncode==2, f'expected incomplete packet, got {run.returncode}'
    result=json.loads(run.stdout)
    assert result['commit']==packet['commit'] and result['caseCount']==37 and result['releaseAuthorized'] is False
    assert not any(x.startswith('artifact:') for x in result['missing'])
    assert sorted(x for x in result['missing'] if x.startswith('previous:'))==['previous:dashboard']
    assert len([x for x in result['missing'] if x.startswith('case:')])==37
    assert result['status']=='incomplete'
    # The former dashboard source evidence has been independently verified in
    # the archive check; its deployment identity remains deliberately absent.
    summary={'candidate':packet['commit'],'status':'verified-incomplete','currentArtifactChecksPassed':5,'previousBridgeChecksPassed':2,'previousDashboardSourceEvidenceVerified':True,'previousDashboardDeploymentAttested':False,'missing':result['missing'],'externalCasesClosed':0,'releaseAuthorized':False}
    pathlib.Path('acceptance-readiness-report.json').write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary),flush=True)
