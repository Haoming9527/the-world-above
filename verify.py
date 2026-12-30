"""Check this evidence package locally. Python 3.9+ with no external packages."""
import argparse, collections, datetime as dt, hashlib, json, re, sys
from pathlib import Path
sys.dont_write_bytecode=True
root=Path(__file__).resolve().parent
def checked_path(name):
    target=(root/name).resolve()
    if root not in target.parents: raise ValueError('Unexpected path')
    return target
def require(test,error):
    if not test: raise ValueError(error)
def verify():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo',type=Path,help='Local path to a clone containing the logged history')
    p.add_argument('--session',type=Path,help='Original local Codex session file, if available')
    args=p.parse_args()
    checks=(root/'SHA256SUMS').read_text(encoding='utf-8').splitlines()
    for check in checks:
        expected,name=check.split('  ',1)
        require(hashlib.sha256(checked_path(name).read_bytes()).hexdigest()==expected,'Checksum mismatch for '+name)
    print('PASS  SHA-256 checks for',len(checks),'files')
    ev=[json.loads(s) for s in (root/'timeline.jsonl').read_text(encoding='utf-8').splitlines()]
    def timestamp(e):return dt.datetime.fromisoformat(e['time'].replace('Z','+00:00'))
    require(ev==sorted(ev,key=timestamp),'Events out of order')
    require(len(set(e['id'] for e in ev))==len(ev),'Duplicate ID')
    require(collections.Counter(e['type'] for e in ev)==dict(user=24,assistant=522,limit=2,commit=65,match=607),'Count mismatch')
    html=(root/'index.html').read_text(encoding='utf-8')
    require(json.loads(html.split('<script type="application/json" id="records">',1)[1].split('</script>',1)[0])==ev,'HTML records differ')
    user=[e for e in ev if e['type']=='user']
    require([e['id'] for e in user]==[f'U{i:02}' for i in range(1,25)],'Missing human inputs')
    require(ev[0]==user[0] and user[0]['time']=='2026-12-27T18:03:04.499Z','Start mismatch')
    require(ev[-1]==user[-1] and ev[-1]['text']=='publish it' and ev[-1]['time']=='2026-12-30T08:44:28.938Z','Cutoff mismatch')
    require((root/'original-prompt.txt').read_text(encoding='utf-8')==user[0]['text'],'Brief mismatch')
    inputs=(root/'all-user-inputs.md').read_text(encoding='utf-8')
    require(re.findall(r'```text\n(.*?)\n```',inputs,re.S)==[e['text'] for e in user],'Human message list mismatch')
    matches=[e for e in ev if e['type']=='match']
    commits=[e for e in ev if e['type']=='commit']
    require(sum(timestamp(m)<timestamp(commits[0]) for m in matches)==415,'Early match count mismatch')
    for c in commits:
        diff=checked_path(c['diff']).read_bytes().decode()
        require(c['preview'] in diff,'Preview differs at '+c['id'])
        files=checked_path(c['changes']).read_text(encoding='utf-8').splitlines()[1:]
        require(len(files)==c['files'],'File count differs at '+c['id'])
        require(sum(f.endswith('\tdiff') for f in files)==len(re.findall('^diff --git ',diff,re.M)),'Patch count differs at '+c['id'])
        rows=[s for chunk in diff.split('diff --git ')[1:] for s in chunk.split('\n@@ ',1)[1].split('\n')[1:]]
        require(sum(s.startswith('+') for s in rows)==c['added'] and sum(s.startswith('-') for s in rows)==c['removed'],'Stats differ at '+c['id'])
    print('PASS  Timeline, human inputs, boundaries, previews, paths and patch counts')
    print('     ',len(ev),'events including',len(user),'human inputs. Read the inputs to assess the creative brief.')
    if args.repo:
        from git_check import check_git
        check_git(args.repo,ev,root)
        print('PASS  Local Git history matches all 65 commits, file lists, diffs and 607 source excerpts')
    if args.session:
        from export_session import read_visible
        original=read_visible(args.session,matches)
        require(original==[e for e in ev if e['type'] in ('user','assistant','limit')],'Original session differs')
        print('PASS  Supplied local session matches the 546 visible messages, 2 usage events and 607 source excerpts through the cutoff')
    if not args.session:print('      The original session was not supplied. Package checks alone cannot authenticate a conversation.')
if __name__=='__main__':verify()
