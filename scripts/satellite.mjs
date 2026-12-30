// NASA Earth Observatory, Blue Marble Next Generation, July 2004. See docs/map-styles.md.
import sharp from 'sharp'

const url='https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x5400x2700.jpg'
async function download(){
  const response=await fetch(url)
  if(!response.ok)throw new Error('NASA image download failed: '+response.status)
  return Buffer.from(await response.arrayBuffer())
}
const {data,info}=await sharp(process.argv[2]||await download()).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
const {width,height,channels}=info
if(width!==5400||height!==2700||channels!==3)throw new Error('Expected the 5400 × 2700 RGB base map')
const pixels=Buffer.alloc(data.length)
const stride=width*channels
// Longitude is unchanged. Sample the equirectangular source at each equal-area row center.
for(let row=0;row<height;row++){
  const latitude=Math.asin(1-2*(row+.5)/height)
  const y=(.5-latitude/Math.PI)*height-.5
  const top=Math.floor(y),fraction=y-top
  for(let i=0;i<stride;i++){
    const index=top*stride+i
    pixels[row*stride+i]=Math.round(data[index]*(1-fraction)+data[index+stride]*fraction)
  }
}
await sharp(pixels,{raw:{width,height,channels}}).webp({quality:84}).toFile('public/satellite.webp')
