import {useState} from 'react'
import data from './Training.json'
import './Training.css'

const {experiments,tests,labels}=data
const winner=experiments.reduce((best,e)=>e.metrics[3]<best.metrics[3]?e:best)
const fmt=(n,d=2)=>n.toFixed(d).replace('.',',')
const pct=n=>fmt(n*100)+'%'
const loss=n=>fmt(n,4)
const sum=values=>values.reduce((s,n)=>s+n,0)
const names=['VGG16','VGG16 + augmentasi','ResNet101','ResNet101 fine-tuning']

function Chart({exp,offset,title}) {
  const values=exp.history.flatMap(row=>row.slice(offset,offset+2))
  const low=Math.floor(Math.min(...values)*20)/20
  const high=Math.ceil(Math.max(...values)*20)/20
  const x=i=>55+i*378/Math.max(1,exp.history.length-1)
  const y=v=>175-145*(v-low)/(high-low||1)
  const format=offset?loss:pct
  return <section className="paper">
    <h3>{title}</h3>
    <svg className="curve" viewBox="0 0 460 211" role="img" aria-label={title+' pelatihan dan validasi · '+exp.name}>
      {[0,1,2,3,4].map(i=>{
        const v=low+i*(high-low)/4
        return <g key={i}>
          <text x="45" y={y(v)+4} textAnchor="end">{offset?fmt(v,3):fmt(v*100,1)+'%'}</text>
          <path d={'M55 '+y(v)+'h378'} stroke="#e6e7df"/>
        </g>
      })}
      <path d={'M'+x(exp.best-1)+' 18v157'} stroke="#805e31" strokeDasharray="4 4"/>
      {exp.history.map((_,i)=><text key={i} x={x(i)} y="196" textAnchor="middle" fontWeight={i+1===exp.best?800:400}>{i+1}</text>)}
      {['#14604d','#cc4b16'].map((color,k)=><g key={color}>
        <polyline points={exp.history.map((row,i)=>x(i)+','+y(row[offset+k])).join(' ')} stroke={color} strokeWidth="2.7" strokeLinejoin="round" fill="none"/>
        {exp.history.map((row,i)=><circle key={i} cx={x(i)} cy={y(row[offset+k])} r={exp.best===i+1?5:3.3} fill={color} stroke="white" strokeWidth="1">
          <title>{'Epoch '+(i+1)+' · '+(k?'Validasi':'Latih')+' '+format(row[offset+k])}</title>
        </circle>)}
      </g>)}
    </svg>
    <div className="legend"><span>Latih</span><span>Validasi</span><small>Epoch terbaik {exp.best}</small></div>
  </section>
}

function TestResults() {
  const [test,setTest]=useState(1)
  const {matrix,total,correct,name}=tests[test]
  const rows=matrix.map((row,i)=>{
    const hits=row[i], support=sum(row),predicted=sum(matrix.map(r=>r[i]))
    return [hits/(predicted||1),hits/(support||1),2*hits/(support+predicted||1),support]
  })
  const errors=matrix.flatMap((row,i)=>row.map((n,j)=>({n,i,j}))).filter(c=>c.i!==c.j).sort((a,b)=>b.n-a.n)
  const top=errors[0]
  return <>
    <div className="study-heading">
      <div><small>03 / EVALUASI</small><h2>Hasil pada data uji</h2></div>
      <div className="study-tabs">{tests.map((t,i)=><button key={t.name} aria-pressed={test===i} onClick={()=>setTest(i)}>{t.name} · {pct(t.correct/t.total)}</button>)}</div>
    </div>
    <p><b>{name}</b> mengenali {correct.toLocaleString('id-ID')} dari {total.toLocaleString('id-ID')} foto dengan benar. Dari {total-correct} kesalahan, yang terbanyak adalah {top.n} foto <b>{labels[top.i]}</b> yang diprediksi sebagai <b>{labels[top.j]}</b>.</p>
    <div className="study-grid">
      <section className="paper"><h3>Confusion matrix</h3><p>Baris = kelas asli · Kolom = prediksi</p>
        <div className="scroll"><table className="matrix"><thead><tr><th>Asli</th>{labels.map(l=><th key={l}>{l}</th>)}</tr></thead>
          <tbody>{matrix.map((row,i)=><tr key={i}><th>{labels[i]}</th>{row.map((n,j)=>
            <td key={j} title={labels[i]+' → '+labels[j]+' · '+n} style={{background:i===j?'#165442':n?'rgba(212,83,22,'+(.08+.36*n/(top.n||1))+')':'#f5f4ef',color:i===j?'white':'#193e32'}}>{n}</td>)}</tr>)}</tbody>
        </table></div>
      </section>
      <section className="paper"><h3>Laporan klasifikasi</h3><p>Rata-rata makro memberi bobot setara ke tiap kelas.</p>
        <div className="scroll"><table><thead><tr>{['Kelas','Presisi','Recall','F1','Foto'].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{rows.map((r,i)=><tr key={i}><th>{labels[i]}</th>{r.slice(0,3).map((v,j)=><td key={j}>{pct(v)}</td>)}<td>{r[3]}</td></tr>)}</tbody>
          <tfoot><tr><th>Makro</th>{[0,1,2].map(i=><td key={i}>{pct(sum(rows.map(r=>r[i]))/rows.length)}</td>)}<td>{total}</td></tr></tfoot>
        </table></div>
      </section>
    </div>
  </>
}

export default function Training() {
  const [index,setIndex]=useState(experiments.indexOf(winner))
  const exp=experiments[index]
  const test=tests[1]
  return <main className="training">
    <div className="study-wrap">
      <header className="study-hero">
        <small>BEGELAMANG &nbsp; / &nbsp; INTEL IMAGE CLASSIFICATION</small>
        <h1>Hasil latih model</h1>
        <p>ResNet101 setelah fine-tuning dipilih pada epoch ke-{winner.best} karena memiliki loss validasi terendah dari empat eksperimen.</p>
        <div className="metrics">
          {[['Akurasi latih',pct(winner.metrics[0])],['Akurasi validasi',pct(winner.metrics[1])],['Loss validasi',loss(winner.metrics[3])],['Akurasi uji',pct(test.correct/test.total)]].map(([title,value])=>
            <div key={title}><span>{title}</span><strong>{value}</strong></div>)}
        </div>
      </header>
      <div className="study-heading">
        <div><small>01 / EKSPERIMEN</small><h2>Perbandingan model</h2></div>
        <a href={'data:text/csv;charset=utf-8,'+encodeURIComponent(['Model,Epoch terbaik,Train Acc,Val Acc,Train Loss,Val Loss',...experiments.map(e=>[e.name,e.best,...e.metrics].join(','))].join('\n'))} download="log_eksperimen.csv">Unduh CSV ↓</a>
      </div>
      <section className="paper scroll">
        <table><thead><tr>{['Eksperimen','Epoch terbaik','Akurasi latih','Akurasi validasi','Loss latih','Loss validasi'].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{experiments.map((e,i)=><tr key={e.name} className={e===winner?'winner':''}>
            <th>{names[i]} {e===winner&&<em>Terpilih</em>}</th>
            <td>{e.best} / {e.history.length}</td>{e.metrics.map((v,j)=><td key={j}>{j<2?pct(v):loss(v)}</td>)}
          </tr>)}</tbody>
        </table>
      </section>
      <div className="study-heading">
        <div><small>02 / RIWAYAT</small><h2>Perkembangan per epoch</h2></div>
        <select value={index} aria-label="Eksperimen grafik" onChange={e=>setIndex(Number(e.target.value))}>
          {names.map((n,i)=><option key={n} value={i}>{n}</option>)}
        </select>
      </div>
      <div className="study-grid"><Chart exp={exp} offset={0} title="Akurasi"/><Chart exp={exp} offset={2} title="Loss"/></div>
      {index===3&&<p className="study-note">Setelah epoch ke-2, loss validasi naik dari 0,1943 menjadi 0,2170 pada epoch ke-5. Loss latih terus turun. Pola ini menunjukkan kemungkinan overfitting.</p>}
      <details className="paper"><summary>Lihat angka per epoch · {names[index]}</summary>
        <div className="scroll"><table><thead><tr>{['Epoch','Akurasi latih','Akurasi validasi','Loss latih','Loss validasi'].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{exp.history.map((row,i)=><tr key={i} className={i+1===exp.best?'winner':''}><th>{i+1}</th>{row.map((v,j)=><td key={j}>{j<2?pct(v):loss(v)}</td>)}</tr>)}</tbody>
        </table></div>
      </details>
      <TestResults/>
      <footer>Sumber data · Begelamang_MOD.ipynb dan log_eksperimen.csv. Grafik memakai output Colab yang dibulatkan hingga empat angka desimal. Metrik per kelas dihitung dari confusion matrix. Hasil ini mengukur klasifikasi foto, bukan kualitas rekomendasi wisata.</footer>
    </div>
  </main>
}
