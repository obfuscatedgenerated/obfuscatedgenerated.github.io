/*<ollieos>{"name":"echo","description":"Echos a string to the terminal.","usage_suffix":"string","arg_descriptions":{"Arguments:":{"string":"The string to echo."}},"compat":"3.0.0"}</ollieos>*/
var UPNG;
var o={name:"echo",description:"Echos a string to the terminal.",usage_suffix:"string",arg_descriptions:{"Arguments:":{string:"The string to echo."}},compat:"3.0.0",completion:async()=>[],main:async t=>{let{args:e,term:r}=t,n=e.join(" ");return r.writeln(n),0}};export{o as default};
