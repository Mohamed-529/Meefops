import React,{useEffect,useState} from 'react';
import ForgeReconciler,{Text,Stack,Heading,Button,SectionMessage,Lozenge,Inline,Box,xcss,Spinner} from '@forge/react';
import {invoke} from '@forge/bridge';
const panel=xcss({padding:'space.200',borderColor:'color.border',borderWidth:'border.width',borderStyle:'solid',borderRadius:'border.radius'});
function App(){
 const [state,setState]=useState({loading:true});
 const [graph,setGraph]=useState({});
 async function load(){setState({loading:true});try{setState({data:await invoke('incidentEvidence')});}catch{setState({error:true});}}
 async function context(){setGraph({loading:true});try{setGraph({data:await invoke('recentGraphContext')});}catch{setGraph({error:true});}}
 useEffect(()=>{load();},[]);
 const d=state.data;
 return <Stack space="space.300">
 <Heading as="h2">Meefops | Evidence before action</Heading>
 <Inline space="space.100"><Lozenge appearance="default">Read only</Lozenge><Lozenge appearance="inprogress">Human review</Lozenge></Inline>
 <Button onClick={load} isDisabled={state.loading}>Refresh incident</Button>
 {state.loading?<Spinner/>:state.error?<SectionMessage appearance="error" title="Evidence unavailable"><Text>Check Jira access and retry.</Text></SectionMessage>:d?<Stack space="space.200">
 <Box xcss={panel}><Stack space="space.100"><Heading as="h3">{d.evidence.id}: {d.evidence.summary}</Heading><Text>Status: {d.evidence.status}</Text><Text>Priority: {d.evidence.priority}</Text><Text>Updated: {d.evidence.updated}</Text></Stack></Box>
 <Heading as="h3">Verified issue facts</Heading>{d.analysis.facts.map(f=><Text key={f.field}>{f.field}: {f.value} [{f.evidenceId}]</Text>)}
 <Heading as="h3">Hypotheses and evidence gaps</Heading>{d.analysis.hypotheses.map((h,i)=><Box key={i} xcss={panel}><Stack space="space.100"><Text>{h.statement}</Text><Text>Confidence: {h.confidence}</Text><Text>Required: {h.requiredEvidence.join(', ')}</Text></Stack></Box>)}
 <SectionMessage appearance="warning" title="Decision requires review"><Text>{d.analysis.recommendation.action}: {d.analysis.policy.reason}</Text></SectionMessage>
 </Stack>:null}
 <Heading as="h3">Teamwork context</Heading><Text>Recently viewed work is not verified incident evidence.</Text><Button onClick={context} isDisabled={graph.loading}>Load recent context</Button>
 {graph.loading?<Spinner/>:graph.error?<SectionMessage appearance="warning" title="Graph unavailable"><Text>Check permissions or try again.</Text></SectionMessage>:graph.data?<Stack space="space.100">{graph.data.items.length?graph.data.items.map(n=><Text key={n.id}>{n.type}: {n.title}</Text>):<Text>No recent context found.</Text>}{graph.data.hasMore?<Text>Additional results exist.</Text>:null}</Stack>:null}
 </Stack>;
}
ForgeReconciler.render(<App/>);
