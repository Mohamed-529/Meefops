import React,{useState,useEffect,useRef} from 'react';
import {Box,Stack,Heading,Text,Button,Inline,Lozenge,SectionMessage,Spinner,Textfield,Checkbox,Label,Link,xcss} from '@forge/react';
import {invoke} from '@forge/bridge';

const panel=xcss({padding:'space.200',borderColor:'color.border',borderWidth:'border.width',borderStyle:'solid',borderRadius:'border.radius'});
const kinds={test:'Regression test',deployment:'Deployment',monitoring:'Monitoring',review:'Engineering review'};
const verdicts={UNVERIFIED:'Unverified',CONTRADICTED:'Contradicted',READY_FOR_REVIEW:'Ready for human review',EVIDENCE_COMPLETE:'Evidence complete',SUPPORTED:'Supported',MISSING:'Missing'};
const appearance=s=>s==='CONTRADICTED'?'removed':s==='READY_FOR_REVIEW'||s==='SUPPORTED'||s==='EVIDENCE_COMPLETE'?'success':'inprogress';
export function Proof({evidence}){
 const [rows,setRows]=useState([]);
 const [state,setState]=useState({busy:true});
 const [cred,setCred]=useState({});
 const [credProvider,setCredProvider]=useState('github');
 const [credRepo,setCredRepo]=useState('');
 const [editing,setEditing]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [confirmDelete,setConfirmDelete]=useState(false);
 const seq=useRef(0);
 const keys=[...new Set(evidence.links.map(l=>l.key))];
 const change=(key,patch)=>{setDirty(true);setState(s=>({...s,result:null,error:null}));setRows(r=>r.map(a=>a.key===key?{...a,...patch}:a));};
 async function load(){
  const id=++seq.current;
  setState({busy:true});
  try{
   const rawContract=await invoke('getRemediationContract');
   const contract=Array.isArray(rawContract?.actions)&&rawContract.actions.length?rawContract:null;
   if(id!==seq.current)return;
   setRows((contract?.actions??[]).map(a=>({...a,pageText:(a.pages??[]).join(', ')})));
   setEditing(!contract);setDirty(false);
   const rawResult=contract?await invoke('assessRemediation'):null;
   const result=Array.isArray(rawResult?.actions)?rawResult:null;
   if(id===seq.current)setState({result});
   if(contract){
    try{const cs=await invoke('getProofCredentialStatus');if(id===seq.current&&cs&&typeof cs==='object')setCred(cs);}catch{}
   }else{setCred({});}
  }catch{if(id===seq.current)setState({error:'Could not load or assess the contract. Check access and retry.'});}
 }
 useEffect(()=>{load();return()=>{++seq.current;};},[]);
 async function save(){
  const id=++seq.current;
  setState({busy:true});
  try{
   await invoke('saveRemediationContract',{actions:rows.map(a=>({key:a.key,fixAt:a.fixAt,requires:a.requires,pages:a.pageText.split(',').map(p=>p.trim()).filter(Boolean)}))});
   if(id!==seq.current)return;
   setDirty(false);setEditing(false);
   const rawResult=await invoke('assessRemediation');
   const result=Array.isArray(rawResult?.actions)?rawResult:null;
   if(id===seq.current)setState({result});
   try{const cs=await invoke('getProofCredentialStatus');if(id===seq.current&&cs&&typeof cs==='object')setCred(cs);}catch{}
  }catch{if(id===seq.current)setState({error:'Save or assessment failed. Check linked issues, timestamps, page IDs and permissions.'});}
 }
 async function removeContract(){
  if(!confirmDelete)return;
  ++seq.current;
  setState({busy:true});
  try{
   await invoke('deleteRemediationContract',{confirm:true});
   setConfirmDelete(false);setCred({});await load();
  }catch{setState({error:'Deletion incomplete or unavailable. Reload and retry.'});}
 }
 async function manageCredential(action){
  setCred(c=>({...c,busy:true,error:null}));
  try{
   const res=action==='provision'?await invoke('provisionProofCredential',{provider:credProvider,repository:credRepo}):action==='rotate'?await invoke('rotateProofCredential'):await invoke('revokeProofCredential');
   setCred({...res,busy:false});
   await load();
  }catch{setCred(c=>({...c,busy:false,error:'Credential action failed. Check provider/repository format.'}));}
 }
 const valid=rows.length>0&&rows.length<=20&&rows.every(a=>keys.includes(a.key)&&a.requires.length&&Number.isFinite(Date.parse(a.fixAt))&&Date.parse(a.fixAt)<=Date.now()&&a.pageText.split(',').map(p=>p.trim()).filter(Boolean).every(p=>/^\d{1,30}$/.test(p))&&a.pageText.split(',').filter(p=>p.trim()).length<=5);
 return <Stack space="space.200">
  <Heading as="h3">Proof of Fix</Heading>
  <Text>Verify corrective work against required evidence. A closed issue is not proof of a fix.</Text>
  {state.busy?<Inline space="space.100"><Spinner/><Text>Retrieving or saving verification records…</Text></Inline>:null}
  {state.error?<SectionMessage appearance="warning" title="Verification unavailable"><Text>{state.error}</Text><Button onClick={load}>Reload saved contract</Button></SectionMessage>:null}
  {!state.busy&&editing?<Stack space="space.200">
   <Heading as="h4">Verification contract</Heading>
   <Text>Private to you. Select linked corrective actions and specify the evidence required after each fix.</Text>
   {!keys.length?<Text>No linked corrective actions available. Link the relevant Jira issues first.</Text>:null}
   {[...new Set([...keys,...rows.map(a=>a.key)])].map(key=>{
    const a=rows.find(r=>r.key===key);
    return <Box key={key} xcss={panel}><Stack space="space.100">
     <Checkbox label={key} isChecked={!!a} onChange={()=>{setDirty(true);setState(s=>({...s,result:null}));setRows(r=>a?r.filter(x=>x.key!==key):[...r,{key,fixAt:'',requires:['test'],pageText:''}]);}}/>
     {a?<Stack space="space.100">
      <Label labelFor={'fix-'+key}>Fix timestamp (ISO 8601, including timezone)</Label>
      <Textfield id={'fix-'+key} value={a.fixAt} placeholder="2026-12-10T10:00:00Z" onChange={e=>change(key,{fixAt:e.target.value})}/>
      <Text weight="medium">Required evidence</Text>
      {Object.entries(kinds).map(([kind,label])=><Checkbox key={kind} label={label} isChecked={a.requires.includes(kind)} onChange={()=>change(key,{requires:a.requires.includes(kind)?a.requires.filter(k=>k!==kind):[...a.requires,kind]})}/>)}
      <Label labelFor={'pages-'+key}>Confluence page IDs (optional, comma separated)</Label>
      <Textfield id={'pages-'+key} value={a.pageText} onChange={e=>change(key,{pageText:e.target.value})}/>
     </Stack>:null}
    </Stack></Box>;
   })}
   <Text>Replacing a saved contract removes its previous signing credential and evidence. A new credential is required.</Text>
   <Button appearance="primary" isDisabled={!valid||state.busy} onClick={save}>Save and assess</Button>
   <Button onClick={load}>Discard edits and reload</Button>
  </Stack>:null}
  {!state.busy&&!editing?<Inline space="space.100"><Button onClick={()=>setEditing(true)}>Edit contract</Button><Button onClick={load}>Reassess</Button></Inline>:null}
  {dirty?<Text>Unsaved changes. Save to calculate a new verdict.</Text>:null}
  {state.result&&!dirty&&!editing?<Stack space="space.200">
   <Box xcss={panel}><Stack space="space.100">
    <Heading as="h4">Remediation verdict</Heading>
    <Lozenge appearance={appearance(state.result.state)}>{verdicts[state.result.state]??state.result.state}</Lozenge>
    <Text>{state.result.actions.filter(a=>a.closureMismatch).length} closed actions with insufficient proof out of {state.result.actions.length} assessed.</Text>
    <Text>No Jira status changes or production actions performed.</Text>
   </Stack></Box>
   {state.result.actions.map(a=><Box key={a.key} xcss={panel}><Stack space="space.100">
    <Inline space="space.100"><Link href={'/browse/'+encodeURIComponent(a.key)}>{a.key}</Link><Lozenge appearance={appearance(a.state)}>{verdicts[a.state]??a.state}</Lozenge></Inline>
    {a.closureMismatch?<SectionMessage appearance="warning" title="Closure mismatch"><Text>Work is closed but required proof is incomplete.</Text></SectionMessage>:null}
    {a.checks.map(c=><Inline key={c.kind} spread="space-between"><Text>{kinds[c.kind]}</Text><Lozenge appearance={appearance(c.state)}>{verdicts[c.state]??c.state}</Lozenge></Inline>)}
    <Text weight="medium">Source records</Text>
    {state.result.sources.filter(s=>s.actionKey===a.key).map((s,i)=>{
     const sourceLabel=s.kind==='jira'?'Jira '+s.sourceId:s.kind==='confluence'?'Confluence '+s.sourceId:s.kind==='teamwork-graph'?'Teamwork Graph ('+(s.artifactType||'artifact')+')':s.classification==='AUTHENTICATED_ATTESTATION'?'CI/CD attestation ('+s.kind+')':s.sourceId;
     const classLabel=s.classification==='WORK_STATUS'?'Recorded incident relationship / work status only':s.classification==='DOCUMENTATION_ONLY'?'Documentation only — not independent proof':s.classification==='DEVELOPMENT_ARTIFACT'?'Development artifact (Teamwork Graph) — context only, not independent CI proof':s.classification==='AUTHENTICATED_ATTESTATION'?'Authenticated CI/CD attestation'+(s.outcome?' · '+s.outcome:''):'Evidence unavailable';
     return <Stack key={i} space="space.050"><Text>{sourceLabel} · {s.title??s.status??s.sourceId??'Unavailable'}{s.status&&s.title?' ('+s.status+')':''}</Text><Text>{classLabel}{s.provider?' · '+s.provider:''}{s.environment?' · '+s.environment:''}</Text>{s.observedAt?<Text>{s.observedAt}</Text>:null}</Stack>;
    })}
   </Stack></Box>)}
   <Box xcss={panel}><Stack space="space.100">
    <Heading as="h4">Stored contract data</Heading>
    <Text>Delete this private contract, its signing credential and stored evidence. Jira issues and Confluence pages are not deleted.</Text>
    <Checkbox label="I understand this cannot be undone" isChecked={confirmDelete} onChange={()=>setConfirmDelete(v=>!v)}/>
    <Button appearance="danger" isDisabled={!confirmDelete||cred.busy} onClick={removeContract}>Delete contract and evidence</Button>
   </Stack></Box>
   <Box xcss={panel}><Stack space="space.100">
    <Heading as="h4">CI/CD attestation credential</Heading>
    <Text>Secrets are stored encrypted in Forge KVS and never displayed in UI or logs.</Text>
    {cred.error?<SectionMessage appearance="warning" title="Credential error"><Text>{cred.error}</Text></SectionMessage>:null}
    {cred.configured?<Stack space="space.050">
     <Inline space="space.100" alignBlock="center"><Lozenge appearance={cred.revoked?'removed':'success'}>{cred.revoked?'Revoked':'Active'}</Lozenge><Text>{cred.provider} · {cred.repository}</Text></Inline>
     <Text>Credential ID: {cred.id}</Text>
     <Text>Contract ID: {cred.contractId?cred.contractId.slice(0,16)+'…'+cred.contractId.slice(-8):''}</Text>
     <Inline space="space.100"><Button onClick={()=>manageCredential('rotate')} isDisabled={cred.busy}>Rotate secret</Button>{!cred.revoked?<Button appearance="warning" onClick={()=>manageCredential('revoke')} isDisabled={cred.busy}>Revoke</Button>:null}</Inline>
    </Stack>:<Stack space="space.100">
     <Label labelFor="cred-repo">Repository (owner/repo)</Label>
     <Textfield id="cred-repo" value={credRepo} placeholder="Mohamed-529/Meefops" onChange={e=>setCredRepo(e.target.value)}/>
     <Inline space="space.100">
      <Button appearance={credProvider==='github'?'primary':'subtle'} onClick={()=>setCredProvider('github')}>GitHub</Button>
      <Button appearance={credProvider==='bitbucket'?'primary':'subtle'} onClick={()=>setCredProvider('bitbucket')}>Bitbucket</Button>
      <Button appearance={credProvider==='gitlab'?'primary':'subtle'} onClick={()=>setCredProvider('gitlab')}>GitLab</Button>
     </Inline>
     <Button appearance="primary" isDisabled={!credRepo.trim()||cred.busy} onClick={()=>manageCredential('provision')}>Provision credential</Button>
    </Stack>}
   </Stack></Box>
  </Stack>:null}
 </Stack>;
}
