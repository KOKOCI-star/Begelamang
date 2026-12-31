// Jalankan dari root proyek dengan node export-training.cjs
const fs = require('node:fs')
const assert = require('node:assert/strict')
const read = file => fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
const cells = JSON.parse(read('notebooks/Begelamang_MOD.ipynb')).cells
const log = read('backend/artifacts/image/log_eksperimen.csv').trim().split(/\r?\n/).slice(1)
const output = cell => (cell.outputs || []).map(x=>x.text?.join('')||'').join('')
const histories = cells.map(c=>[...output(c).matchAll(/accuracy: ([\d.]+) - loss: ([\d.]+) - val_accuracy: ([\d.]+) - val_loss: ([\d.]+)/g)].map(m=>[m[1],m[3],m[2],m[4]].map(Number))).filter(h=>h.length)
assert.equal(histories.length,4)
assert.equal(log.length,4)
const experiments = log.map((line,i)=>{
  const [name,...numbers]=line.split(',')
  const [best,...metrics]=numbers.map(Number)
  const history=histories[i]
  assert.equal(metrics.length,4)
  assert.ok(metrics.every((n,k)=>Math.abs(n-history[best-1][k])<0.00011),'Periksa kecocokan CSV dan notebook '+name)
  return {name,best,metrics,history}
})
const labels=JSON.parse(read('backend/artifacts/image/class_names.json'))
const evaluation=cells.find(c=>output(c).includes('ResNet101 Accuracy') && output(c).includes('VGG16 Accuracy'))
const tables=evaluation.outputs.filter(o=>o.data?.['text/html'])
const tests=['VGG16','ResNet101'].map((name,k)=>{
  const html=tables[k].data['text/html'].join('')
  const nums=[...html.matchAll(/<td>(\d+)<\/td>/g)].map(m=>Number(m[1]))
  assert.equal(nums.length,36)
  const matrix=labels.map((label,i)=>nums.slice(6*i,6*i+6))
  const total=nums.reduce((s,n)=>s+n,0)
  const correct=matrix.reduce((s,row,i)=>s+row[i],0)
  assert.equal(correct/total,Number(output(evaluation).split(name+' Accuracy ')[1].split('\n')[0]))
  return {name,matrix,total,correct}
})
fs.writeFileSync('frontend/src/training.json', JSON.stringify({experiments,labels,tests},null,2)+'\n')
console.log(experiments.map(e=>[e.name,e.best,e.history.length]),tests.map(t=>[t.name,t.correct,t.total]))

