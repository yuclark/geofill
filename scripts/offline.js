// Package the local modules and data as one standalone, network-free HTML file.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const read = file => readFileSync('public/'+file,'utf8')
const modules = ['areas','flags','engine','icons','liquid','map','app']
const code = modules.map(name=>read(name+'.js')
  .replace(/^import .+$/gm,'')
  .replace(/^export default /gm,'const flags = ')
  .replace(/^export /gm,'')
).join('\n')
const mark = 'data:image/svg+xml;base64,'+Buffer.from(read('mark.svg')).toString('base64')
const html = read('index.html')
  .replaceAll('./mark.svg',mark)
  .replace('href="./"','href=""')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('<script type="module" src="./app.js"></script>',()=>'<script type="module">\n'+
    code.replace(/const response=await fetch\('\.\/atlas.json'\)[\s\S]*?atlas=await response.json\(\)/,
      ()=> 'atlas='+read('atlas.json'))+'\n</script>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/GeoFill.html',html)
