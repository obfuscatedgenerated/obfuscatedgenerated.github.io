/*<ollieos>{"name":"fingerd","description":"Finger user information service","usage_suffix":"","arg_descriptions":{},"compat":"3.0.0","hide_from_help":true}</ollieos>*/
var UPNG;
var d={name:"fingerd",description:"Finger user information service",usage_suffix:"",arg_descriptions:{},compat:"3.0.0",hide_from_help:!0,completion:async()=>[],main:async m=>{let{term:a,process:t,kernel:o,shell:i}=m;if(!o.has_network_manager())return a.writeln(`${a.ansi.PREFABS.error}No network manager found. This program requires a network manager to function.${a.ansi.STYLE.reset_all}`),1;let n=o.get_fs(),c=async()=>{(await t.network_listen(79)).add_event_listener("connection",async r=>{r.add_event_listener("data",async g=>{if(new TextDecoder().decode(g).trim().replace(/\/W/gi,"")===""){await r.send(`Users logged in:\r
- root\r
`),await r.close();return}let e=`Login: root 			 Name: Unknown\r
`;if(e+=`Directory: /home 		 Shell: ${i?i.name:"None"}\r
\r
`,await n.exists("/home/.project")){let s=await n.read_file("/home/.project");e+=`\r
Project:\r
${s.replace(/\r?\n/g,`\r
`)}\r
`}else e+=`No project.\r
`;if(await n.exists("/home/.plan")){let s=await n.read_file("/home/.plan");e+=`\r
Plan:\r
${s.replace(/\r?\n/g,`\r
`)}\r
`}else e+=`No plan.\r
`;await r.send(e),await r.close()})})};return await o.get_network_manager().is_up()&&await c(),t.network_add_manager_listener("state_change",l=>{l&&c()}),t.detach(),0}};export{d as default};
