const {transformSync}=require('next/dist/compiled/babel/core')
const react=require('next/dist/compiled/babel/preset-react')
module.exports=function(source){
  return transformSync(source,{
    filename:this.resourcePath,
    babelrc:false,configFile:false,
    presets:[[react,{runtime:'automatic'}]]
  }).code
}
