// Render only the geographic layer. Controls, popovers and flag labels are React elements.
import {createCanvas,Path2D,loadImage} from '@napi-rs/canvas'
import {mkdirSync,writeFileSync} from 'node:fs'
import {drawAtlas,makeWorld,drawSelection,cameraFor} from '../lib/cartography.js'
import data from '../public/atlas.json' with {type:'json'}
import {route} from '../lib/route.js'
import {compare} from '../lib/engine.js'
import {decodePair} from '../lib/selection.js'

const initial=decodePair('?from=PH&to=MN')

globalThis.Path2D=Path2D
const world=makeWorld(data)
const relief=await loadImage('public/relief.webp')
const width=1060,height=690
const ids=[...initial.ids,initial.target]
const cam=cameraFor(world,ids,width,height,0,0)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
drawAtlas(ctx,world,cam,width,height,ids,relief)
drawSelection(ctx,world,cam,width,height,{...initial,progress:1,result:compare(initial.ids,initial.target),time:1})
route(ctx,cam,width,height,...ids.map(id=>world.find(c=>c.id===id)),1,1)
mkdirSync('docs',{recursive:true})
writeFileSync('docs/atlas.png',canvas.toBuffer('image/png'))
