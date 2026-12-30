import {CodeXml,Copy} from 'lucide-react'
import {embedMarkup} from '../lib/share'

export default function Embed({pair,copy}){
  const code=embedMarkup(pair,location.origin)
  return <details style={{marginTop:12}}>
    <summary className="secondary" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer',fontWeight:600}}>
      <CodeXml size={18}/>Embed comparison
    </summary>
    <p>Paste this HTML into your lesson or blog to let readers replay the fill.</p>
    <textarea readOnly aria-label="Embed code" rows={4} value={code} onFocus={event=>event.target.select()}
      style={{width:'100%',marginTop:10,padding:10,border:'1px solid var(--hair)',borderRadius:10,resize:'vertical',color:'var(--ink)',background:'var(--foam)'}}/>
    <button className="secondary wide" onClick={()=>copy(code,'Embed code copied.')}><Copy/>Copy embed code</button>
  </details>
}
