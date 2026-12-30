"""Local comparison for this build. No network or file writes."""
import json,re,collections,datetime
from pathlib import Path
def read_visible(source, matches):
    events=[]
    counts=collections.Counter()
    pending=collections.defaultdict(list)
    for m in matches:pending[m['time']].append(m)
    ended=False
    with Path(source).open('rb') as f:
        for raw in f:
            if pending and b'"response_item"' in raw[:150] and (b'"function_call"' in raw[:175] or b'"custom_tool_call"' in raw[:175]):
                if not any(s in raw[:41] for s in (b'2026-12-27T',b'2026-12-28T',b'2026-12-29T',b'2026-12-30T')):continue
                stamp=raw[:42].split(b'"')[3].decode()
                if stamp in pending:
                    action=json.loads(raw)['payload']
                    if action['type']=='custom_tool_call':
                        for m in pending[stamp][:]:
                            if m['path'] in action.get('input','') and m['snippet'] in action.get('input',''):
                                pending[stamp].remove(m)
                        if not pending[stamp]:del pending[stamp]
                continue
            if b'"event_msg"' not in raw[:155]:continue
            if not (b'"task_complete"' in raw[:180] or b'"item_completed"' in raw[:200] and (b'"AgentMessage"' in raw[:300] or b'"UserMessage"' in raw[:300])):continue
            x=json.loads(raw)
            if x['type']!='event_msg':continue
            t=x['timestamp']
            p=x['payload']
            if p['type']=='task_complete':
                err=p.get('error') or {}
                if 'usage limit' in err.get('message','').lower() and 'usage_limit' in str(err.get('codex_error_info','')).lower():
                    counts['limit']+=1
                    events.append(dict(id='L'+str(counts['limit']),time=t,type='limit',text='Codex reported that the usage limit had been reached. The turn ended.'))
                continue
            if p['type']!='item_completed':continue
            item=p['item']
            if item['type'] not in ['UserMessage','AgentMessage']:continue
            msg=''.join(c.get('text','') for c in item['content'] if c.get('type') in ('text','Text'))
            if not msg:raise ValueError('Unexpected non-text message')
            if item['type']=='UserMessage':
                counts['user']+=1
                extra={}
                if msg.startswith('<send_user_message_question_reply>'):
                    q,=json.loads(msg.split('\n',1)[1].rsplit('\n',1)[0])
                    extra['question']=q['question']
                    msg=q['answer']
                events.append(dict(id=f"U{counts['user']:02}",time=t,type='user',text=msg,**extra))
                if msg=='publish it':
                    ended=True
                    break
            else:
                if item.get('phase') not in ['commentary','final_answer']:raise ValueError('Unexpected message phase')
                counts['assistant']+=1
                msg,n=re.subn(r'!\[([^\]]+)\]\(</[^>]+>\)',r'[Local screenshot omitted — \1]',msg)
                counts['omittedImages']+=n
                events.append(dict(id=f"A{counts['assistant']:03}",time=t,type='assistant',phase=item['phase'],text=msg))
    if not ended or counts!=dict(user=24,assistant=522,limit=2,omittedImages=3):raise ValueError('Message counts or endpoint differ')
    if pending:raise ValueError(f'Unverified action timestamps: {len(pending)}')
    return events
