// Disposable UI-only build, never a production auth bypass.
import { cp, mkdir, rm, symlink } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
const root=process.cwd();
const target='/tmp/opencode/luuq-preview';
await mkdir(target,{recursive:true});
for(const item of ['src','public','package.json','tsconfig.json','postcss.config.mjs','next-env.d.ts']) await cp(path.join(root,item),path.join(target,item),{recursive:true,force:true});
await rm(path.join(target,'src/proxy.ts'),{force:true});
await symlink(path.join(root,'node_modules'),path.join(target,'node_modules'),'dir').catch(e=>{if(e.code!=='EEXIST')throw e;});
if(process.argv.includes('--sync')) process.exit(0);
const child=spawn(path.join(root,'node_modules/.bin/next'),['dev','--webpack','--hostname','127.0.0.1','--port','3108'],{cwd:target,stdio:'inherit',env:{...process.env,DATABASE_URL:'postgresql://disabled:disabled@127.0.0.1:1/disabled'}});
child.on('exit',code=>process.exit(code||0));
