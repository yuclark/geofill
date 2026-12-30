import {useState} from 'react'
import {RotateCcw,X} from 'lucide-react'

export default function Overlay({source,target,controls,onClose}){
  const [angle,setAngle]=useState(0)
  function reset(){
    setAngle(0)
    controls.current.resetOverlay(true)
  }
  return <div className="overlay-editor paper" role="group" aria-label="True size overlay">
    <div className="overlay-caption">
      <b title={source.name}>{source.name}</b> over <b title={target.name}>{target.name}</b>
    </div>
    <div className="overlay-rotation">
      <span>{angle}°</span>
      <input type="range" aria-label="Rotate outline" min="-180" max="180" value={angle}
        aria-valuetext={angle+' degrees'} onChange={e=>{
          const value=Number(e.target.value)
          setAngle(value);controls.current.rotate(value)
        }}/>
      <button type="button" onClick={reset} title="Reset position and rotation" aria-label="Reset overlay"><RotateCcw size={17}/></button>
      <button type="button" onClick={onClose} title="Close true size overlay" aria-label="Close true size overlay"><X size={19}/></button>
    </div>
    <small>Drag the blue outline or tap to place it.</small>
  </div>
}
