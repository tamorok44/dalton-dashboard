import hashlib, io, json, pathlib, shutil, subprocess, tempfile, zipfile, importlib.util
from pathlib import Path
CANDIDATE='819dc2fa103f7cae12983f80ee4df5e3d16856f5'
REPO='tamorok44/dalton-dashboard'
root=Path('candidate').resolve()
assert subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()==CANDIDATE
sha=lambda b:hashlib.sha256(b).hexdigest()
spec=importlib.util.spec_from_file_location('release_archive',root/'scripts/release-archive.py')
pack=importlib.util.module_from_spec(spec);spec.loader.exec_module(pack)
variants={
 'operator':(15405261897,'03ac5b900a25954e53f4796b577b7a2dbfced2ab3a7af7a644510ab7914294eb','2d183c331c02651c9f36eb384c83834cfc65d4659f485d6a25a737564705364a','4c4637acd8a8e39736804921c0bc6025a19b426b42c0f7312db03e601ea91f46'),
 'player':(15406350399,'6064d3617ac0962aca9e67ec758c5ca1138d36842247b50bb96207cc9d4aff75','ff1fac065848afa06c2b7a287940fae2b87aee7dcf2eb8fcf8a3f26705cc1b68','acace14f45416f6bc44147171831014d88afcfd933c81e943473938a8889924a')
}
common=['Installieren.cmd','Deinstallieren.cmd','install-windows.ps1','watch-windows.ps1','protect-windows-state.ps1','uninstall-windows.ps1']
report=[]
with tempfile.TemporaryDirectory() as work:
 base=Path(work)
 exe=base/'DaltonDashboardBridge.exe'
 subprocess.run(['bun','build','scripts/dalton-sync-client.mjs','--compile','--minify','--no-compile-autoload-dotenv','--no-compile-autoload-bunfig','--windows-hide-console','--target=bun-windows-x64','--outfile',str(exe)],cwd=root,check=True)
 assert exe.read_bytes()[:2]==b'MZ'
 for variant,(artifact,outer_hash,inner_hash,previous_local) in variants.items():
  outer=subprocess.check_output(['gh','api',f'repos/{REPO}/actions/artifacts/{artifact}/zip'])
  assert sha(outer)==outer_hash
  with zipfile.ZipFile(io.BytesIO(outer)) as z:
   assert z.testzip() is None
   inner=[n for n in z.namelist() if n.endswith('.zip')]
   assert len(inner)==1
   original=z.read(inner[0]); assert sha(original)==inner_hash
  stage=base/variant;stage.mkdir()
  shutil.copyfile(exe,stage/exe.name)
  for n in common+(['create-enroll-windows.ps1','Einrichtungscode-erstellen.cmd'] if variant=='operator' else []):
   shutil.copyfile(root/'bridge'/n,stage/n)
  prefix=''
  if variant=='player':
   prefix='Dalton Dashboard Bridge'
   for source,target in [('bridge/README-Spieler-Windows.txt','README - ZUERST LESEN.txt'),('bridge-branding.svg','Dalton Dashboard Bridge.svg'),('bridge-tray.svg','Dalton Dashboard Kompakt.svg')]:
    shutil.copyfile(root/source,stage/target)
  generated=base/(variant+'.zip');pack.build_zip(stage,generated,prefix)
  rebuilt=generated.read_bytes()
  differences=[]
  with zipfile.ZipFile(io.BytesIO(original)) as a, zipfile.ZipFile(io.BytesIO(rebuilt)) as b:
   assert a.testzip() is None and b.testzip() is None
   assert sorted(a.namelist())==sorted(b.namelist())
   for name in sorted(a.namelist()):
    x,y=a.read(name),b.read(name)
    if x==y: continue
    text_suffix=Path(name).suffix.lower() in {'.cmd','.ps1','.txt','.svg'}
    only_eol=text_suffix and x.replace(b'\r\n',b'\n')==y.replace(b'\r\n',b'\n')
    differences.append({'file':name,'nativeSha256':sha(x),'rebuildSha256':sha(y),'nativeBytes':len(x),'rebuildBytes':len(y),'lineEndingsOnly':only_eol})
    if only_eol:
     # Reproduce native checkout line endings only; never change non-EOL bytes.
     p=stage/Path(name).name
     assert p.read_bytes()==y
     p.write_bytes(x)
  normalized=base/(variant+'-native-eol.zip');pack.build_zip(stage,normalized,prefix)
  item={'variant':variant,'artifactId':artifact,'originalSha256':sha(original),'independentLinuxRebuildSha256':sha(rebuilt),'previousReportedLocalSha256':previous_local,'previousLocalHashReproduced':sha(rebuilt)==previous_local,'exactOriginalReproduced':sha(rebuilt)==inner_hash,'afterTextEolAlignmentSha256':sha(normalized.read_bytes()),'afterTextEolAlignmentExactOriginal':sha(normalized.read_bytes())==inner_hash,'memberDifferences':differences}
  report.append(item);print(json.dumps(item),flush=True)
Path('windows-rebuild-report.json').write_text(json.dumps({'candidate':CANDIDATE,'scope':'independent Linux cross-rebuild and original native CI archives; not installation or signing acceptance','reports':report,'releaseAuthorized':False},indent=2)+'\n')
