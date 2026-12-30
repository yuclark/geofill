// Resample the Natural Earth geographic grid to the atlas' cylindrical equal-area projection.
// Usage: node scripts/relief.mjs /path/to/SR_50M.tif
import sharp from 'sharp'
const {data,info}=await sharp(process.argv[2]).greyscale().raw().toBuffer({resolveWithObject:true})
const width=7200,height=3600
const result=Buffer.alloc(width*height)
for(let row=0;row<height;row++){
  const lat=Math.asin(1-2*(row+.5)/height)
  const y=(.5-lat/Math.PI)*info.height-.5
  const iy=Math.floor(y),fy=y-iy
  for(let column=0;column<width;column++){
    const x=(column+.5)*info.width/width-.5
    const ix=Math.floor(x),fx=x-ix
    const index=iy*info.width+ix
    const a=data[index]*(1-fx)+data[index+1]*fx
    const b=data[index+info.width]*(1-fx)+data[index+info.width+1]*fx
    const elevationShade=a*(1-fy)+b*fy
    result[row*width+column]=Math.min(255,Math.max(0,218+(elevationShade-206)*1.75))
  }
}
await sharp(result,{raw:{width,height,channels:1}}).webp({quality:83}).toFile('public/relief.webp')
