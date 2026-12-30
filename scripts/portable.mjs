import {createRequire} from 'node:module'
import {readdirSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Script} from 'node:vm'

const require=createRequire(import.meta.url)
const {webpack}=require('next/dist/compiled/webpack/webpack')
const output=resolve('.tmp/portable')
const compiler=webpack({
  mode:'production',target:'web',devtool:false,
  entry:'./scripts/portable.jsx',
  output:{path:output,filename:'geofill.js',publicPath:''},
  resolve:{extensions:['.jsx','.js','.json']},
  module:{rules:[
    {test:/\.css$/,type:'asset/source'},
    {test:/\.jsx?$/,exclude:/node_modules/,resolve:{fullySpecified:false}},
    {test:/\.jsx$/,loader:resolve('scripts/portable-loader.cjs')},
    {test:/\.(svg|webp)$/,type:'asset/inline'}
  ]},
  performance:{hints:false},
  optimization:{minimize:false,splitChunks:false,runtimeChunk:false}
})
await new Promise((ok,fail)=>compiler.run((error,stats)=>{
  if(error)return fail(error)
  if(stats.hasErrors())return fail(new Error(stats.toString({all:false,errors:true})))
  compiler.close(e=>e?fail(e):ok())
}))
const js=readFileSync(resolve(output,'geofill.js'),'utf8').replace(/<\/script/gi,'<\\/script')
new Script(js)
const styles=['app/globals.css','app/explorer.css',...readdirSync('components').filter(f=>f.endsWith('.css')).map(f=>'components/'+f)]
const css=styles.map(path=>readFileSync(path,'utf8')).join('\n')
const font=readFileSync('node_modules/next/dist/next-devtools/server/font/geist-latin.woff2','base64')
const icon=readFileSync('app/icon.svg','base64')
const html=[
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>GeoFill — Map of country sizes</title>',
  '<link rel="icon" href="data:image/svg+xml;base64,'+icon+'">',
  '<style>@font-face{font-family:Geist;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:100 900} :root{--geist:Geist}',
  css,'</style></head><body><div id="root">Opening GeoFill…</div><script>',js,
  '</script></body></html>'
].join('\n')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/GeoFill.html',html)
console.log('Created dist/GeoFill.html',Buffer.byteLength(html),'bytes')
