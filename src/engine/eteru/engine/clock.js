// Display refresh and pose sampling are separate clocks.
export function poseRate(s){
  const fps=!s.cadence||s.cadence==='auto'?(s.style==='toon'?15:0):Number(s.cadence)
  return Number.isFinite(fps)?fps:0
}
export function sampleTime(s,t){
  const fps=poseRate(s)
  return fps>0?Math.floor(t*fps+1e-7)/fps:t
}
