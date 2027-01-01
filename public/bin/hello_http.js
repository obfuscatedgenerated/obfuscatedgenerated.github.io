/*<ollieos>{"name":"hello_http","description":"Exposes an HTTP server on port 8080 that responds with 'Hello, World!' to any request.","usage_suffix":"","arg_descriptions":{},"compat":"3.0.0","gui":{"display_name":"Hello, HTTP!","starts_in_terminal_window":true}}</ollieos>*/
var UPNG;
var c=(r,e)=>`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hello, World!</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background-color: #111;
            color: #eee;
            padding: 2rem;
        }
        
        hr {
            margin: 2rem 0;
        }
        
        header {
            display: flex;
            align-items: center;
            gap: 2rem;
        }
        
        header img {
            width: 10rem;
        }
    </style>
</head>
<body>
    <header>
        <img src="https://ollieg.codes/public/logo.png" alt="OllieOS Logo" />
    
        <div>
            <h1>Hello, World!</h1>
            <b>This page was served from OllieOS!</b>
        </div>
    </header>
    
    <hr />
    
    <p>Environment: ${r.env}</p>
    <p>Kernel Version: ${r.version}</p>
    <p>Network Manager: ${e}</p>
</body>
</html>`,h={name:"hello_http",description:"Exposes an HTTP server on port 8080 that responds with 'Hello, World!' to any request.",usage_suffix:"",arg_descriptions:{},compat:"3.0.0",gui:{display_name:"Hello, HTTP!",starts_in_terminal_window:!0},completion:async()=>[],main:async r=>{let{term:e,process:s,kernel:n}=r;if(!n.has_network_manager())return e.writeln(`${e.ansi.PREFABS.error}No network manager found. This program requires a network manager to function.${e.ansi.STYLE.reset_all}`),1;let o=n.get_network_manager();return await o.is_up(!0)?((await s.network_listen(8080)).add_event_listener("connection",t=>{t.add_event_listener("data",d=>{let m=new TextDecoder;e.writeln("Received HTTP request:"),e.writeln(m.decode(d))});let i=c(n.get_env_info(),o.get_unique_manager_type_name()),a=new TextEncoder().encode(i),l=a.length;t.send(`HTTP/1.1 200 OK\r
Content-Type: text/html\r
Content-Length: ${l}\r
\r
`),t.send(a),t.close()}),e.writeln("HTTP server started on port 8080. Press any key to stop the server."),await e.wait_for_keypress(),0):(e.writeln(`${e.ansi.PREFABS.error}Network is down!${e.ansi.STYLE.reset_all}`),1)}};export{h as default};
