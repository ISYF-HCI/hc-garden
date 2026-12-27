// Run only after Apple has approved this specific external beta.
import {sign} from 'node:crypto';
import {appendFileSync} from 'node:fs';
const {ASC_KEY_ID:kid,ASC_ISSUER_ID:iss,ASC_KEY_BASE64:key,BUILD_NUMBER:version}=process.env;
if(!kid||!iss||!key||!/^\d+$/.test(version)) throw Error('Missing team key or numeric build number');
const app='6852762355';
const groupName='HC Garden App • School beta';
const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
const iat=Math.floor(Date.now()/1000)-15;
const body=encode({alg:'ES256',kid,typ:'JWT'})+'.'+encode({iss,iat,exp:iat+600,aud:'appstoreconnect-v1'});
const jwt=body+'.'+sign('sha256',Buffer.from(body),{key:Buffer.from(key,'base64'),dsaEncoding:'ieee-p1363'}).toString('base64url');
async function api(path,method='GET',data){
  const r=await fetch('https://api.appstoreconnect.apple.com/v1/'+path,{
    method,redirect:'error',headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
    body:data?JSON.stringify({data}):undefined
  });
  if(r.status===204)return;
  const json=await r.json();
  if(!r.ok)throw Error('Apple '+r.status+' '+json.errors?.map(e=>e.code+' '+e.title).join(', '));
  return json.data;
}
const builds=await api('builds?'+new URLSearchParams({'filter[app]':app,'filter[version]':version,'filter[expired]':'false','filter[preReleaseVersion.version]':'1.4.2','filter[preReleaseVersion.platform]':'IOS'}));
if(builds.length!==1)throw Error('Expected one unexpired iOS build for HC Garden App 1.4.2');
const id=builds[0].id;
const state=(await api('builds/'+id+'/buildBetaDetail')).attributes.externalBuildState;
if(!['BETA_APPROVED','READY_FOR_BETA_TESTING','IN_BETA_TESTING'].includes(state))throw Error('External testing is not ready. Apple status: '+state);
const groups=await api('betaGroups?'+new URLSearchParams({'filter[app]':app,'filter[name]':groupName,'filter[isInternalGroup]':'false'}));
if(groups.length>1)throw Error('Ambiguous external beta group');
const group=groups[0]||await api('betaGroups','POST',{type:'betaGroups',attributes:{name:groupName,isInternalGroup:false,publicLinkEnabled:false},relationships:{app:{data:{type:'apps',id:app}}}});
if(group.attributes.isInternalGroup||group.attributes.name!==groupName)throw Error('Unexpected group');
const path='betaGroups/'+group.id;
const members=await api(path+'/relationships/builds');
if(!members.some(x=>x.id===id))await api(path+'/relationships/builds','POST',[{type:'builds',id}]);
if(!group.attributes.publicLinkEnabled)await api(path,'PATCH',{type:'betaGroups',id:group.id,attributes:{publicLinkEnabled:true}});
const link=(await api(path)).attributes.publicLink;
if(!/^https:\/\/testflight\.apple\.com\/join\/[A-Za-z0-9]+$/.test(link||''))throw Error('Public link pending. Check TestFlight before retrying.');
console.log(link);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'[Join HC Garden App on TestFlight]('+link+')\n');
