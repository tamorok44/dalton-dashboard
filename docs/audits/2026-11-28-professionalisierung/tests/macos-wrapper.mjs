import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, basename } from 'node:path';

const bridgeRoot = resolve(process.argv[2] ?? 'bridge');
const root = mkdtempSync(join(tmpdir(), 'dalton-wrapper-audit-'));
const bin = join(root, 'bin');
const home = join(root, 'Test & Prüfer <QA>');
const packageDir = join(root, 'package');
const targetDir = join(home, 'Library', 'Application Support', 'DaltonDashboardBridge');
const target = join(targetDir, 'DaltonDashboardBridge');
const record = join(root, 'events.log');
const plist = join(home, 'Library', 'LaunchAgents', 'de.dalton.dashboard.bridge.plist');
const journal = join(targetDir, 'pending-enrollment.json');
const config = join(targetDir, 'config.json');
const uninstaller = join(home, 'Applications', 'Dalton Dashboard Bridge deinstallieren.command');
const lock = `${targetDir}.mutation.lock`;
const old = '#!/bin/sh\nexit 77\n';
const state = '{"characterSlug":"qa-user","deviceId":"unmodified-test-state"}\n';

const executable = (file, content) => writeFileSync(file, content, { mode: 0o700 });
const shell = (file, content) => executable(file, `#!/bin/sh\nset -eu\n${content}\n`);
const currentEvents = () => existsSync(record) ? readFileSync(record, 'utf8').trim().split('\n') : [];
const good = 'dalton-' + 'Q'.repeat(32) + '\n';

function reset() {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(targetDir, { recursive: true });
  executable(target, old);
  writeFileSync(config, state);
  rmSync(record, { force: true });
}

function run(code, details = {}, command = join(packageDir, 'Installieren.command')) {
  const result = spawnSync('zsh', [command], {
    input: code, timeout: 20000, encoding: 'utf8',
    env: {
      PATH: `${bin}:${process.env.PATH}`, HOME: home, RECORD: record, TARGET: target,
      JOURNAL: journal, PLIST: plist, BREAK_AT: '', ...details,
    },
  });
  assert.ifError(result.error);
  return result;
}

function report(id, assertions) {
  console.log(JSON.stringify({ id, evidence: `${process.platform} Zsh, synthetic CLI and launchctl, Python plist parser`, ...assertions }));
}

try {
  mkdirSync(bin);
  mkdirSync(packageDir);
  for (const name of ['Installieren.command', 'Deinstallieren.command']) {
    copyFileSync(join(bridgeRoot, name), join(packageDir, name));
  }
  shell(join(bin, 'uname'), "printf 'x86_64\\n'");
  shell(join(bin, 'uuidgen'), "printf 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee\\n'");
  shell(join(bin, 'xattr'), 'exit 0');
  shell(join(bin, 'sleep'), 'exit 0');
  shell(join(bin, 'mv'), `
if [ "$BREAK_AT" = restore-denied ]; then
  case "$2" in */.bridge-previous-*) exit 9 ;; esac
fi
exec /bin/mv "$@"`);
  executable(join(bin, 'inspect-plist'), `#!/usr/bin/env python3
import os, pathlib, plistlib, sys
with open(sys.argv[1], 'rb') as stream:
    doc = plistlib.load(stream)
target = pathlib.Path(os.environ['TARGET'])
assert doc['ProgramArguments'][:2] == [str(target), '--watch']
assert doc['StandardOutPath'] == str(target.parent / 'bridge.log')
assert doc['StandardErrorPath'] == str(target.parent / 'bridge-error.log')
`);
  shell(join(bin, 'plutil'), 'test "$1" = -lint && exec inspect-plist "$2"');
  shell(join(bin, 'launchctl'), `
printf 'launchctl:%s\n' "$1" >> "$RECORD"
case "$1:$BREAK_AT" in
  bootout:service-denied|bootout:service-absent) exit 5 ;;
  print:service-denied) printf 'Operation not permitted\n' >&2; exit 5 ;;
  print:service-absent) printf 'Could not find service de.dalton.dashboard.bridge\n' >&2; exit 113 ;;
esac
if [ "$1" = bootstrap ]; then
  inspect-plist "$3"
  if [ "$BREAK_AT" = bootstrap ]; then exit 3; fi
  nonce=$(cat "$(dirname "$TARGET").mutation.lock/startup-request")
  if [ "$BREAK_AT" != missing-startup ]; then printf 'ready\\n' > "$(dirname "$TARGET")/.startup-$nonce"; fi
fi
`);
  const candidate = join(packageDir, 'DaltonDashboardBridge-macos-x64');
  shell(candidate, `
printf '%s:%s\n' "$1" "$(basename "$0")" >> "$RECORD"
test -n "$DALTON_BRIDGE_INSTALL_LOCK"
case "$1" in
  --enroll)
    test "$DALTON_BRIDGE_KEEP_ENROLLMENT" = 1
    case "$2" in bad) exit 6 ;; esac
    printf 'synthetic pending state\n' > "$JOURNAL"
    if [ "$BREAK_AT" = after-claim ]; then exit 7; fi
    ;;
  --revoke-device)
    if [ -f "$JOURNAL" ]; then rm "$JOURNAL"; fi
    ;;
  --resume-enrollment)
    test "$DALTON_BRIDGE_KEEP_ENROLLMENT" = 1
    if [ -f "$JOURNAL" ]; then printf 'resumed\n' >> "$RECORD"; fi
    ;;
  --finish-install)
    if [ -f "$JOURNAL" ]; then rm "$JOURNAL"; fi
    ;;
  *) exit 5 ;;
esac`);

  reset();
  const invalid = run('bad\n');
  assert.notEqual(invalid.status, 0, invalid.stderr);
  assert.equal(readFileSync(config, 'utf8'), state);
  assert.equal(readFileSync(target, 'utf8'), old);
  assert.equal(existsSync(journal), false);
  assert.equal(currentEvents().filter(event => event.startsWith('--enroll:')).length, 1);
  assert.ok(currentEvents().every(event => !event.startsWith('launchctl:')));
  report('N6-invalid-code-before-remote-commit', { previousBinaryKept: true, priorConfigurationKept: true });

  reset();
  const deniedRollback=run('bad\n',{ BREAK_AT: 'restore-denied' });
  assert.notEqual(deniedRollback.status,0);
  assert.doesNotMatch(deniedRollback.stdout,/ist eingerichtet/);
  assert.equal(readFileSync(config,'utf8'),state);
  const backup=readdirSync(targetDir).filter(file=>file.startsWith('.bridge-previous-'));
  assert.equal(backup.length,1);
  assert.equal(readFileSync(join(targetDir,backup[0]),'utf8'),old);
  assert.equal(existsSync(lock),false);
  report('N6-failed-binary-restore-retains-backup', { previousBinaryKept: true, priorConfigurationKept: true });

  reset();
  const failedBootstrap = run(good, { BREAK_AT: 'bootstrap' });
  assert.equal(failedBootstrap.status, 3, failedBootstrap.stderr);
  assert.doesNotMatch(failedBootstrap.stdout, /ist eingerichtet/);
  assert.equal(existsSync(journal), true);
  assert.notEqual(readFileSync(target, 'utf8'), old);
  const resumed = run('\n');
  assert.equal(resumed.status, 0, resumed.stderr);
  assert.match(resumed.stdout, /ist eingerichtet/);
  assert.equal(existsSync(journal), false);
  assert.ok(currentEvents().includes('resumed'));
  assert.equal(currentEvents().filter(event => event.startsWith('--enroll:')).length, 1);
  assert.equal(currentEvents().at(-1), `--finish-install:${basename(target)}`);
  report('N4-N6-special-home-bootstrap-interruption', { journalSurvives: true, noSecondEnrollment: true, plistPathsRoundTrip: true });

  reset();
  const unconfirmed = run(good, { BREAK_AT: 'missing-startup' });
  assert.notEqual(unconfirmed.status, 0, unconfirmed.stderr);
  assert.doesNotMatch(unconfirmed.stdout, /ist eingerichtet/);
  assert.ok(existsSync(journal));
  assert.ok(currentEvents().includes('launchctl:bootstrap'));
  assert.ok(currentEvents().every(event => !event.startsWith('--finish-install:')));
  assert.equal(existsSync(lock), false);
  report('N4-N6-bootstrap-without-confirmed-process', { noCompletionReceipt: true, journalSurvives: true });

  reset();
  const blockedBootstrap = run(good, { BREAK_AT: 'service-denied' });
  assert.notEqual(blockedBootstrap.status, 0);
  assert.ok(!currentEvents().includes('launchctl:bootstrap'));
  assert.ok(existsSync(journal));
  report('N4-replacement-needs-confirmed-bootout', { noSecondServiceStarted: true, journalSurvives: true });

  reset();
  const afterClaim = run(good, { BREAK_AT: 'after-claim' });
  assert.notEqual(afterClaim.status, 0, afterClaim.stderr);
  assert.equal(existsSync(journal), true);
  assert.ok(existsSync(uninstaller));
  assert.notEqual(readFileSync(target, 'utf8'), old);
  const remove = run('\n', {}, uninstaller);
  assert.equal(remove.status, 0, remove.stderr);
  assert.equal(existsSync(targetDir), false);
  assert.ok(currentEvents().includes(`--revoke-device:${basename(target)}`));
  report('N5-deinstall-after-interrupted-enrollment', { candidateBinaryKept: true, newUninstallerAvailable: true, journalAwareRevokeCalled: true });

  reset();
  assert.equal(run(good).status, 0);
  const deniedRemoval = run('\n', { BREAK_AT: 'service-denied' }, uninstaller);
  assert.notEqual(deniedRemoval.status, 0, deniedRemoval.stderr);
  assert.doesNotMatch(deniedRemoval.stdout, /vollständig entfernt/);
  assert.ok(existsSync(target) && existsSync(plist) && existsSync(uninstaller));
  const absentRemoval = run('\n', { BREAK_AT: 'service-absent' }, uninstaller);
  assert.equal(absentRemoval.status, 0, absentRemoval.stderr);
  assert.match(absentRemoval.stdout, /vollständig entfernt/);
  assert.ok(!existsSync(target) && !existsSync(plist));
  report('N5-service-absence-required', { ambiguousStopRetainsFiles: true, confirmedAbsenceAllowsCleanup: true });

  reset();
  const update = run('\n');
  assert.equal(update.status, 0, update.stderr);
  assert.notEqual(readFileSync(target, 'utf8'), old);
  assert.equal(readFileSync(config, 'utf8'), state);
  assert.ok(currentEvents().every(event => !event.startsWith('--enroll:') && !event.startsWith('--revoke-device:')));
  report('N3-update-without-invitation', { existingDeviceStateUnchanged: true, noEnrollOrRevoke: true, candidateBinaryInstalled: true });

  reset();
  chmodSync(targetDir, 0o770);
  for (const operation of ['Installieren.command', 'Deinstallieren.command']) {
    const result=run(good, {}, join(packageDir, operation));
    assert.notEqual(result.status,0);
    assert.match(result.stdout,/nicht beschreibbar/);
    assert.deepEqual(currentEvents(),[]);
    assert.equal(readFileSync(target,'utf8'),old);
    assert.equal(readFileSync(config,'utf8'),state);
    assert.equal(existsSync(lock),false);
  }
  report('N6-unsafe-installation-directory', { filesUnchanged:true, noDeviceOperation:true });

  reset();
  mkdirSync(lock);
  const competitor = run(good);
  assert.equal(competitor.status, 1, competitor.stderr);
  assert.equal(readFileSync(target, 'utf8'), old);
  assert.deepEqual(currentEvents(), []);
  assert.ok(existsSync(lock));
  report('N4-existing-mutation-lock', { noShellCliOrLaunchAttempt: true, existingLockPreserved: true });
} finally {
  rmSync(root, { recursive: true, force: true });
}
