// Retained Three objects keep programs, vertex buffers and compiled materials
// alive on return. A record is either attached to the scene OR in this pool.
// Estimate unique CPU backing stores conservatively for textures and LODs.
export function footprint(root){
  const buffers=new Set(),textures=new Set(),materials=new Set()
  let bytes=0
  function buffer(a){
    if(!a?.buffer||buffers.has(a.buffer))return
    buffers.add(a.buffer);bytes+=a.buffer.byteLength
  }
  function texture(map){
    if(!map?.isTexture||textures.has(map))return
    textures.add(map)
    const source=map.image
    if(source?.data)buffer(source.data)
    else bytes+=4*(source?.width||1)*(source?.height||1)
  }
  root.traverse(o=>{
    if(o.geometry){
      for(const a of Object.values(o.geometry.attributes))buffer(a.array)
      buffer(o.geometry.index?.array)
      buffer(o.instanceMatrix?.array);buffer(o.instanceColor?.array)
    }
    for(const m of o.material?[].concat(o.material):[]){
      if(materials.has(m))continue
      materials.add(m)
      for(const value of Object.values(m))texture(value)
      for(const u of Object.values(m.uniforms||{}))texture(u?.value)
      bytes+=8192
    }
  })
  return bytes
}

export function previewCache({count=5,limit=44*1024*1024}={}){
  const recent=new Map()
  let bytes=0,hits=0,misses=0
  function take(key){
    const row=recent.get(key)
    if(!row){misses++;return null}
    hits++;recent.delete(key);bytes-=row.bytes
    return row.fx
  }
  function drop(key){
    const row=recent.get(key)
    if(!row)return
    recent.delete(key)
    bytes-=row.bytes;row.fx.dispose()
  }
  function put(key,fx,series){
    fx.group.removeFromParent()
    // Never fill every slot with tiny slider changes of the same preset.
    for(const [k,row] of recent)if(row.series===series||k===key)drop(k)
    const size=fx.estimateBytes?.()??footprint(fx.group)
    if(size>limit||!count){fx.dispose();return}
    recent.set(key,{fx,series,bytes:size})
    bytes+=size
    while(bytes>limit||recent.size>count)drop(recent.keys().next().value)
  }
  return {take,put,clear(){for(const key of recent.keys())drop(key)},
    stats:()=>({entries:recent.size,bytes,hits,misses})}
}
