import React, {useEffect,useState} from 'react';
import ForgeReconciler,{Text,Stack,Heading} from '@forge/react';
import {invoke} from '@forge/bridge';
function App(){
 const [state,setState]=useState({loading:true});
 useEffect(()=>{invoke('incidentEvidence').then(data=>setState({data})).catch(()=>setState({error:true}));},[]);
 return <Stack space="space.200"><Heading as="h2">Incident evidence</Heading>{state.loading?<Text>Loading Jira evidence…</Text>:state.error?<Text>Evidence unavailable. Check access and retry.</Text>:<><Text>{state.data.id}: {state.data.summary}</Text><Text>Status: {state.data.status}</Text><Text>Priority: {state.data.priority}</Text><Text>Updated: {state.data.updated}</Text></>}</Stack>;
}
ForgeReconciler.render(<App/>);
