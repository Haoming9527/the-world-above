"""Compare the exported text diffs and file lists to an existing local Git clone."""
from pathlib import Path
import re,subprocess,datetime
binary={'.mp3','.woff2','.glb','.webp','.png','.jpg','.bin','.gz','.npz','.jpeg'}
def utc(t):
    return datetime.datetime.fromtimestamp(int(t),tz=datetime.timezone.utc).isoformat().replace('+00:00','Z')
def readgit(repo,*args):
    return subprocess.check_output(['git','-C',str(repo),'-c','core.quotePath=false','--no-pager',*args])
def git_records(repo,sha):
    if not re.fullmatch('[0-9a-f]{40}',sha):raise ValueError('Invalid commit')
    raw=readgit(repo,'diff-tree','--root','--raw','-r','--no-renames','--no-abbrev','--no-commit-id',sha).decode().splitlines()
    paths=[]
    changes=['status\tpath\tprevious_git_blob\tcurrent_git_blob\tcontent\n']
    for row in raw:
        header,path=row.split('\t')
        mode,newmode,old,new,status=header.split()
        text=Path(path).suffix.lower() not in binary
        if text:paths.append(path)
        changes.append('\t'.join([status,path,old,new,'diff' if text else 'binary'])+'\n')
    diff=readgit(repo,'diff-tree','--root','--no-commit-id','-r','-p','--full-index','--no-color','--no-ext-diff','--no-textconv','--no-renames','--src-prefix=a/','--dst-prefix=b/','--unified=3','--diff-algorithm=myers',sha,'--',*paths).decode()
    if diff.count('\ndiff --git ')+1!=len(paths):raise ValueError('Unexpected diff file count')
    return ''.join(changes),diff
def check_git(repo,events,root):
    commits=[e for e in events if e['type']=='commit']
    history=readgit(repo,'log','--reverse','--format=%H%x09%ct%x09%s','02bcb867d44696544ac1dce7a2236f9150b2eb5a').decode().splitlines()
    if len(history)!=len(commits):raise ValueError('Different commit counts')
    for line,c in zip(history,commits):
        sha,stamp,subject=line.split('\t',2)
        if (sha,utc(stamp),subject)!=(c['sha'],c['time'],c['text']):raise ValueError('Commit mismatch at '+c['id'])
        changes,diff=git_records(repo,sha)
        if changes!=(root/c['changes']).read_text(encoding='utf-8'):raise ValueError('File list mismatch at '+c['id'])
        if diff!=(root/c['diff']).read_bytes().decode():raise ValueError('Patch mismatch at '+c['id'])
        if c['preview'] not in diff:raise ValueError('Preview mismatch at '+c['id'])
    known={c['sha']:c['time'] for c in commits}
    for m in [e for e in events if e['type']=='match']:
        if m['sha'] not in known or known[m['sha']][:19]<m['time'][:19]:raise ValueError('Code match date mismatch')
        lines=readgit(repo,'show',m['sha']+':'+m['path']).decode().split('\n')
        if '\n'.join(lines[m['start']-1:m['end']])!=m['snippet']:raise ValueError('Source mismatch at '+m['id'])
