import json,re,sys
v=sys.argv[1]
spec=json.load(sys.stdin)
rules={'VERSION':r'\d+\.\d+\.\d+','PUBLIC_PLATFORMS':'linux,win64','SERVER_MIB':'[1-9][0-9]{0,5}','PACK_MIB':'[1-9][0-9]{0,5}'}
rules.update({k:'[a-f0-9]{64}' for k in ('SHA','WIN64_LAUNCHER','LINUX_LAUNCHER')})
if set(spec)!=set(rules) or spec['VERSION']!=v:sys.exit('Wrong release descriptor')
for k,regex in rules.items():
 if not re.fullmatch(regex,str(spec[k]),re.ASCII):sys.exit('Invalid '+k)
for k in rules:print(k+'='+str(spec[k]))
