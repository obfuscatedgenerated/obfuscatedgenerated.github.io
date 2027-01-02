/*<ollieos>{"name":"changelog","description":"Shows the latest, specific, or all changelog entries.","usage_suffix":"[-h] [latest|all|<version>]","arg_descriptions":{"latest|all|<version>":"The version to show. If omitted, shows the latest. It will round down patch versions unless they have a specific entry."},"compat":"3.0.0"}</ollieos>*/
var UPNG;
var Jr=Object.create;var ke=Object.defineProperty;var Zr=Object.getOwnPropertyDescriptor;var Qr=Object.getOwnPropertyNames;var es=Object.getPrototypeOf,ts=Object.prototype.hasOwnProperty;var m=(t,e)=>()=>{try{return e||t((e={exports:{}}).exports,e),e.exports}catch(r){throw e=0,r}};var rs=(t,e,r,s)=>{if(e&&typeof e=="object"||typeof e=="function")for(let n of Qr(e))!ts.call(t,n)&&n!==r&&ke(t,n,{get:()=>e[n],enumerable:!(s=Zr(e,n))||s.enumerable});return t};var ss=(t,e,r)=>(r=t!=null?Jr(es(t)):{},rs(e||!t||!t.__esModule?ke(r,"default",{value:t,enumerable:!0}):r,t));var O=m((Jo,We)=>{"use strict";var ys="2.0.0",$s=Number.MAX_SAFE_INTEGER||9007199254740991,Cs=16,xs=250,Is=["	",`
`,"\v","\f","\r"," ","\xA0","\u1680","\u2000","\u2001","\u2002","\u2003","\u2004","\u2005","\u2006","\u2007","\u2008","\u2009","\u200A","\u2028","\u2029","\u202F","\u205F","\u3000","\uFEFF"],vs=["major","premajor","minor","preminor","patch","prepatch","prerelease"];We.exports={MAX_LENGTH:256,MAX_SAFE_COMPONENT_LENGTH:Cs,MAX_SAFE_BUILD_LENGTH:xs,MAX_SAFE_INTEGER:$s,WHITESPACE_CHARACTERS:Is,RELEASE_TYPES:vs,SEMVER_SPEC_VERSION:ys,FLAG_INCLUDE_PRERELEASE:1,FLAG_LOOSE:2}});var q=m((Zo,Me)=>{"use strict";var _s=typeof process=="object"&&process.env&&process.env.NODE_DEBUG&&/\bsemver\b/i.test(process.env.NODE_DEBUG)?(...t)=>console.error("SEMVER",...t):()=>{};Me.exports=_s});var N=m((S,ze)=>{"use strict";var{MAX_SAFE_COMPONENT_LENGTH:ce,MAX_SAFE_BUILD_LENGTH:Rs,MAX_LENGTH:Ss}=O(),Ds=q();S=ze.exports={};var bs=S.re=[],Bs=S.safeRe=[],c=S.src=[],Ts=S.safeSrc=[],p=S.t={},Os=0,pe="[a-zA-Z0-9-]",Ls=[["\\s",1],["\\d",Ss],[pe,Rs]],Ns=t=>{for(let[e,r]of Ls)t=t.split(`${e}*`).join(`${e}{0,${r}}`).split(`${e}+`).join(`${e}{1,${r}}`);return t},E=(t,e,r)=>{let s=Ns(e),n=Os++;Ds(t,n,e),p[t]=n,c[n]=e,Ts[n]=s,bs[n]=new RegExp(e,r?"g":void 0),Bs[n]=new RegExp(s,r?"g":void 0)};E("NUMERICIDENTIFIER","0|[1-9]\\d*");E("NUMERICIDENTIFIERLOOSE","\\d+");E("NONNUMERICIDENTIFIER",`\\d*[a-zA-Z-]${pe}*`);E("MAINVERSION",`(${c[p.NUMERICIDENTIFIER]})\\.(${c[p.NUMERICIDENTIFIER]})\\.(${c[p.NUMERICIDENTIFIER]})`);E("MAINVERSIONLOOSE",`(${c[p.NUMERICIDENTIFIERLOOSE]})\\.(${c[p.NUMERICIDENTIFIERLOOSE]})\\.(${c[p.NUMERICIDENTIFIERLOOSE]})`);E("PRERELEASEIDENTIFIER",`(?:${c[p.NONNUMERICIDENTIFIER]}|${c[p.NUMERICIDENTIFIER]})`);E("PRERELEASEIDENTIFIERLOOSE",`(?:${c[p.NONNUMERICIDENTIFIER]}|${c[p.NUMERICIDENTIFIERLOOSE]})`);E("PRERELEASE",`(?:-(${c[p.PRERELEASEIDENTIFIER]}(?:\\.${c[p.PRERELEASEIDENTIFIER]})*))`);E("PRERELEASELOOSE",`(?:-?(${c[p.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${c[p.PRERELEASEIDENTIFIERLOOSE]})*))`);E("BUILDIDENTIFIER",`${pe}+`);E("BUILD",`(?:\\+(${c[p.BUILDIDENTIFIER]}(?:\\.${c[p.BUILDIDENTIFIER]})*))`);E("FULLPLAIN",`v?${c[p.MAINVERSION]}${c[p.PRERELEASE]}?${c[p.BUILD]}?`);E("FULL",`^${c[p.FULLPLAIN]}$`);E("LOOSEPLAIN",`[v=\\s]*${c[p.MAINVERSIONLOOSE]}${c[p.PRERELEASELOOSE]}?${c[p.BUILD]}?`);E("LOOSE",`^${c[p.LOOSEPLAIN]}$`);E("GTLT","((?:<|>)?=?)");E("XRANGEIDENTIFIERLOOSE",`${c[p.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);E("XRANGEIDENTIFIER",`${c[p.NUMERICIDENTIFIER]}|x|X|\\*`);E("XRANGEPLAIN",`[v=\\s]*(${c[p.XRANGEIDENTIFIER]})(?:\\.(${c[p.XRANGEIDENTIFIER]})(?:\\.(${c[p.XRANGEIDENTIFIER]})(?:${c[p.PRERELEASE]})?${c[p.BUILD]}?)?)?`);E("XRANGEPLAINLOOSE",`[v=\\s]*(${c[p.XRANGEIDENTIFIERLOOSE]})(?:\\.(${c[p.XRANGEIDENTIFIERLOOSE]})(?:\\.(${c[p.XRANGEIDENTIFIERLOOSE]})(?:${c[p.PRERELEASELOOSE]})?${c[p.BUILD]}?)?)?`);E("XRANGE",`^${c[p.GTLT]}\\s*${c[p.XRANGEPLAIN]}$`);E("XRANGELOOSE",`^${c[p.GTLT]}\\s*${c[p.XRANGEPLAINLOOSE]}$`);E("COERCEPLAIN",`(^|[^\\d])(\\d{1,${ce}})(?:\\.(\\d{1,${ce}}))?(?:\\.(\\d{1,${ce}}))?`);E("COERCE",`${c[p.COERCEPLAIN]}(?:$|[^\\d])`);E("COERCEFULL",c[p.COERCEPLAIN]+`(?:${c[p.PRERELEASE]})?(?:${c[p.BUILD]})?(?:$|[^\\d])`);E("COERCERTL",c[p.COERCE],!0);E("COERCERTLFULL",c[p.COERCEFULL],!0);E("LONETILDE","(?:~>?)");E("TILDETRIM",`(\\s*)${c[p.LONETILDE]}\\s+`,!0);S.tildeTrimReplace="$1~";E("TILDE",`^${c[p.LONETILDE]}${c[p.XRANGEPLAIN]}$`);E("TILDELOOSE",`^${c[p.LONETILDE]}${c[p.XRANGEPLAINLOOSE]}$`);E("LONECARET","(?:\\^)");E("CARETTRIM",`(\\s*)${c[p.LONECARET]}\\s+`,!0);S.caretTrimReplace="$1^";E("CARET",`^${c[p.LONECARET]}${c[p.XRANGEPLAIN]}$`);E("CARETLOOSE",`^${c[p.LONECARET]}${c[p.XRANGEPLAINLOOSE]}$`);E("COMPARATORLOOSE",`^${c[p.GTLT]}\\s*(${c[p.LOOSEPLAIN]})$|^$`);E("COMPARATOR",`^${c[p.GTLT]}\\s*(${c[p.FULLPLAIN]})$|^$`);E("COMPARATORTRIM",`(\\s*)${c[p.GTLT]}\\s*(${c[p.LOOSEPLAIN]}|${c[p.XRANGEPLAIN]})`,!0);S.comparatorTrimReplace="$1$2$3";E("HYPHENRANGE",`^\\s*(${c[p.XRANGEPLAIN]})\\s+-\\s+(${c[p.XRANGEPLAIN]})\\s*$`);E("HYPHENRANGELOOSE",`^\\s*(${c[p.XRANGEPLAINLOOSE]})\\s+-\\s+(${c[p.XRANGEPLAINLOOSE]})\\s*$`);E("STAR","(<|>)?=?\\s*\\*");E("GTE0","^\\s*>=\\s*0\\.0\\.0\\s*$");E("GTE0PRE","^\\s*>=\\s*0\\.0\\.0-0\\s*$")});var K=m((Qo,Ye)=>{"use strict";var ks=Object.freeze({loose:!0}),Ps=Object.freeze({}),qs=t=>t?typeof t!="object"?ks:t:Ps;Ye.exports=qs});var he=m((ea,Ze)=>{"use strict";var Ke=/^[0-9]+$/,Je=(t,e)=>{if(typeof t=="number"&&typeof e=="number")return t===e?0:t<e?-1:1;let r=Ke.test(t),s=Ke.test(e);return r&&s&&(t=+t,e=+e),t===e?0:r&&!s?-1:s&&!r?1:t<e?-1:1},js=(t,e)=>Je(e,t);Ze.exports={compareIdentifiers:Je,rcompareIdentifiers:js}});var w=m((ta,et)=>{"use strict";var J=q(),{MAX_LENGTH:Qe,MAX_SAFE_INTEGER:Z}=O(),{safeRe:Q,t:ee}=N(),Gs=K(),{compareIdentifiers:de}=he(),Us=(t,e)=>{let r=e.split(".");if(r.length>t.length)return!1;for(let s=0;s<r.length;s++)if(de(t[s],r[s])!==0)return!1;return!0},fe=class t{constructor(e,r){if(r=Gs(r),e instanceof t){if(e.loose===!!r.loose&&e.includePrerelease===!!r.includePrerelease)return e;e=e.version}else if(typeof e!="string")throw new TypeError(`Invalid version. Must be a string. Got type "${typeof e}".`);if(e.length>Qe)throw new TypeError(`version is longer than ${Qe} characters`);J("SemVer",e,r),this.options=r,this.loose=!!r.loose,this.includePrerelease=!!r.includePrerelease;let s=e.trim().match(r.loose?Q[ee.LOOSE]:Q[ee.FULL]);if(!s)throw new TypeError(`Invalid Version: ${e}`);if(this.raw=e,this.major=+s[1],this.minor=+s[2],this.patch=+s[3],this.major>Z||this.major<0)throw new TypeError("Invalid major version");if(this.minor>Z||this.minor<0)throw new TypeError("Invalid minor version");if(this.patch>Z||this.patch<0)throw new TypeError("Invalid patch version");s[4]?this.prerelease=s[4].split(".").map(n=>{if(/^[0-9]+$/.test(n)){let i=+n;if(i>=0&&i<Z)return i}return n}):this.prerelease=[],this.build=s[5]?s[5].split("."):[],this.format()}format(){return this.version=`${this.major}.${this.minor}.${this.patch}`,this.prerelease.length&&(this.version+=`-${this.prerelease.join(".")}`),this.version}toString(){return this.version}compare(e){if(J("SemVer.compare",this.version,this.options,e),!(e instanceof t)){if(typeof e=="string"&&e===this.version)return 0;e=new t(e,this.options)}return e.version===this.version?0:this.compareMain(e)||this.comparePre(e)}compareMain(e){return e instanceof t||(e=new t(e,this.options)),this.major<e.major?-1:this.major>e.major?1:this.minor<e.minor?-1:this.minor>e.minor?1:this.patch<e.patch?-1:this.patch>e.patch?1:0}comparePre(e){if(e instanceof t||(e=new t(e,this.options)),this.prerelease.length&&!e.prerelease.length)return-1;if(!this.prerelease.length&&e.prerelease.length)return 1;if(!this.prerelease.length&&!e.prerelease.length)return 0;let r=0;do{let s=this.prerelease[r],n=e.prerelease[r];if(J("prerelease compare",r,s,n),s===void 0&&n===void 0)return 0;if(n===void 0)return 1;if(s===void 0)return-1;if(s===n)continue;return de(s,n)}while(++r)}compareBuild(e){e instanceof t||(e=new t(e,this.options));let r=0;do{let s=this.build[r],n=e.build[r];if(J("build compare",r,s,n),s===void 0&&n===void 0)return 0;if(n===void 0)return 1;if(s===void 0)return-1;if(s===n)continue;return de(s,n)}while(++r)}inc(e,r,s){if(e.startsWith("pre")){if(!r&&s===!1)throw new Error("invalid increment argument: identifier is empty");if(r){let n=`-${r}`.match(this.options.loose?Q[ee.PRERELEASELOOSE]:Q[ee.PRERELEASE]);if(!n||n[1]!==r)throw new Error(`invalid identifier: ${r}`)}}switch(e){case"premajor":this.prerelease.length=0,this.patch=0,this.minor=0,this.major++,this.inc("pre",r,s);break;case"preminor":this.prerelease.length=0,this.patch=0,this.minor++,this.inc("pre",r,s);break;case"prepatch":this.prerelease.length=0,this.inc("patch",r,s),this.inc("pre",r,s);break;case"prerelease":this.prerelease.length===0&&this.inc("patch",r,s),this.inc("pre",r,s);break;case"release":if(this.prerelease.length===0)throw new Error(`version ${this.raw} is not a prerelease`);this.prerelease.length=0;break;case"major":(this.minor!==0||this.patch!==0||this.prerelease.length===0)&&this.major++,this.minor=0,this.patch=0,this.prerelease=[];break;case"minor":(this.patch!==0||this.prerelease.length===0)&&this.minor++,this.patch=0,this.prerelease=[];break;case"patch":this.prerelease.length===0&&this.patch++,this.prerelease=[];break;case"pre":{let n=Number(s)?1:0;if(this.prerelease.length===0)this.prerelease=[n];else{let i=this.prerelease.length;for(;--i>=0;)typeof this.prerelease[i]=="number"&&(this.prerelease[i]++,i=-2);if(i===-1){if(r===this.prerelease.join(".")&&s===!1)throw new Error("invalid increment argument: identifier already exists");this.prerelease.push(n)}}if(r){let i=[r,n];if(s===!1&&(i=[r]),Us(this.prerelease,r)){let o=this.prerelease[r.split(".").length];isNaN(o)&&(this.prerelease=i)}else this.prerelease=i}break}default:throw new Error(`invalid increment argument: ${e}`)}return this.raw=this.format(),this.build.length&&(this.raw+=`+${this.build.join(".")}`),this}};et.exports=fe});var B=m((ra,rt)=>{"use strict";var tt=w(),Vs=(t,e,r=!1)=>{if(t instanceof tt)return t;try{return new tt(t,e)}catch(s){if(!r)return null;throw s}};rt.exports=Vs});var nt=m((sa,st)=>{"use strict";var Xs=B(),Hs=(t,e)=>{let r=Xs(t,e);return r?r.version:null};st.exports=Hs});var ot=m((na,it)=>{"use strict";var Ws=B(),Ms=(t,e)=>{let r=Ws(t.trim().replace(/^[=v]+/,""),e);return r?r.version:null};it.exports=Ms});var lt=m((ia,ut)=>{"use strict";var at=w(),zs=(t,e,r,s,n)=>{typeof r=="string"&&(n=s,s=r,r=void 0);try{return new at(t instanceof at?t.version:t,r).inc(e,s,n).version}catch{return null}};ut.exports=zs});var ht=m((oa,pt)=>{"use strict";var ct=B(),Ys=(t,e)=>{let r=ct(t,null,!0),s=ct(e,null,!0),n=r.compare(s);if(n===0)return null;let i=n>0,o=i?r:s,a=i?s:r,l=!!o.prerelease.length;if(!!a.prerelease.length&&!l){if(!a.patch&&!a.minor)return"major";if(a.compareMain(o)===0)return a.minor&&!a.patch?"minor":"patch"}let f=l?"pre":"";return r.major!==s.major?f+"major":r.minor!==s.minor?f+"minor":r.patch!==s.patch?f+"patch":"prerelease"};pt.exports=Ys});var ft=m((aa,dt)=>{"use strict";var Ks=w(),Js=(t,e)=>new Ks(t,e).major;dt.exports=Js});var Et=m((ua,mt)=>{"use strict";var Zs=w(),Qs=(t,e)=>new Zs(t,e).minor;mt.exports=Qs});var At=m((la,gt)=>{"use strict";var en=w(),tn=(t,e)=>new en(t,e).patch;gt.exports=tn});var wt=m((ca,Ft)=>{"use strict";var rn=B(),sn=(t,e)=>{let r=rn(t,e);return r&&r.prerelease.length?r.prerelease:null};Ft.exports=sn});var v=m((pa,$t)=>{"use strict";var yt=w(),nn=(t,e,r)=>new yt(t,r).compare(new yt(e,r));$t.exports=nn});var xt=m((ha,Ct)=>{"use strict";var on=v(),an=(t,e,r)=>on(e,t,r);Ct.exports=an});var vt=m((da,It)=>{"use strict";var un=v(),ln=(t,e)=>un(t,e,!0);It.exports=ln});var te=m((fa,Rt)=>{"use strict";var _t=w(),cn=(t,e,r)=>{let s=new _t(t,r),n=new _t(e,r);return s.compare(n)||s.compareBuild(n)};Rt.exports=cn});var Dt=m((ma,St)=>{"use strict";var pn=te(),hn=(t,e)=>t.sort((r,s)=>pn(r,s,e));St.exports=hn});var Bt=m((Ea,bt)=>{"use strict";var dn=te(),fn=(t,e)=>t.sort((r,s)=>dn(s,r,e));bt.exports=fn});var j=m((ga,Tt)=>{"use strict";var mn=v(),En=(t,e,r)=>mn(t,e,r)>0;Tt.exports=En});var re=m((Aa,Ot)=>{"use strict";var gn=v(),An=(t,e,r)=>gn(t,e,r)<0;Ot.exports=An});var me=m((Fa,Lt)=>{"use strict";var Fn=v(),wn=(t,e,r)=>Fn(t,e,r)===0;Lt.exports=wn});var Ee=m((wa,Nt)=>{"use strict";var yn=v(),$n=(t,e,r)=>yn(t,e,r)!==0;Nt.exports=$n});var se=m((ya,kt)=>{"use strict";var Cn=v(),xn=(t,e,r)=>Cn(t,e,r)>=0;kt.exports=xn});var ne=m(($a,Pt)=>{"use strict";var In=v(),vn=(t,e,r)=>In(t,e,r)<=0;Pt.exports=vn});var ge=m((Ca,qt)=>{"use strict";var _n=me(),Rn=Ee(),Sn=j(),Dn=se(),bn=re(),Bn=ne(),Tn=(t,e,r,s)=>{switch(e){case"===":return typeof t=="object"&&(t=t.version),typeof r=="object"&&(r=r.version),t===r;case"!==":return typeof t=="object"&&(t=t.version),typeof r=="object"&&(r=r.version),t!==r;case"":case"=":case"==":return _n(t,r,s);case"!=":return Rn(t,r,s);case">":return Sn(t,r,s);case">=":return Dn(t,r,s);case"<":return bn(t,r,s);case"<=":return Bn(t,r,s);default:throw new TypeError(`Invalid operator: ${e}`)}};qt.exports=Tn});var Gt=m((xa,jt)=>{"use strict";var On=w(),Ln=B(),{safeRe:ie,t:oe}=N(),Nn=(t,e)=>{if(t instanceof On)return t;if(typeof t=="number"&&(t=String(t)),typeof t!="string")return null;e=e||{};let r=null;if(!e.rtl)r=t.match(e.includePrerelease?ie[oe.COERCEFULL]:ie[oe.COERCE]);else{let l=e.includePrerelease?ie[oe.COERCERTLFULL]:ie[oe.COERCERTL],u;for(;(u=l.exec(t))&&(!r||r.index+r[0].length!==t.length);)(!r||u.index+u[0].length!==r.index+r[0].length)&&(r=u),l.lastIndex=u.index+u[1].length+u[2].length;l.lastIndex=-1}if(r===null)return null;let s=r[2],n=r[3]||"0",i=r[4]||"0",o=e.includePrerelease&&r[5]?`-${r[5]}`:"",a=e.includePrerelease&&r[6]?`+${r[6]}`:"";return Ln(`${s}.${n}.${i}${o}${a}`,e)};jt.exports=Nn});var Vt=m((Ia,Ut)=>{"use strict";var kn=B(),Pn=O(),qn=w(),jn=(t,e,r)=>{if(!Pn.RELEASE_TYPES.includes(e))return null;let s=Gn(t,r);return s&&Un(s,e)},Gn=(t,e)=>{let r=t instanceof qn?t.version:t;return kn(r,e)},Un=(t,e)=>{if(Vn(e))return t.version;switch(t.prerelease=[],e){case"major":t.minor=0,t.patch=0;break;case"minor":t.patch=0;break}return t.format()},Vn=t=>t.startsWith("pre");Ut.exports=jn});var Ht=m((va,Xt)=>{"use strict";var Ae=class{constructor(){this.max=1e3,this.map=new Map}get(e){let r=this.map.get(e);if(r!==void 0)return this.map.delete(e),this.map.set(e,r),r}delete(e){return this.map.delete(e)}set(e,r){if(!this.delete(e)&&r!==void 0){if(this.map.size>=this.max){let n=this.map.keys().next().value;this.delete(n)}this.map.set(e,r)}return this}};Xt.exports=Ae});var sr=m((_a,rr)=>{"use strict";var{MAX_LENGTH:we,MAX_SAFE_BUILD_LENGTH:Yt,WHITESPACE_CHARACTERS:Xn}=O(),Kt=new Uint8Array(65536);for(let t of Xn)Kt[t.charCodeAt(0)]=1;var ye=t=>t!==void 0&&Kt[t.charCodeAt(0)]===1,Wt=t=>t==="v"||t==="="||ye(t),G=t=>t!==void 0&&t>="0"&&t<="9",Jt=t=>t!==void 0&&(t>="a"&&t<="z"||t>="A"&&t<="Z"),Zt=t=>G(t)||Jt(t)||t==="-",$e=t=>G(t)||t==="x"||t==="X"||t==="*",Qt=(t,e,r,s)=>{if(!G(t[e]))return e;if(e>=s.start&&e<s.end)return Math.min(e+r,s.end);if(e>=s.previousStart&&e<s.previousEnd)return Math.min(e+r,s.previousEnd);let n=e+1;for(;G(t[n]);)n++;return s.previousStart=s.start,s.previousEnd=s.end,s.start=e,s.end=n,Math.min(e+r,n)},Ce=(t,e,r,s)=>!r&&t[e]==="0"?e+1:Qt(t,e,r?we:we+1,s),Fe=(t,e,r,s)=>{let n=Qt(t,e,we,s);if(Jt(t[n])||t[n]==="-"){let i=n+1,o=i+Yt;for(;i<o&&Zt(t[i]);)i++;return i}return Ce(t,e,r,s)},er=(t,e,r,s)=>{let n=t[e]==="-";if(!r&&!n)return e;let i=e+(n?1:0),o=Fe(t,i,r,s);if(o===i){if(!r||!n)return e;o=Fe(t,e,r,s)}for(;t[o]===".";){let a=Fe(t,o+1,r,s);if(a===o+1)break;o=a}return o},Mt=(t,e)=>{let r=e;for(;r-e<Yt&&Zt(t[r]);)r++;return r},tr=(t,e)=>{if(t[e]!=="+")return e;let r=Mt(t,e+1);if(r===e+1)return e;for(;t[r]===".";){let s=Mt(t,r+1);if(s===r+1)break;r=s}return r},Hn=(t,e,r)=>{let s=e;for(let i=0;i<3;i++){let o=Ce(t,s,!0,r);if(o===s)return e;if(s=o,i<2){if(t[s]!==".")return e;s++}}let n=er(t,s,!0,r);return tr(t,n)},zt=(t,e,r)=>G(t[e])?Ce(t,e,!1,r):$e(t[e])?e+1:e,Wn=(t,e,r)=>{let s=zt(t,e,r);for(let i=0;i<2;i++){if(t[s]!==".")return s;let o=zt(t,s+1,r);if(o===s+1)return s;s=o}let n=er(t,s,!1,r);return tr(t,n)},Mn=(t,e,r)=>{let s=Hn(t,e,r);return s!==e?s:Wn(t,e,r)},zn=(t,e)=>{let r=e;return ye(t[r])&&r++,(t[r]==="<"||t[r]===">")&&r++,t[r]==="="&&r++,ye(t[r])?r:-1},Yn=t=>{let e="",r=0,s=0,n={start:-1,end:-1,previousStart:-1,previousEnd:-1};for(;s<t.length;){let i=s;if(t[s]==="<"||t[s]===">")s++;else if(!Wt(t[s])&&!$e(t[s])){s++;continue}for(;s<t.length&&Wt(t[s]);)s++;if(!$e(t[s]))continue;let o=zn(t,i);o!==-1&&(e+=t.slice(r,o),r=o+1),s=Mn(t,s,n)}return e+t.slice(r)};rr.exports=Yn});var _=m((Ra,ar)=>{"use strict";var Kn=/\s+/g,xe=class t{constructor(e,r){if(r=Zn(r),e instanceof t)return e.loose===!!r.loose&&e.includePrerelease===!!r.includePrerelease?e:new t(e.raw,r);if(e instanceof Ie)return this.raw=e.value,this.set=[[e]],this.formatted=void 0,this;if(this.options=r,this.loose=!!r.loose,this.includePrerelease=!!r.includePrerelease,this.raw=e.trim().replace(Kn," "),this.set=this.raw.split("||").map(s=>this.parseRange(s.trim())).filter(s=>s.length),!this.set.length)throw new TypeError(`Invalid SemVer Range: ${this.raw}`);if(this.set.length>1){let s=this.set[0];if(this.set=this.set.filter(n=>!ir(n[0])),this.set.length===0)this.set=[s];else if(this.set.length>1){for(let n of this.set)if(n.length===1&&ai(n[0])){this.set=[n];break}}}this.formatted=void 0}get range(){if(this.formatted===void 0){this.formatted="";for(let e=0;e<this.set.length;e++){e>0&&(this.formatted+="||");let r=this.set[e];for(let s=0;s<r.length;s++)s>0&&(this.formatted+=" "),this.formatted+=r[s].toString().trim()}}return this.formatted}format(){return this.range}toString(){return this.range}parseRange(e){e=e.replace(oi,"");let s=((this.options.includePrerelease&&ni)|(this.options.loose&&ii))+":"+e,n=nr.get(s);if(n)return n;let i=this.options.loose,o=i?x[$.HYPHENRANGELOOSE]:x[$.HYPHENRANGE];e=e.replace(o,Ai(this.options.includePrerelease)),A("hyphen replace",e),e=ei(e),A("comparator trim",e),e=e.replace(x[$.TILDETRIM],ri),A("tilde trim",e),e=e.replace(x[$.CARETTRIM],si),A("caret trim",e);let a=e.split(" ").map(d=>ui(d,this.options)).join(" ").split(/\s+/).map(d=>gi(d,this.options));i&&(a=a.filter(d=>(A("loose invalid filter",d,this.options),!!d.match(x[$.COMPARATORLOOSE])))),A("range list",a);let l=new Map,u=a.map(d=>new Ie(d,this.options));for(let d of u){if(ir(d))return[d];l.set(d.value,d)}l.size>1&&l.has("")&&l.delete("");let f=[...l.values()];return nr.set(s,f),f}intersects(e,r){if(!(e instanceof t))throw new TypeError("a Range is required");return this.set.some(s=>or(s,r)&&e.set.some(n=>or(n,r)&&s.every(i=>n.every(o=>i.intersects(o,r)))))}test(e){if(!e)return!1;if(typeof e=="string")try{e=new Qn(e,this.options)}catch{return!1}for(let r=0;r<this.set.length;r++)if(Fi(this.set[r],e,this.options))return!0;return!1}};ar.exports=xe;var Jn=Ht(),nr=new Jn,Zn=K(),Ie=U(),A=q(),Qn=w(),ei=sr(),{safeRe:x,src:ti,t:$,tildeTrimReplace:ri,caretTrimReplace:si}=N(),{FLAG_INCLUDE_PRERELEASE:ni,FLAG_LOOSE:ii}=O(),oi=new RegExp(ti[$.BUILD],"g"),ir=t=>t.value==="<0.0.0-0",ai=t=>t.value==="",or=(t,e)=>{let r=!0,s=t.slice(),n=s.pop();for(;r&&s.length;)r=s.every(i=>n.intersects(i,e)),n=s.pop();return r},ui=(t,e)=>(t=t.replace(x[$.BUILD],""),A("comp",t,e),t=hi(t,e),A("caret",t),t=ci(t,e),A("tildes",t),t=fi(t,e),A("xrange",t),t=Ei(t,e),A("stars",t),t),F=t=>!t||t.toLowerCase()==="x"||t==="*",li=(t,e,r)=>F(t)&&!F(e)||F(e)&&r&&!F(r),ci=(t,e)=>t.trim().split(/\s+/).map(r=>pi(r,e)).join(" "),pi=(t,e)=>{let r=e.loose?x[$.TILDELOOSE]:x[$.TILDE],s=e.includePrerelease?"-0":"";return t.replace(r,(n,i,o,a,l)=>{A("tilde",t,n,i,o,a,l);let u;return F(i)?u="":F(o)?u=`>=${i}.0.0${s} <${+i+1}.0.0-0`:F(a)?u=`>=${i}.${o}.0${s} <${i}.${+o+1}.0-0`:l?(A("replaceTilde pr",l),u=`>=${i}.${o}.${a}-${l} <${i}.${+o+1}.0-0`):u=`>=${i}.${o}.${a} <${i}.${+o+1}.0-0`,A("tilde return",u),u})},hi=(t,e)=>t.trim().split(/\s+/).map(r=>di(r,e)).join(" "),di=(t,e)=>{A("caret",t,e);let r=e.loose?x[$.CARETLOOSE]:x[$.CARET],s=e.includePrerelease?"-0":"";return t.replace(r,(n,i,o,a,l)=>{A("caret",t,n,i,o,a,l);let u;return F(i)?u="":F(o)?u=`>=${i}.0.0${s} <${+i+1}.0.0-0`:F(a)?i==="0"?u=`>=${i}.${o}.0${s} <${i}.${+o+1}.0-0`:u=`>=${i}.${o}.0${s} <${+i+1}.0.0-0`:l?(A("replaceCaret pr",l),i==="0"?o==="0"?u=`>=${i}.${o}.${a}-${l} <${i}.${o}.${+a+1}-0`:u=`>=${i}.${o}.${a}-${l} <${i}.${+o+1}.0-0`:u=`>=${i}.${o}.${a}-${l} <${+i+1}.0.0-0`):(A("no pr"),i==="0"?o==="0"?u=`>=${i}.${o}.${a} <${i}.${o}.${+a+1}-0`:u=`>=${i}.${o}.${a} <${i}.${+o+1}.0-0`:u=`>=${i}.${o}.${a} <${+i+1}.0.0-0`),A("caret return",u),u})},fi=(t,e)=>(A("replaceXRanges",t,e),t.split(/\s+/).map(r=>mi(r,e)).join(" ")),mi=(t,e)=>{t=t.trim();let r=e.loose?x[$.XRANGELOOSE]:x[$.XRANGE];return t.replace(r,(s,n,i,o,a,l)=>{if(A("xRange",t,s,n,i,o,a,l),li(i,o,a))return t;let u=F(i),f=u||F(o),d=f||F(a),g=d;return n==="="&&g&&(n=""),l=e.includePrerelease?"-0":"",u?n===">"||n==="<"?s="<0.0.0-0":s="*":n&&g?(f&&(o=0),a=0,n===">"?(n=">=",f?(i=+i+1,o=0,a=0):(o=+o+1,a=0)):n==="<="&&(n="<",f?i=+i+1:o=+o+1),n==="<"&&(l="-0"),s=`${n+i}.${o}.${a}${l}`):f?s=`>=${i}.0.0${l} <${+i+1}.0.0-0`:d&&(s=`>=${i}.${o}.0${l} <${i}.${+o+1}.0-0`),A("xRange return",s),s})},Ei=(t,e)=>(A("replaceStars",t,e),t.trim().replace(x[$.STAR],"")),gi=(t,e)=>(A("replaceGTE0",t,e),t.trim().replace(x[e.includePrerelease?$.GTE0PRE:$.GTE0],"")),Ai=t=>(e,r,s,n,i,o,a,l,u,f,d,g)=>(F(s)?r="":F(n)?r=`>=${s}.0.0${t?"-0":""}`:F(i)?r=`>=${s}.${n}.0${t?"-0":""}`:o?r=`>=${r}`:r=`>=${r}${t?"-0":""}`,F(u)?l="":F(f)?l=`<${+u+1}.0.0-0`:F(d)?l=`<${u}.${+f+1}.0-0`:g?l=`<=${u}.${f}.${d}-${g}`:t?l=`<${u}.${f}.${+d+1}-0`:l=`<=${l}`,`${r} ${l}`.trim()),Fi=(t,e,r)=>{for(let s=0;s<t.length;s++)if(!t[s].test(e))return!1;if(e.prerelease.length&&!r.includePrerelease){for(let s=0;s<t.length;s++)if(A(t[s].semver),t[s].semver!==Ie.ANY&&t[s].semver.prerelease.length>0){let n=t[s].semver;if(n.major===e.major&&n.minor===e.minor&&n.patch===e.patch)return!0}return!1}return!0}});var U=m((Sa,dr)=>{"use strict";var V=Symbol("SemVer ANY"),Re=class t{static get ANY(){return V}constructor(e,r){if(r=ur(r),e instanceof t){if(e.loose===!!r.loose)return e;e=e.value}e=e.trim().split(/\s+/).join(" "),_e("comparator",e,r),this.options=r,this.loose=!!r.loose,this.parse(e),this.semver===V?this.value="":this.value=this.operator+this.semver.version,_e("comp",this)}parse(e){let r=this.options.loose?lr[cr.COMPARATORLOOSE]:lr[cr.COMPARATOR],s=e.match(r);if(!s)throw new TypeError(`Invalid comparator: ${e}`);this.operator=s[1]!==void 0?s[1]:"",this.operator==="="&&(this.operator=""),s[2]?this.semver=new pr(s[2],this.options.loose):this.semver=V}toString(){return this.value}test(e){if(_e("Comparator.test",e,this.options.loose),this.semver===V||e===V)return!0;if(typeof e=="string")try{e=new pr(e,this.options)}catch{return!1}return ve(e,this.operator,this.semver,this.options)}intersects(e,r){if(!(e instanceof t))throw new TypeError("a Comparator is required");return this.operator===""?this.value===""?!0:new hr(e.value,r).test(this.value):e.operator===""?e.value===""?!0:new hr(this.value,r).test(e.semver):(r=ur(r),r.includePrerelease&&(this.value==="<0.0.0-0"||e.value==="<0.0.0-0")||!r.includePrerelease&&(this.value.startsWith("<0.0.0")||e.value.startsWith("<0.0.0"))?!1:!!(this.operator.startsWith(">")&&e.operator.startsWith(">")||this.operator.startsWith("<")&&e.operator.startsWith("<")||this.semver.version===e.semver.version&&this.operator.includes("=")&&e.operator.includes("=")||ve(this.semver,"<",e.semver,r)&&this.operator.startsWith(">")&&e.operator.startsWith("<")||ve(this.semver,">",e.semver,r)&&this.operator.startsWith("<")&&e.operator.startsWith(">")))}};dr.exports=Re;var ur=K(),{safeRe:lr,t:cr}=N(),ve=ge(),_e=q(),pr=w(),hr=_()});var X=m((Da,fr)=>{"use strict";var wi=_(),yi=(t,e,r)=>{try{e=new wi(e,r)}catch{return!1}return e.test(t)};fr.exports=yi});var Er=m((ba,mr)=>{"use strict";var $i=_(),Ci=(t,e)=>new $i(t,e).set.map(r=>r.map(s=>s.value).join(" ").trim().split(" "));mr.exports=Ci});var Ar=m((Ba,gr)=>{"use strict";var xi=w(),Ii=_(),vi=(t,e,r)=>{let s=null,n=null,i=null;try{i=new Ii(e,r)}catch{return null}return t.forEach(o=>{i.test(o)&&(!s||n.compare(o)===-1)&&(s=o,n=new xi(s,r))}),s};gr.exports=vi});var wr=m((Ta,Fr)=>{"use strict";var _i=w(),Ri=_(),Si=(t,e,r)=>{let s=null,n=null,i=null;try{i=new Ri(e,r)}catch{return null}return t.forEach(o=>{i.test(o)&&(!s||n.compare(o)===1)&&(s=o,n=new _i(s,r))}),s};Fr.exports=Si});var Cr=m((Oa,$r)=>{"use strict";var Se=w(),Di=_(),yr=j(),bi=(t,e)=>{t=new Di(t,e);let r=new Se("0.0.0");if(t.test(r)||(r=new Se("0.0.0-0"),t.test(r)))return r;r=null;for(let s=0;s<t.set.length;++s){let n=t.set[s],i=null;n.forEach(o=>{let a=new Se(o.semver.version);switch(o.operator){case">":a.prerelease.length===0?a.patch++:a.prerelease.push(0),a.raw=a.format();case"":case">=":(!i||yr(a,i))&&(i=a);break;case"<":case"<=":break;default:throw new Error(`Unexpected operation: ${o.operator}`)}}),i&&(!r||yr(r,i))&&(r=i)}return r&&t.test(r)?r:null};$r.exports=bi});var Ir=m((La,xr)=>{"use strict";var Bi=_(),Ti=(t,e)=>{try{return new Bi(t,e).range||"*"}catch{return null}};xr.exports=Ti});var ae=m((Na,Sr)=>{"use strict";var Oi=w(),Rr=U(),{ANY:Li}=Rr,Ni=_(),ki=X(),vr=j(),_r=re(),Pi=ne(),qi=se(),ji=(t,e,r,s)=>{t=new Oi(t,s),e=new Ni(e,s);let n,i,o,a,l;switch(r){case">":n=vr,i=Pi,o=_r,a=">",l=">=";break;case"<":n=_r,i=qi,o=vr,a="<",l="<=";break;default:throw new TypeError('Must provide a hilo val of "<" or ">"')}if(ki(t,e,s))return!1;for(let u=0;u<e.set.length;++u){let f=e.set[u],d=null,g=null;if(f.forEach(h=>{h.semver===Li&&(h=new Rr(">=0.0.0")),d=d||h,g=g||h,n(h.semver,d.semver,s)?d=h:o(h.semver,g.semver,s)&&(g=h)}),d.operator===a||d.operator===l||(!g.operator||g.operator===a)&&i(t,g.semver))return!1;if(g.operator===l&&o(t,g.semver))return!1}return!0};Sr.exports=ji});var br=m((ka,Dr)=>{"use strict";var Gi=ae(),Ui=(t,e,r)=>Gi(t,e,">",r);Dr.exports=Ui});var Tr=m((Pa,Br)=>{"use strict";var Vi=ae(),Xi=(t,e,r)=>Vi(t,e,"<",r);Br.exports=Xi});var Nr=m((qa,Lr)=>{"use strict";var Or=_(),Hi=(t,e,r)=>(t=new Or(t,r),e=new Or(e,r),t.intersects(e,r));Lr.exports=Hi});var Pr=m((ja,kr)=>{"use strict";var Wi=X(),Mi=v();kr.exports=(t,e,r)=>{let s=[],n=null,i=null,o=t.sort((f,d)=>Mi(f,d,r));for(let f of o)Wi(f,e,r)?(i=f,n||(n=f)):(i&&s.push([n,i]),i=null,n=null);n&&s.push([n,null]);let a=[];for(let[f,d]of s)f===d?a.push(f):!d&&f===o[0]?a.push("*"):d?f===o[0]?a.push(`<=${d}`):a.push(`${f} - ${d}`):a.push(`>=${f}`);let l=a.join(" || "),u=typeof e.raw=="string"?e.raw:String(e);return l.length<u.length?l:e}});var Xr=m((Ga,Vr)=>{"use strict";var qr=_(),Be=U(),{ANY:De}=Be,be=X(),Te=v(),zi=(t,e,r={})=>{if(t===e)return!0;t=new qr(t,r),e=new qr(e,r);let s=!1;e:for(let n of t.set){for(let i of e.set){let o=Ki(n,i,r);if(s=s||o!==null,o)continue e}if(s)return!1}return!0},Yi=[new Be(">=0.0.0-0")],jr=[new Be(">=0.0.0")],Ki=(t,e,r)=>{if(t===e)return!0;if(t.length===1&&t[0].semver===De){if(e.length===1&&e[0].semver===De)return!0;r.includePrerelease?t=Yi:t=jr}if(e.length===1&&e[0].semver===De){if(r.includePrerelease)return!0;e=jr}let s=new Set,n,i;for(let h of t)h.operator===">"||h.operator===">="?n=Gr(n,h,r):h.operator==="<"||h.operator==="<="?i=Ur(i,h,r):s.add(h.semver);if(s.size>1)return null;let o;if(n&&i){if(o=Te(n.semver,i.semver,r),o>0)return null;if(o===0&&(n.operator!==">="||i.operator!=="<="))return null}for(let h of s){if(n&&!be(h,String(n),r)||i&&!be(h,String(i),r))return null;for(let C of e)if(!be(h,String(C),r))return!1;return!0}let a,l,u,f,d=i&&!r.includePrerelease&&i.semver.prerelease.length?i.semver:!1,g=n&&!r.includePrerelease&&n.semver.prerelease.length?n.semver:!1;d&&d.prerelease.length===1&&i.operator==="<"&&d.prerelease[0]===0&&(d=!1);for(let h of e){if(f=f||h.operator===">"||h.operator===">=",u=u||h.operator==="<"||h.operator==="<=",n){if(g&&h.semver.prerelease&&h.semver.prerelease.length&&h.semver.major===g.major&&h.semver.minor===g.minor&&h.semver.patch===g.patch&&(g=!1),h.operator===">"||h.operator===">="){if(a=Gr(n,h,r),a===h&&a!==n)return!1}else if(n.operator===">="&&!h.test(n.semver))return!1}if(i){if(d&&h.semver.prerelease&&h.semver.prerelease.length&&h.semver.major===d.major&&h.semver.minor===d.minor&&h.semver.patch===d.patch&&(d=!1),h.operator==="<"||h.operator==="<="){if(l=Ur(i,h,r),l===h&&l!==i)return!1}else if(i.operator==="<="&&!h.test(i.semver))return!1}if(!h.operator&&(i||n)&&o!==0)return!1}return!(n&&u&&!i&&o!==0||i&&f&&!n&&o!==0||g||d)},Gr=(t,e,r)=>{if(!t)return e;let s=Te(t.semver,e.semver,r);return s>0?t:s<0||e.operator===">"&&t.operator===">="?e:t},Ur=(t,e,r)=>{if(!t)return e;let s=Te(t.semver,e.semver,r);return s<0?t:s>0||e.operator==="<"&&t.operator==="<="?e:t};Vr.exports=zi});var zr=m((Ua,Mr)=>{"use strict";var Oe=N(),Hr=O(),Ji=w(),Wr=he(),Zi=B(),Qi=nt(),eo=ot(),to=lt(),ro=ht(),so=ft(),no=Et(),io=At(),oo=wt(),ao=v(),uo=xt(),lo=vt(),co=te(),po=Dt(),ho=Bt(),fo=j(),mo=re(),Eo=me(),go=Ee(),Ao=se(),Fo=ne(),wo=ge(),yo=Gt(),$o=Vt(),Co=U(),xo=_(),Io=X(),vo=Er(),_o=Ar(),Ro=wr(),So=Cr(),Do=Ir(),bo=ae(),Bo=br(),To=Tr(),Oo=Nr(),Lo=Pr(),No=Xr();Mr.exports={parse:Zi,valid:Qi,clean:eo,inc:to,diff:ro,major:so,minor:no,patch:io,prerelease:oo,compare:ao,rcompare:uo,compareLoose:lo,compareBuild:co,sort:po,rsort:ho,gt:fo,lt:mo,eq:Eo,neq:go,gte:Ao,lte:Fo,cmp:wo,coerce:yo,truncate:$o,Comparator:Co,Range:xo,satisfies:Io,toComparators:vo,maxSatisfying:_o,minSatisfying:Ro,minVersion:So,validRange:Do,outside:bo,gtr:Bo,ltr:To,intersects:Oo,simplifyRange:Lo,subset:No,SemVer:Ji,re:Oe.re,src:Oe.src,tokens:Oe.t,SEMVER_SPEC_VERSION:Hr.SEMVER_SPEC_VERSION,RELEASE_TYPES:Hr.RELEASE_TYPES,compareIdentifiers:Wr.compareIdentifiers,rcompareIdentifiers:Wr.rcompareIdentifiers}});var H=`# Changelog

Major versions and the minor versions that added something worth mentioning. Patch releases and anything not listed are in the tags and git history.

## 3.15.0: Contain yourself

Programs can now keep their metadata in a header at the top of their \`.js\` file, so a program is a single file you can copy anywhere and run. The latest version of \`pkgbuild\` adds the header for you.

\`\`\`js
/* <ollieos>{"name": "hello", "description": "Says hello.", "usage_suffix": "", "arg_descriptions": {}, "compat": "3.0.0"}</ollieos> */
\`\`\`

For compatability with older OS versions, the JSON files are still emitted by default, and you should submit them to the repo still. Newer OS versions also still fall back to JSON files to support packages not yet rebuilt.

Built-in programs use headers too, so there are no longer any \`.json\` files in \`/bin\`.

Virtual machines now run entirely in their own isothread, including their kernel. Nothing inside one can reach the host, and one that gets stuck no longer freezes the page. 

If updating a package fails, such as from losing connection, the old version is now kept. Previously, it could be removed with nothing to replace it.

The UEFI version now saves your files to the drive it booted from. Function keys and Ctrl shortcuts also work on real hardware.

Programs can no longer get around protected paths by moving or deleting the directory they're in, or by writing the path differently on systems that ignore case. \`erase_all\` is no longer available to userspace programs.

The default .ash_profile now checks for \`/bin/changelog.js\` instead of \`/bin/changelog.json\`. It is updated automatically if you never edited it. If you have, change that line yourself, or the changelog won't show at login.

Builtin programs can now be built on a program package or distro level, which can allow you to add more to existing deployments or your UEFI installation. As of v3.15.2, you can use OllieOS node with a substitute root to interactively install packages on your UEFI media via \`pkg\`. Try running \`ollieos --root E:\\ollieos\` (replace E with your USB's drive letter/mount path) to run the OS on your PC with the same files!

## 3.14.0: Bare metal

OllieOS now runs without an operating system! The UEFI version boots straight from a USB stick, using QuickJS and the lean distro. This marks a major milestone in the development of the OS as we begin to approach its 5th year. See the README in \`apps/uefi\` for how to run it.

The Node.js version can now be downloaded from the release instead of cloning the repo, and \`update\` updates it in place.

Added the \`free\` command to show memory usage.

\`help\` no longer lists shell syntax for every shell. Use \`help ash\` for how to use variables, exit codes, background commands and ifs.

\`edit\` is now a core program, so it's included in the lean distro.

The default .ash_profile only shows the changelog if the \`changelog\` command is installed. It is updated automatically if you never edited it (see previous changelog for manual edit, which has been retroactively updated to include this guard).

Fixed the lean distro showing an error at login about a missing motd.

For TypeScript packages, the \`UserspaceTerminal\` type is now called \`UserspaceTTY\`. The old name is still available as a deprecated alias.

Have a wonderful 2027!

## 3.13.0: Ifs, persist, and changelog

Added \`test\` to test an expression, returning exit code 0 if true and 1 if false.

Added if, else if, and else into ash scripts.

Added the persist command to persist variable values across sessions without having to touch .ash_profile or .ashrc.

Added the \`changelog\` command to read the latest, all, or a specific version of the changelog.

The latest changelog is shown at login automatically if the version changed since the last login.

Added automatic migration of .ash_profile and .ashrc if they are unedited.

If you have edited your .ashrc or .ash_profile, either add these changes manually, or delete them to have them migrated automatically.

If you never edited them, they will be migrated automatically.

\`.ashrc\` - add to the start
\`\`\`
persist --load
\`\`\`

\`.ash_profile\` - add to the end
\`\`\`
if test exists /bin/changelog.js
    persist --load CHANGELOG_SEEN
    if test $VERSION > $CHANGELOG_SEEN
        echo
        echo "A new version has released since last login:"

        changelog
        persist CHANGELOG_SEEN $VERSION
    end
end
\`\`\`

## 3.12.0: A proper TTY

Terminals have been rebuilt. The kernel now has a real TTY, and what it is shown on (the page, a window, SSH, telnet, Node, or a virtual machine's host) connects to it (terminal drivers).

Ctrl+C now stops programs that have hung over SSH and telnet, and Ctrl+L now works as expected.

The browser's own paste now works in the terminal, including on phones.

For privileged programs, \`sdk.AbstractTerminal\` and \`sdk.lazy\` have been removed. Use \`process.create_tty\` to make a terminal.

## 3.11.0: Friendlier terminals and markdown

Terminal windows now resize properly when maximised, and support clickable links and images like the main terminal does.

Screen reader support is now always on in every terminal, so the \`reader\` command has been removed.

Added \`mdcat\` to read markdown files with styling, and \`pkg read\` to read a package's long description.

Ctrl+L clears the screen and Ctrl+D logs out.

Added \`ollieos/lib/markdown\` and \`ollieos/lib/archive\`.

## 3.10.0: Argument parsing

Programs now parse arguments properly, so ordering doesn't matter, and flags can be combined. For example, \`program -abc\` is equivalent to \`program -a -b -c\`.

3rd party programs can use \`ollieos/lib/args\` to parse arguments in the same way.

## 3.9.0: Better prompt

Command history is now saved between sessions. Start a command with a space to keep it out of history.

The prompt supports Ctrl+C, Home, End, Delete, and the usual shortcuts for moving and deleting by word or line. These also work over SSH and telnet.

Added \`ollieos/lib/keys\` to help programs that read key combos normalise them.

(Also fixed the OS not booting if /tmp wasn't already present, oops!)

## 3.8.0: Drag and drop

Files can be dragged from your device onto any terminal. They are copied to \`/tmp/drop\` and their paths are inserted into your current command line.

\`/tmp\` is now cleared at boot.

## 3.7.0: File upload and download

Added the \`upload\` and \`download\` commands to transfer files with the host system.

Standardised platform capabilities and added the \`requires_capabilities\` field.

## 3.6.0: Tab completion of file paths

File paths can now be tab completed, closing one of the biggest usability gaps. Tab completion helpers are also now available to 3rd party programs.

Removal of FS kernel-level caching, caching layer implemented directly in localstorageFS instead.

FS bug fixes.

## 3.5.0: Virtualisation

The kernel now has a hypervisor subsystem which uses isothreads to run a fully isolated OllieOS instance.

Tweaked the return type of \`Kernel.boot()\`.

Added per-program protection to /usr/lib and a special /var/lib/private directory.

## 3.4.0: fsedit removed

## 3.3.0: Built in programs now use isothreads

On the release of v3, builtin programs remained imported as a module and thus could not run in an isothread. Now they are stored as files under \`/bin\` and so userspace programs can run them in their own thread, isolated from the kernel. The builtin code is fetched from the repo on first boot, and only updated if it has changed.

## 3.2.0: Loopback permission

Programs can declare \`needs_loopback\` which will prompt the user to allow them to connect to \`localhost\` etc. at program start.

## 3.1.0: Program invocation by path

Programs can now be invoked relative to the current working directory, so \`./program\` runs a program in the current directory, and \`../program\` runs one in the parent directory. Absolute paths are also supported, so \`/tmp/program\` runs a program in the \`/tmp\` directory.

## 3.0.0: Isothreads

Every userspace program now runs isolated, in a thread of its own, and talks to the kernel through an RPC layer. A misbehaving or malicious program can no longer reach the kernel, the filesystem's storage, or the page.

### New

- **Isothreads.** Userspace programs run in a web worker with an opaque origin, so they have no access to OPFS, IndexedDB, Cache Storage, cookies or the OS page. They can be killed outright, even mid-loop.
- **DOM programs stay isolated.** Programs that set \`needs_dom\` run in a sandboxed frame instead of a worker. The frame is the program's window, and \`wind.dom\` is its own document, so HTML, CSS and React work as before.
- **Ctrl+C** interrupts the foreground process, even one stuck in a loop or holding the keyboard.
- **Kernel functions.** A userspace program can export \`kernel_funcs\` and request one with \`kernel.request_kernel_func()\`. It runs in kernel space after the user allows it, and the rest of the program stays isolated.
- **Thread functions.** Programs can export \`threads\` and run them with \`process.run_thread()\`, to keep heavy work off the thread the program runs on.
- **Type safe sections.** Name a program's exports in the generic, e.g. \`Program<{kernel_funcs: typeof kernel_funcs, threads: typeof threads}>\`, and requests are checked by name, input and result.
- **Filesystem program lookup.** Programs are found on the filesystem instead of a registry. Builtins are described in \`/bin\`, and packages install to \`/usr/bin\` (programs) and \`/usr/lib/<package>/\` (everything else).
- **Isolated tab completion.** A package's completion runs in its own warm thread, so its code never loads in the kernel.
- **Platform URLs.** \`platform.open_url()\` opens http(s) links directly and asks before any other scheme.
- **Screen size.** \`wm.get_screen_size()\` gives the size windows can occupy, kept up to date.
- **Stricter package handling.** Package names, versions and file paths are validated, so a package can't install outside its own directory.

### Breaking changes

- Calls to the userspace API from a program are asynchronous. Await them, including \`process.create_window()\`.
- \`kernel.request_privilege()\` is removed. Use kernel functions, or \`space: "kernel"\` for programs that need full access for their whole run.
- Only \`space: "kernel"\` programs receive the real kernel. \`start_privileged\` now means the spawner vouches for the program: a kernelspace program skips its prompt, and a userspace program's kernel functions run without asking.
- \`kernel.spawn()\` is asynchronous.
- Programs can't create their own \`Worker\`. Use thread functions.
- \`kernel.load_program()\` is removed from userspace. Tab completion goes through \`kernel.complete()\`.
- The program registry is removed.
- Packages use a flat layout (\`<program>.js\` and \`<program>.json\`) and must be rebuilt with the 3.0 pkgbuild.
- The program API compat version is now 3.0.0, so programs written for 2.x won't run until updated.

### Packages

On first boot, packages installed under 2.x are moved to \`/var/backup/packages/\`. Run \`pkg migrate\` to reinstall them once the package repo has been rebuilt for 3.0. Until then, packages that haven't been rebuilt can't be installed.

## 2.10.0: Terminal userspace proxy

- Programs get a userspace proxy of the terminal instead of the terminal itself.
- The ANSI helpers moved to their own library. The old terminal properties remain as deprecated aliases.

## 2.9.0: Platform API

- A platform API for platform specific capabilities, used by the native ports.

## 2.8.0

- Rewrote the \`edit\` program.
- The porter network connection is made lazily.

## 2.7.0: SDK

- Exposed and documented the SDK of abstract classes, so packages can extend kernel implementations.
- Programs are loaded from blobs.
- Window focus handling, and \`keep_terminal_open_after_run\` for GUI launched programs.

## 2.6.0

- Processes inherit the working directory of the process that spawned them.
- Shutdown is coordinated over IPC.

## 2.5.0: Window layers and GUI programs

- Window composition layers (background, normal, top, plus privileged overlay and administrative).
- Programs can declare GUI properties (display name, icon, launch arguments).
- A windowed terminal that can run any command.
- Privilege requests are queued.

## 2.4.0: SSH

- An SSH server with virtual terminals, including resizing and persistent host keys.

## 2.3.0: Telnet and services

- Terminals split into an abstract terminal and implementations, allowing virtual terminals.
- A telnet server.
- Services can be enabled to start automatically, with protected privileged services.

## 2.2.0: Networking

- Networking through an abstract network manager, with the porter bridge implementation, so processes can listen and connect.
- Deployment moved to CI/CD with automatic tagging.

## 2.1.0: Userspace

- Programs receive userspace proxies of the kernel and filesystem instead of the objects themselves.
- Privilege requests, handled by a replaceable privilege agent.
- \`/boot/init\` is protected.

## 2.0.0: The kernel split

- The kernel is separated out of the terminal, which had been doing everything.
- Shells are an abstraction of their own, with the terminal reduced to input and output.
- The boot process moved into the kernel, and the init system can be changed.

## 1.4.0: Ignition

- Ignition, a systemd style init system, with services managed by \`spark\`.
- \`jetty\` for terminal sessions.
- Package triggers.

## 1.3.0: OPFS and IPC

- An OPFS filesystem implementation, with programs moved to the asynchronous filesystem API.
- Inter-process communication with services and channels.

## 1.2.0: Processes

- Process ownership, background processes, and the \`ps\` and \`kill\` commands.
- Tab completion for builtin programs.
- \`pkg info\` and \`pkg browse\`.
- Filesystem recovery.

## 1.1.0

- Aliases.
- Window animations, minimising and maximising, and window flags.

## 1.0.0: Windows

- A window manager, with draggable windows.
- Types for packages are built to a branch of the repo.

## 0.x: The concept

OllieOS started as a rough concept for a terminal portfolio site, built on an object oriented terminal and a registry of programs. Over the 0.x releases, the ideas of an operating system began to develop:

- **0.10:** the \`pkg\` package manager.
- **0.11:** a fuller filesystem with \`mv\`, \`mkdir\` and \`touch\`, and \`.ollierc\`.
- **0.12:** Node.js support, and programs moved from \`async_main\` to \`main\`.
- **0.13:** better variable substitution.
- **0.14:** site content moved to its own data repo.
`;var W=t=>t.replaceAll(`\r
`,`
`).split(/^## /m).slice(1).map(r=>{let[s,...n]=r.split(`
`),[i,...o]=s.split(": ");return{version:i.trim(),name:o.join(": ").trim(),content:n.join(`
`).trim()}});var Pe=new Map,is=new WeakMap;var k=(t,e)=>{let r=Pe.get(t);if(r&&r!==e)throw new Error(`A different local function is already defined as "${t}"`);return Pe.set(t,e),is.set(e,t),e};var P=t=>Object.freeze(t),L=P({reset:"\x1B[39m",black:"\x1B[30m",red:"\x1B[31m",green:"\x1B[32m",yellow:"\x1B[33m",blue:"\x1B[34m",magenta:"\x1B[35m",cyan:"\x1B[36m",white:"\x1B[37m",gray:"\x1B[90m"}),os=P({reset:"\x1B[49m",black:"\x1B[40m",red:"\x1B[41m",green:"\x1B[42m",yellow:"\x1B[43m",blue:"\x1B[44m",magenta:"\x1B[45m",cyan:"\x1B[46m",white:"\x1B[47m",gray:"\x1B[100m"}),D=P({reset_all:"\x1B[0m",bold:"\x1B[1m",dim:"\x1B[2m",no_bold_or_dim:"\x1B[22m",italic:"\x1B[3m",no_italic:"\x1B[23m",underline:"\x1B[4m",double_underline:"\x1B[21m",no_underline:"\x1B[24m",inverse:"\x1B[7m",no_inverse:"\x1B[27m",hidden:"\x1B[8m",no_hidden:"\x1B[28m",strikethrough:"\x1B[9m",no_strikethrough:"\x1B[29m",negative:"\x1B[7m",positive:"\x1B[27m"}),qe=P({invisible:"\x1B[?25l",visible:"\x1B[?25h"}),as=P({program_name:L.cyan+D.italic+D.bold,error:L.red+D.bold,variable_name:L.yellow+D.bold,file_path:L.green+D.bold,dir_name:L.blue+D.bold,secret:D.hidden+qe.invisible}),T=Object.freeze({FG:L,BG:os,STYLE:D,CURSOR:qe,PREFABS:as}),je=/[\0-\x1F\x7F-\x9F\xAD\u0378\u0379\u037F-\u0383\u038B\u038D\u03A2\u0528-\u0530\u0557\u0558\u0560\u0588\u058B-\u058E\u0590\u05C8-\u05CF\u05EB-\u05EF\u05F5-\u0605\u061C\u061D\u06DD\u070E\u070F\u074B\u074C\u07B2-\u07BF\u07FB-\u07FF\u082E\u082F\u083F\u085C\u085D\u085F-\u089F\u08A1\u08AD-\u08E3\u08FF\u0978\u0980\u0984\u098D\u098E\u0991\u0992\u09A9\u09B1\u09B3-\u09B5\u09BA\u09BB\u09C5\u09C6\u09C9\u09CA\u09CF-\u09D6\u09D8-\u09DB\u09DE\u09E4\u09E5\u09FC-\u0A00\u0A04\u0A0B-\u0A0E\u0A11\u0A12\u0A29\u0A31\u0A34\u0A37\u0A3A\u0A3B\u0A3D\u0A43-\u0A46\u0A49\u0A4A\u0A4E-\u0A50\u0A52-\u0A58\u0A5D\u0A5F-\u0A65\u0A76-\u0A80\u0A84\u0A8E\u0A92\u0AA9\u0AB1\u0AB4\u0ABA\u0ABB\u0AC6\u0ACA\u0ACE\u0ACF\u0AD1-\u0ADF\u0AE4\u0AE5\u0AF2-\u0B00\u0B04\u0B0D\u0B0E\u0B11\u0B12\u0B29\u0B31\u0B34\u0B3A\u0B3B\u0B45\u0B46\u0B49\u0B4A\u0B4E-\u0B55\u0B58-\u0B5B\u0B5E\u0B64\u0B65\u0B78-\u0B81\u0B84\u0B8B-\u0B8D\u0B91\u0B96-\u0B98\u0B9B\u0B9D\u0BA0-\u0BA2\u0BA5-\u0BA7\u0BAB-\u0BAD\u0BBA-\u0BBD\u0BC3-\u0BC5\u0BC9\u0BCE\u0BCF\u0BD1-\u0BD6\u0BD8-\u0BE5\u0BFB-\u0C00\u0C04\u0C0D\u0C11\u0C29\u0C34\u0C3A-\u0C3C\u0C45\u0C49\u0C4E-\u0C54\u0C57\u0C5A-\u0C5F\u0C64\u0C65\u0C70-\u0C77\u0C80\u0C81\u0C84\u0C8D\u0C91\u0CA9\u0CB4\u0CBA\u0CBB\u0CC5\u0CC9\u0CCE-\u0CD4\u0CD7-\u0CDD\u0CDF\u0CE4\u0CE5\u0CF0\u0CF3-\u0D01\u0D04\u0D0D\u0D11\u0D3B\u0D3C\u0D45\u0D49\u0D4F-\u0D56\u0D58-\u0D5F\u0D64\u0D65\u0D76-\u0D78\u0D80\u0D81\u0D84\u0D97-\u0D99\u0DB2\u0DBC\u0DBE\u0DBF\u0DC7-\u0DC9\u0DCB-\u0DCE\u0DD5\u0DD7\u0DE0-\u0DF1\u0DF5-\u0E00\u0E3B-\u0E3E\u0E5C-\u0E80\u0E83\u0E85\u0E86\u0E89\u0E8B\u0E8C\u0E8E-\u0E93\u0E98\u0EA0\u0EA4\u0EA6\u0EA8\u0EA9\u0EAC\u0EBA\u0EBE\u0EBF\u0EC5\u0EC7\u0ECE\u0ECF\u0EDA\u0EDB\u0EE0-\u0EFF\u0F48\u0F6D-\u0F70\u0F98\u0FBD\u0FCD\u0FDB-\u0FFF\u10C6\u10C8-\u10CC\u10CE\u10CF\u1249\u124E\u124F\u1257\u1259\u125E\u125F\u1289\u128E\u128F\u12B1\u12B6\u12B7\u12BF\u12C1\u12C6\u12C7\u12D7\u1311\u1316\u1317\u135B\u135C\u137D-\u137F\u139A-\u139F\u13F5-\u13FF\u169D-\u169F\u16F1-\u16FF\u170D\u1715-\u171F\u1737-\u173F\u1754-\u175F\u176D\u1771\u1774-\u177F\u17DE\u17DF\u17EA-\u17EF\u17FA-\u17FF\u180F\u181A-\u181F\u1878-\u187F\u18AB-\u18AF\u18F6-\u18FF\u191D-\u191F\u192C-\u192F\u193C-\u193F\u1941-\u1943\u196E\u196F\u1975-\u197F\u19AC-\u19AF\u19CA-\u19CF\u19DB-\u19DD\u1A1C\u1A1D\u1A5F\u1A7D\u1A7E\u1A8A-\u1A8F\u1A9A-\u1A9F\u1AAE-\u1AFF\u1B4C-\u1B4F\u1B7D-\u1B7F\u1BF4-\u1BFB\u1C38-\u1C3A\u1C4A-\u1C4C\u1C80-\u1CBF\u1CC8-\u1CCF\u1CF7-\u1CFF\u1DE7-\u1DFB\u1F16\u1F17\u1F1E\u1F1F\u1F46\u1F47\u1F4E\u1F4F\u1F58\u1F5A\u1F5C\u1F5E\u1F7E\u1F7F\u1FB5\u1FC5\u1FD4\u1FD5\u1FDC\u1FF0\u1FF1\u1FF5\u1FFF\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2072\u2073\u208F\u209D-\u209F\u20BB-\u20CF\u20F1-\u20FF\u218A-\u218F\u23F4-\u23FF\u2427-\u243F\u244B-\u245F\u2700\u2B4D-\u2B4F\u2B5A-\u2BFF\u2C2F\u2C5F\u2CF4-\u2CF8\u2D26\u2D28-\u2D2C\u2D2E\u2D2F\u2D68-\u2D6E\u2D71-\u2D7E\u2D97-\u2D9F\u2DA7\u2DAF\u2DB7\u2DBF\u2DC7\u2DCF\u2DD7\u2DDF\u2E3C-\u2E7F\u2E9A\u2EF4-\u2EFF\u2FD6-\u2FEF\u2FFC-\u2FFF\u3040\u3097\u3098\u3100-\u3104\u312E-\u3130\u318F\u31BB-\u31BF\u31E4-\u31EF\u321F\u32FF\u4DB6-\u4DBF\u9FCD-\u9FFF\uA48D-\uA48F\uA4C7-\uA4CF\uA62C-\uA63F\uA698-\uA69E\uA6F8-\uA6FF\uA78F\uA794-\uA79F\uA7AB-\uA7F7\uA82C-\uA82F\uA83A-\uA83F\uA878-\uA87F\uA8C5-\uA8CD\uA8DA-\uA8DF\uA8FC-\uA8FF\uA954-\uA95E\uA97D-\uA97F\uA9CE\uA9DA-\uA9DD\uA9E0-\uA9FF\uAA37-\uAA3F\uAA4E\uAA4F\uAA5A\uAA5B\uAA7C-\uAA7F\uAAC3-\uAADA\uAAF7-\uAB00\uAB07\uAB08\uAB0F\uAB10\uAB17-\uAB1F\uAB27\uAB2F-\uABBF\uABEE\uABEF\uABFA-\uABFF\uD7A4-\uD7AF\uD7C7-\uD7CA\uD7FC-\uF8FF\uFA6E\uFA6F\uFADA-\uFAFF\uFB07-\uFB12\uFB18-\uFB1C\uFB37\uFB3D\uFB3F\uFB42\uFB45\uFBC2-\uFBD2\uFD40-\uFD4F\uFD90\uFD91\uFDC8-\uFDEF\uFDFE\uFDFF\uFE1A-\uFE1F\uFE27-\uFE2F\uFE53\uFE67\uFE6C-\uFE6F\uFE75\uFEFD-\uFF00\uFFBF-\uFFC1\uFFC8\uFFC9\uFFD0\uFFD1\uFFD8\uFFD9\uFFDD-\uFFDF\uFFE7\uFFEF-\uFFFB\uFFFE\uFFFF]/g,Uo=new RegExp(je.source),us=/(\\u001b|\\x1b)(8|7|H|>|\[(\?\d+(h|l)|[0-2]?(K|J)|\d*(A|B|C|D\D|E|F|G|g|i|m|n|S|s|T|u)|1000D\d+|\d*;\d*(f|H|r|m)|\d+;\d+;\d+m))/g,ls=/(\u001b|\x1b)\[(\d+)?(;\d+)*m/g,le=t=>new RegExp(t.source,t.flags),Vo=k("ansi.non_printable_regex",()=>le(je)),Xo=k("ansi.ansi_escape_regex",()=>le(us)),cs=k("ansi.ansi_unescaped_regex",()=>le(ls));var M=t=>t.replace(cs(),""),Ho=k("ansi.word_wrap",(t,e)=>{let r=t.split(/\r?\n/),s=[];for(let n of r){let i=n.split(" "),o="";for(let a of i)o.length+a.length+1>e?(s.push(o),o=a):o.length===0?o=a:o+=" "+a;s.push(o)}return s.join(`
`)});var Ue=t=>{if(typeof t=="string")return{names:[t],takes_value:!1,repeat:!1};if(!("flag"in t))return{names:t,takes_value:!1,repeat:!1};let{flag:e,takes_value:r=!1,repeat:s=!1}=t;return{names:typeof e=="string"?[e]:e,takes_value:r,repeat:s}},ps=(t,e)=>{let r={},s=new Map;for(let[a,l]of Object.entries(e)){let{names:u,takes_value:f,repeat:d}=Ue(l);for(let g of u)s.set(g,{key:a,takes_value:f,repeat:d});f?r[a]=d?[]:void 0:r[a]=!1}let n=[],i=a=>({flags:r,positionals:n,error:a}),o=[...t];for(;o.length>0;){let a=o.shift();if(a==="--"){n.push(...o);break}if(!a.startsWith("-")||a==="-"){n.push(a);continue}let l=!s.has(a)&&!a.startsWith("--"),u=l?[...a.slice(1)].map(f=>`-${f}`):[a];for(let[f,d]of u.entries()){let g=s.get(d);if(!g)return i(`Unknown flag: ${d}`);if(!g.takes_value){r[g.key]=!0;continue}let h=l?a.slice(f+2):"",C=h!==""?h:o.shift();if(C===void 0)return i(`Expected a value after ${d}.`);g.repeat?r[g.key].push(C):r[g.key]=C;break}}return i(null)},hs=async({kernel:t,process:e,shell:r},s=e.source_command.command)=>{let n=await t.spawn("help",[s],r),i=await n.completion;return n.process.kill(i),i},Ge="show help",Ve=async(t,e={},{help:r=!0}={})=>{let s=Object.values(e).flatMap(u=>Ue(u).names),n=r?["-h","--help"].filter(u=>!s.includes(u)):[],i=ps(t.args,{...e,[Ge]:n}),{[Ge]:o,...a}=i.flags,l={flags:a,positionals:i.positionals};return o?{...l,exit_code:await hs(t)}:i.error!==null?(t.term.writeln(`${T.PREFABS.error}${i.error}${T.STYLE.reset_all}`),{...l,exit_code:1}):{...l,exit_code:null}};var{FG:y,STYLE:R}=T,Xe="    ",ds=40,fs=/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g,ms={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'","&nbsp;":" "},Es={b:{open:"**",close:"**"},strong:{open:"**",close:"**"},i:{open:"*",close:"*"},em:{open:"*",close:"*"},s:{open:"~~",close:"~~"},del:{open:"~~",close:"~~"},code:{open:"`",close:"`"},kbd:{open:"`",close:"`"},h1:{open:`
# `,close:`
`},h2:{open:`
## `,close:`
`},h3:{open:`
### `,close:`
`},h4:{open:`
#### `,close:`
`},h5:{open:`
##### `,close:`
`},h6:{open:`
###### `,close:`
`},summary:{open:`
**`,close:`**
`},li:{open:`
- `,close:""},br:{open:`
`,close:`
`},hr:{open:`

---
`,close:""},p:{open:`
`,close:`
`},div:{open:`
`,close:`
`},center:{open:`
`,close:`
`},details:{open:`
`,close:`
`},ul:{open:`
`,close:`
`},ol:{open:`
`,close:`
`},span:{open:"",close:""},sub:{open:"",close:""},sup:{open:"",close:""},picture:{open:"",close:""},source:{open:"",close:""}},gs=/(?<code>(?<ticks>`+)[^`]+?\k<ticks>)|<!--[\s\S]*?-->|<(?<slash>\/?)(?<tag>[a-z][a-z0-9]*)(?<attributes>(?:\s[^<>]*)?)\/?>/gi,He=(t,e)=>new RegExp(`\\b${e}\\s*=\\s*["']([^"']*)["']`,"i").exec(t)?.[1]??"",As=t=>{let e=[];return t.replace(gs,(r,...s)=>{let{code:n,slash:i,tag:o,attributes:a}=s.at(-1);if(n!==void 0)return r;if(o===void 0)return"";let l=i==="/";switch(o.toLowerCase()){case"a":if(l){let u=e.pop();return u?`](${u})`:""}return e.push(He(a??"","href")),e.at(-1)?"[":"";case"img":return`![${He(a??"","alt")}](image)`;default:{let u=Es[o.toLowerCase()];return u?l?u.close:u.open:r}}})},I=(t,e,r)=>`${t}${r.replaceAll(e,e+t)}${e}`,Fs=new RegExp([/(?<ticks>`+)(?<code>.+?)\k<ticks>/,/\\(?<escaped>[\\`*_{}[\]()#+\-.!~>|<])/,/!\[(?<image>[^\]]*)\]\([^)]*\)/,/\[(?<link>(?:!\[[^\]]*\]\([^)]*\)|[^[\]])+)\]\(\s*<?(?<url>[^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)/,/(?<bare_url>https?:\/\/[^\s<>)\]]+)/,/\*\*(?=\S)(?<bold>.+?)(?<=\S)\*\*/,/(?<!\w)__(?=\S)(?<bold_line>.+?)(?<=\S)__(?!\w)/,/\*(?=[^\s*])(?<italic>.+?)(?<=\S)\*/,/(?<!\w)_(?=\S)(?<italic_line>.+?)(?<=\S)_(?!\w)/,/~~(?=\S)(?<strike>.+?)(?<=\S)~~/,/(?<entity>&(?:amp|lt|gt|quot|#39|nbsp);)/].map(t=>t.source).join("|"),"g"),b=t=>t.replace(Fs,(e,...r)=>{let s=r.at(-1),n=s.bold??s.bold_line,i=s.italic??s.italic_line;if(s.code!==void 0)return I(y.yellow,y.reset,s.code);if(s.escaped!==void 0)return s.escaped;if(s.image!==void 0)return s.image===""?"":I(y.gray,y.reset,`[${s.image}]`);if(s.link!==void 0&&s.url!==void 0){let o=I(R.underline,R.no_underline,b(s.link));return/^(https?:|mailto:)/i.test(s.url)&&s.url!==s.link?`${o} ${I(y.gray,y.reset,`(${s.url})`)}`:o}return n!==void 0?I(R.bold,R.no_bold_or_dim,b(n)):i!==void 0?I(R.italic,R.no_italic,b(i)):s.strike!==void 0?I(R.strikethrough,R.no_strikethrough,b(s.strike)):s.entity!==void 0?ms[s.entity]:e}),z=(t,e,r,s)=>{let n=[],i=r,o=M(r).length,a=!0;for(let l of t.split(" ")){let u=M(l).length;!a&&o+1+u>e&&(n.push(i),i=s,o=M(s).length,a=!0),i+=a?l:` ${l}`,o+=a?u:u+1,a=!1}return[...n,i]},ws=(t,e)=>{let r=As(t).split(`
`),s=[];for(let[n,i]of r.entries()){let o=i.trimEnd(),a=/^\s{0,3}\S/.test(o)&&!/^\s*([-*+>|#]|\d+[.)]\s)/.test(o)&&/^(=+|--+)\s*$/.test(r[n+1]??"");if(/^(=+|--+)$/.test(o)&&s.at(-1)!==void 0&&s.at(-1)!==""&&!/^\s*([-*+>|#]|\d+[.)]\s)/.test(r[n-1]??""))continue;let u=a?o.trim():/^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(o)?.[1];if(u!==void 0){let h=I(R.bold,R.no_bold_or_dim,I(y.cyan,y.reset,b(u)));s.push(...z(h,e,"",""));continue}if(/^\s*([-*_])(\s*\1){2,}$/.test(o)){s.push(I(y.gray,y.reset,"\u2500".repeat(Math.min(e,ds))));continue}if(/^\s*\|/.test(o)){s.push(o);continue}let f=/^\s*>\s?(.*)$/.exec(o);if(f){let h=`${I(y.gray,y.reset,"\u2502")} `;s.push(...z(I(y.gray,y.reset,b(f[1])),e,h,h));continue}let d=/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(o);if(d){let[,h,C,Ne,Kr]=d,ue=/\d/.test(C)?C:"\u2022";Ne!==void 0&&(ue=Ne===" "?"\u2610":"\u2611"),s.push(...z(b(Kr),e,`${h}${ue} `,`${h}${" ".repeat(ue.length+1)}`));continue}let g=/^\s*/.exec(o)[0];s.push(...z(b(o.trimStart()),e,g,g))}return s},Y=(t,e=1/0)=>{let r=t.replace(/\r\n?/g,`
`).replaceAll("	",Xe).replace(fs,"").split(`
`),s=[],n=[],i=()=>{s.push(...ws(n.join(`
`),e)),n=[]},o=null;for(let a of r){let l=/^\s*(`{3,}|~{3,})/.exec(a)?.[1];o!==null?l?.startsWith(o)&&a.trim()===l?o=null:s.push(`${Xe}${I(y.yellow,y.reset,a)}`):l!==void 0?(i(),o=l):n.push(a)}return i(),s.join(`
`).replace(/\n(?:[ ]*\n){2,}/g,`

`).replace(/^(?:[ ]*\n)+|\s+$/g,"")};var Le=ss(zr(),1);var Yr=t=>async function*(e){let{current_partial:r}=e;for(let s of t)s.startsWith(r)&&(yield s)};var Ka={name:"changelog",description:"Shows the latest, specific, or all changelog entries.",usage_suffix:"[-h] [latest|all|<version>]",arg_descriptions:{"latest|all|<version>":"The version to show. If omitted, shows the latest. It will round down patch versions unless they have a specific entry."},compat:"3.0.0",completion:async t=>{if(t.arg_index>0)return[];let e=W(H).map(r=>r.version).filter(r=>(0,Le.parse)(r)!==null);return Yr(["latest","all",...e])(t)},main:async t=>{let{kernel:e,term:r}=t,{PREFABS:s,STYLE:n}=T,{positionals:i,exit_code:o}=await Ve(t);if(o!==null)return o;let a="latest";if(i.length>0&&(a=i[0]),a==="all"){let h=W(H);for(let C of h)r.writeln(Y(`## ${C.version}: ${C.name}

${C.content}`,r.cols)),r.write(`
-------------------------------

`);return 0}let l=e.get_env_info().version;a==="latest"&&(a=l);let u=(0,Le.parse)(a);if(!u)return r.writeln(`${s.error}Invalid version: ${a}${n.reset_all}`),1;if(u.compare(l)>0)return r.writeln(`${s.error}Version ${a} is newer than the current version ${l}.${n.reset_all}`),1;let f=W(H),d=f.find(h=>h.version===a);if(d)return r.writeln(Y(`## ${d.version}: ${d.name}

${d.content}`,r.cols)),0;let g=`${u.major}.${u.minor}.${u.patch}`;for(;u.patch>0;){u.patch--,g=`${u.major}.${u.minor}.${u.patch}`;let h=f.find(C=>C.version===g);if(h)return r.writeln(Y(`## ${h.version}: ${h.name}

${h.content}`,r.cols)),0}return r.writeln(`No changelog entry found for version ${a}.`),0}};export{Ka as default};
