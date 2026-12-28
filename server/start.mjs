import express from 'express';
import { resolve } from 'node:path';
import { createApi } from './api.mjs';

const app=express();
const data=resolve(process.env.CAMPUS_DATA || '.campus-private');
const {api,close}=createApi(data);
app.disable('x-powered-by');
app.use('/api',api);
const dev=process.argv.includes('--dev');
if (dev) {
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true,fs:{deny:['.env','.env.*','**/.git/**','**/.campus-private/**','**/*.sqlite*','**/first-admin.txt']}}});
  app.use(vite.middlewares);
} else {
  app.use(express.static(resolve('dist'),{dotfiles:'deny'}));
}
const port=Number(process.env.PORT || (dev ? 3000 : 4182));
const server=app.listen(port,'127.0.0.1',()=>console.log('PBR VITS campus at http://127.0.0.1:'+port+'\nPrivate data folder: '+data));
server.on('close',close);
