import React, {useEffect, useState, useRef} from 'react';
import ForgeReconciler, {Text, Stack, Heading, Button, SectionMessage, Lozenge, Inline, Box, xcss, Spinner, Link} from '@forge/react';
import {invoke} from '@forge/bridge';
import {Proof} from './proof.jsx';

const surface = xcss({padding:'space.200',borderColor:'color.border',borderWidth:'border.width',borderStyle:'solid',borderRadius:'border.radius'});
const muted = xcss({padding:'space.200',backgroundColor:'color.background.neutral',borderRadius:'border.radius'});
const labels = {'draft-postmortem':'Draft a postmortem','suggest-owner':'Review incident ownership','suggest-priority':'Review incident priority'};
const display = value => value || 'Not recorded';
const fieldLabels = {status:'Status',priority:'Priority',updated:'Last updated',created:'Created',ownership:'Ownership',resolution:'Resolution',assignee:'Ownership'};
function Field({label,value}) {
 return <Stack space="space.050"><Text weight="medium">{label}</Text><Text>{display(value)}</Text></Stack>;
}
function App(){
 const [state,setState]=useState({loading:true});
 const [graph,setGraph]=useState({});
 const [devGraph,setDevGraph]=useState({});
 const [timeline,setTimeline]=useState({});
 const timelineRequest=useRef(0);
 const [view,setView]=useState('proof');
 const request=useRef(0);
 const graphRequest=useRef(0);
 const devGraphRequest=useRef(0);
 async function load(){
  const id=++request.current;
  ++graphRequest.current;
  setGraph({});
  ++devGraphRequest.current;
  setDevGraph({});
  ++timelineRequest.current;
  setTimeline({});
  setState({loading:true});
  try {const data=await invoke('incidentEvidence');if(id===request.current)setState({data});}
  catch {if(id===request.current)setState({error:true});}
 }
 async function loadContext(after){
  if(graph.loading)return;
  const id=++graphRequest.current;
  const prev=after&&graph.data?.items?graph.data.items:[];
  setGraph(g=>({...g,loading:true,error:false}));
  try {
   const data=await invoke('recentGraphContext',after?{after}:undefined);
   if(id===graphRequest.current){
    const seen=new Set(prev.map(x=>x.id));
    const merged=[...prev,...(data?.items??[]).filter(x=>!seen.has(x.id))];
    setGraph({data:{...data,items:merged}});
   }
  }
  catch {if(id===graphRequest.current)setGraph(g=>({...g,loading:false,error:true}));}
 }
 async function loadDevArtifacts(){
  if(devGraph.loading)return;
  const id=++devGraphRequest.current;
  setDevGraph({loading:true});
  try {const data=await invoke('incidentGraphContext');if(id===devGraphRequest.current)setDevGraph({data});}
  catch {if(id===devGraphRequest.current)setDevGraph({error:true});}
 }
 async function loadTimeline(){
  if(timeline.loading)return;
  const id=++timelineRequest.current;
  setTimeline({loading:true});
  try{const data=await invoke('incidentTimeline');if(id===timelineRequest.current)setTimeline({data});}catch{if(id===timelineRequest.current)setTimeline({error:true});}
 }
 useEffect(()=>{load();return()=>{++request.current;++graphRequest.current;++devGraphRequest.current;++timelineRequest.current;};},[]);
 const d=state.data;
 return <Stack space="space.300">
  <Inline alignBlock="center" spread="space-between" space="space.100">
   <Heading as="h2">Meefops</Heading>
   <Button appearance="subtle" onClick={load} isDisabled={state.loading}>Refresh</Button>
  </Inline>
  {state.loading?<Inline alignBlock="center" space="space.100"><Spinner/><Text>Retrieving Jira issue…</Text></Inline>:state.error?<SectionMessage appearance="error" title="Could not retrieve this issue"><Stack space="space.100"><Text>Check your Jira permissions or try again.</Text><Button onClick={load}>Retry</Button></Stack></SectionMessage>:d?<Stack space="space.300">
   <Stack space="space.100">
    <Text><Link href={'/browse/'+encodeURIComponent(d.evidence.id)}>{d.evidence.id}</Link> · Jira</Text>
    <Heading as="h3">{display(d.evidence.summary)}</Heading>
    <Inline space="space.100" alignBlock="center"><Lozenge>{display(d.evidence.status)}</Lozenge><Text>Priority: {display(d.evidence.priority)}</Text></Inline>
    <Text>Issue updated: {display(d.evidence.updated)}</Text>
   </Stack>
   <Inline space="space.100">
    <Button appearance={view==='proof'?'primary':'subtle'} onClick={()=>setView('proof')}>Proof of Fix</Button>
    <Button appearance={view==='review'?'primary':'subtle'} onClick={()=>setView('review')}>Review</Button>
    <Button appearance={view==='evidence'?'primary':'subtle'} onClick={()=>setView('evidence')}>Evidence</Button>
    <Button appearance={view==='context'?'primary':'subtle'} onClick={()=>setView('context')}>Context</Button>
   </Inline>
   {view==='proof'?<Proof key={d.evidence.id} evidence={d.evidence}/>:view==='review'?<Stack space="space.200">
    <Box xcss={surface}><Stack space="space.100">
     <Heading as="h3">Recommended next step</Heading>
     <Lozenge appearance={d.analysis.policy.decision==='BLOCK'?'removed':'inprogress'}>{d.analysis.policy.decision==='BLOCK'?'Blocked':'Review required'}</Lozenge>
     <Text weight="medium">{d.analysis.policy.decision==='BLOCK'?'Collect evidence before recommending an action':labels[d.analysis.recommendation.action]||d.analysis.recommendation.action}</Text>
     <Text>{d.analysis.policy.reason}</Text>
     <Text>No changes have been made to Jira.</Text>
    </Stack></Box>
    <Heading as="h3">What is still unknown</Heading>
    {d.analysis.hypotheses.map((h,i)=><Box key={i} xcss={muted}><Stack space="space.100"><Text>{h.statement}</Text><Text weight="medium">Evidence to collect</Text>{h.requiredEvidence.map(item=><Text key={item}>• {item}</Text>)}</Stack></Box>)}
   </Stack>:view==='evidence'?<Stack space="space.200">
    <Heading as="h3">Source records</Heading>
    <Text>Retrieved from Jira using your current permissions. Issue metadata does not establish root cause.</Text>
    <Box xcss={surface}><Stack space="space.200">{d.analysis.facts.map(f=><Field key={f.field} label={fieldLabels[f.field]||f.field} value={f.value}/>)}{!d.analysis.facts.length?<Text>No recorded metadata available.</Text>:null}<Text>Source: {d.evidence.id}</Text></Stack></Box><Heading as="h3">Issue change history</Heading><Text>Recorded Jira field changes, not service telemetry.</Text><Button onClick={loadTimeline} isDisabled={timeline.loading}>{timeline.data?'Refresh history':'Load history'}</Button>{timeline.loading?<Spinner/>:timeline.error?<SectionMessage appearance="warning" title="History unavailable"><Text>Check permissions or retry.</Text></SectionMessage>:timeline.data?<Stack space="space.100">{timeline.data.events.length?timeline.data.events.map(event=><Box key={event.id} xcss={surface}><Stack space="space.050"><Text>{event.at}</Text><Text weight="medium">{fieldLabels[event.field]||event.field}</Text><Text>{event.from || 'Not recorded'} → {event.to || 'Not recorded'}</Text></Stack></Box>):<Text>No supported changes in this page.</Text>}{timeline.data.partial?<Text>Partial history: only the first page and supported fields are shown.</Text>:null}</Stack>:null}<Heading as="h3">Linked work</Heading><Text>Recorded Jira relationships, not confirmed causes.</Text>{!d.evidence.linksAvailable?<Text>Link information unavailable.</Text>:d.evidence.links.length?d.evidence.links.map((link,i)=><Box key={i} xcss={surface}><Stack space="space.050"><Text weight="medium"><Link href={'/browse/'+encodeURIComponent(link.key)}>{link.key}</Link></Text><Text>{link.relation || link.direction}</Text><Text>{link.status || 'Status not recorded'}</Text></Stack></Box>):<Text>No linked work recorded.</Text>}{d.evidence.linksTruncated?<Text>Only the first 50 link records were inspected.</Text>:null}
   </Stack>:<Stack space="space.300">
    <Stack space="space.200">
     <Heading as="h3">Incident development artifacts</Heading>
     <Text>Pull requests, commits, builds, deployments, and repositories linked via Teamwork Graph. Context only — not independent CI/CD proof.</Text>
     <Button onClick={loadDevArtifacts} isDisabled={devGraph.loading}>{devGraph.data?'Refresh incident artifacts':'Load incident artifacts'}</Button>
     {devGraph.loading?<Inline space="space.100"><Spinner/><Text>Retrieving Teamwork Graph artifacts…</Text></Inline>:devGraph.error?<SectionMessage appearance="warning" title="Development artifacts unavailable"><Text>Check Teamwork Graph permissions or retry.</Text></SectionMessage>:devGraph.data?<Stack space="space.100">
      {devGraph.data.partial?<SectionMessage appearance="warning" title="Partial Graph context"><Text>Some linked work items could not be queried or have additional pages.</Text></SectionMessage>:null}
      {devGraph.data.artifacts?.length?devGraph.data.artifacts.map(a=><Box key={a.issueKey+'::'+a.id} xcss={surface}><Stack space="space.050"><Inline space="space.100" alignBlock="center"><Lozenge>{a.artifactType}</Lozenge>{a.state?<Lozenge appearance={a.state==='FAILED'?'removed':a.state==='SUCCESSFUL'||a.state==='MERGED'?'success':'default'}>{a.state}</Lozenge>:null}<Text>{a.issueKey} ({a.role==='incident'?'Incident':'Linked action'})</Text></Inline><Text weight="medium">{a.url?<Link href={a.url}>{display(a.title)}</Link>:display(a.title)}</Text><Text>Teamwork Graph development artifact — not independent CI proof{a.provider?' · '+a.provider:''}{a.environment?' · '+a.environment:''}</Text>{a.observedAt?<Text>{a.observedAt}</Text>:null}</Stack></Box>):<Text>No linked development artifacts found for this incident or its linked actions.</Text>}
     </Stack>:null}
    </Stack>
    <Stack space="space.200">
     <Heading as="h3">Recently viewed work</Heading>
     <Text>Jira and Confluence items you recently viewed. These are not verified incident dependencies or proof.</Text>
     <Button onClick={()=>loadContext()} isDisabled={graph.loading}>{graph.data?'Refresh recent work':'Load recent work'}</Button>
     {graph.loading?<Inline space="space.100"><Spinner/><Text>Retrieving context…</Text></Inline>:graph.error?<SectionMessage appearance="warning" title="Context unavailable"><Text>Check access or retry.</Text></SectionMessage>:graph.data?<Stack space="space.100">{graph.data.items.length?graph.data.items.map(n=><Box key={n.id} xcss={surface}><Stack space="space.050"><Text>{n.type==='JiraWorkItem'?'Jira':'Confluence'}{n.key?' · '+n.key:''}</Text><Text weight="medium">{display(n.title)}</Text></Stack></Box>):<Text>No recently viewed items found.</Text>}{graph.data.hasMore&&graph.data.endCursor?<Button appearance="subtle" onClick={()=>loadContext(graph.data.endCursor)} isDisabled={graph.loading}>Load more recent work</Button>:graph.data.hasMore?<Text>Showing the first page of results.</Text>:null}</Stack>:null}
    </Stack>
   </Stack>}
  </Stack>:null}
 </Stack>;
}
ForgeReconciler.render(<App/>);
