import {useEffect,useState} from 'react'

export default function useInstall(skip){
  const [prompt,setPrompt]=useState(null)
  useEffect(()=>{
    if(skip||process.env.NODE_ENV!=='production'||!('serviceWorker' in navigator))return
    const offer=e=>{e.preventDefault();setPrompt(e)}
    const installed=()=>setPrompt(null)
    window.addEventListener('beforeinstallprompt',offer)
    window.addEventListener('appinstalled',installed)
    navigator.serviceWorker.register('/sw.js').catch(()=>{})
    return ()=>{
      window.removeEventListener('beforeinstallprompt',offer)
      window.removeEventListener('appinstalled',installed)
    }
  },[skip])
  return prompt?async()=>{setPrompt(null);await prompt.prompt()}:null
}
