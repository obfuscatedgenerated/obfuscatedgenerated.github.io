var UPNG;
var i={name:"ipc_fg_test",description:"",usage_suffix:"",arg_descriptions:{},hide_from_help:!0,compat:"3.0.0",completion:async()=>[],main:async n=>{let{kernel:r,term:c}=n,e=r.get_ipc(),t=await e.create_channel("ipc_bg_test");return t?(e.channel_send(t,{message:"Hello from ipc_fg_test!"}),0):(c.writeln("Failed to create IPC channel to service 'ipc_bg_test'."),1)}};export{i as default};
