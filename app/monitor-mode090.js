(function(root){'use strict';
function mode(value){return value==='eco'?'eco':'normal';}
function shouldPoll(value,open){return mode(value)==='normal'||open===true;}
if(typeof module!=='undefined')module.exports={mode,shouldPoll};
if(!root?.chrome?.webview)return;
let current=mode(root.__SP_INITIAL_MONITOR_MODE__);
root.spMonitor090={get mode(){return current;},shouldPoll:open=>shouldPoll(current,open)};
function apply(value){const next=mode(value);if(next===current)return;current=next;root.dispatchEvent(new Event('sp-monitor-mode090'));}
root.chrome.webview.addEventListener('message',e=>{if(typeof e.data==='string'&&e.data.startsWith('monitor-mode-state:'))apply(e.data.slice('monitor-mode-state:'.length));});
root.spMonitor090.set=value=>{apply(value);root.chrome.webview.postMessage('monitor-mode:'+current);};
})(typeof window==='undefined'?null:window);
