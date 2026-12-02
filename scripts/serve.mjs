import{prepareFormatterAsset}from'./prepare-formatter.mjs';
await prepareFormatterAsset();
import{playerOptions}from'./player-build.mjs';
import{context}from'esbuild';import{createServer}from'node:http';import{readFile,stat}from'node:fs/promises';import{resolve,extname}from'node:path';
const root=resolve('public');const ctx=await context({entryPoints:{app:'src/app.mjs','compiler-worker':'src/compiler-worker.mjs','sketch-runner':'src/sketch-runner.mjs','formatter-worker':'src/formatter-worker.mjs'},bundle:true,outdir:root,format:'esm',loader:{'.rs':'text'},sourcemap:true,logLevel:'warning'});await ctx.rebuild();await ctx.watch();const player=await context(playerOptions);await player.rebuild();await player.watch();
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.json':'application/json','.gz':'application/gzip'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+'/')){res.writeHead(403).end();return}const info=await stat(file);if(!info.isFile())throw Error();res.setHeader('Content-Type',types[extname(file)]??'application/octet-stream');res.setHeader('Content-Length',info.size);res.setHeader('Cache-Control',pathname.startsWith('/toolchain/')?'public,max-age=3600':'no-cache');
// Serve gzip-compressed files if available
if(pathname.endsWith('.gz')){
  res.setHeader('Content-Encoding','gzip');
  res.end(await readFile(file));
} else {
  // Check if .gz version exists and serve it with Content-Encoding: gzip
  const gzFile = file + '.gz';
  try {
    const gzInfo = await stat(gzFile);
    if (gzInfo.isFile()) {
      res.setHeader('Content-Encoding', 'gzip');
      res.end(await readFile(gzFile));
      return;
    }
  } catch {}
  res.end(await readFile(file));
}
}catch{res.writeHead(404).end('Not found')}});
const port=Number(process.env.PORT??4173);server.listen(port,()=>{const addrs=server.address();console.log(`Local: http://localhost:${port}`);console.log(`Network: http://0.0.0.0:${port}`);});
