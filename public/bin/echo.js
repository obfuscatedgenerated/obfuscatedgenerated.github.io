var UPNG;
var s={name:"echo",description:"Echos a string to the terminal.",usage_suffix:"string",arg_descriptions:{"Arguments:":{string:"The string to echo."}},compat:"3.0.0",completion:async()=>[],main:async t=>{let{args:r,term:e}=t,n=r.join(" ");return e.writeln(n),0}};export{s as default};
