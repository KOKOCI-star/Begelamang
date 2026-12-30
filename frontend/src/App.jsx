import {useState,useEffect,useRef} from 'react'
import places from '../../backend/data/destinations.json'
import './App.css'

const categories={all:'Semua',mountain:'Pegunungan',forest:'Hutan',sea:'Bahari',street:'Jelajah kota',buildings:'Arsitektur',glacier:'Gletser'}
function Scene({place}){
 const [sky,sun,far,near]=({
 mountain:['#f3b87d','#ffecac','#6b8785','#284f44'],
 forest:['#aad8bd','#fff4c7','#437960','#123f37'],
 sea:['#94dcf0','#fff5c8','#437c70','#137f94'],
 buildings:['#f1c58d','#fff9d6','#b78059','#743e31'],
 street:['#edaa83','#fff3ab','#a36653','#44383c']
 })[place.category]
 const n=Math.max(0,places.findIndex(p=>p.id===place.id))%3
 return <svg className="scene" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <rect width="160" height="110" fill={sky}/><circle cx={115-n*34} cy="33" r="17" fill={sun}/>
 <path fill={far} d={['M0 72L27 43 41 52 73 20 85 25 94 23 160 78V110H0Z','M0 50L20 39 63 72 115 34 160 59V110H0Z','M0 54L44 22 92 67 134 44 160 58V110H0Z'][n]}/>
 <path fill={near} d={place.category==='sea'?'M0 72H160V110H0Z':'M0 56Q36 60 78 82Q126 53 160 61V110H0Z'}/>
 <path fill={sun} opacity=".55" d="M0 103Q63 65 160 91V93Q64 69 0 110Z"/>
 {['street','buildings'].includes(place.category)&&[10,48,86,124].map(x=><path key={x} transform={'translate('+x+' 50)'} fill="#ffdfad" d="M0 38V14L15 0 30 14V38H19V22H11V38Z"/>)}
 {place.category==='forest'&&[15,38,108,135].map(x=><path key={x} transform={'translate('+x+' 30)'} fill={near} d="M0 45L12 0 24 45Z"/>)}
 </svg>
}
function MapPanel({list,active,choose,detail}){
 const [scale,zoom]=useState(1)
 // Small offsets keep neighbouring markers selectable on the illustrated map.
 const offsets={pergasingan:[1,-5],dara:[7,2],ampenan:[-4,-4],cakra:[5,5],mayura:[5,-5]}
 const point=p=>{
 const [dx,dy]=offsets[p.id]||[0,0]
 return [(p.lng-115.86)*100+dx,(-p.lat-8.08)*100+dy]
 }
 const [cx,cy]=active?point(active):[50,50]
 const bound=v=>scale===1?50:v
 const pos=p=>({left:50+(point(p)[0]-bound(cx))*scale+'%',top:50+(point(p)[1]-bound(cy))*scale+'%'})
 return <section className="map" aria-label="Peta ilustrasi Lombok">
 <div className="atlas">
 <img src="/island.svg" alt="" style={{width:scale*100+'%',left:50-bound(cx)*scale+'%',top:50-bound(cy)*scale+'%'}}/>
 {list.map((p,i)=><button key={p.id} title={p.name} aria-label={p.name} onClick={()=>choose(p.id)} className={'pin '+(p===active?'selected':'')} style={pos(p)}><span>{i+1}</span></button>)}
 {active&&<div className={'popup '+(cy<47?'below':'')} style={{...pos(active),left:'clamp(108px,'+pos(active).left+',calc(100% - 108px))'}}>
 <Scene place={active}/><button aria-label="Tutup" className="close" onClick={()=>choose(null)}>×</button>
 <h3>{active.name}</h3><button onClick={detail}>Lihat detail →</button></div>}
 </div>
 <div className="compass">U<br/>✥</div><small>Peta ilustrasi · Lombok, NTB</small>
 <div className="zoom"><button aria-label="Perbesar" disabled={scale>=4} onClick={()=>zoom(scale*2)}>+</button><button aria-label="Perkecil" disabled={scale<=1} onClick={()=>zoom(scale/2)}>−</button></div>
 </section>
}
export default function App(){
 const [filter,setFilter]=useState('mountain')
 const [saved,save]=useState(()=>{try{return JSON.parse(localStorage.getItem('begelamang'))||[]}catch{return []}})
 const [favorites,tab]=useState(false)
 const [id,select]=useState('rinjani')
 const [prediction,result]=useState(null)
 const [busy,loading]=useState(false)
 const [error,report]=useState('')
 const input=useRef(null),dialog=useRef(null)
 useEffect(()=>{try{localStorage.setItem('begelamang',JSON.stringify(saved))}catch{report('Penyimpanan lokal tidak tersedia.')}},[saved])
 useEffect(()=>()=>{if(prediction)URL.revokeObjectURL(prediction.url)},[prediction])
 const suggested=prediction?.recommendations?.length ? prediction.recommendations : prediction?.alternatives || []
 const showing=!favorites && filter==='photo' && prediction
 const list=showing?suggested:places.filter(p=>favorites?saved.includes(p.id):filter==='all'||p.category===filter)
 const active=list.find(p=>p.id===id)
 function change(value,onlySaved=false){
 setFilter(value);tab(onlySaved)
 select(value==='photo'&&!onlySaved?suggested[0]?.id:places.find(p=>onlySaved?saved.includes(p.id):value==='all'||p.category===value)?.id)
 }
 async function upload(e){
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 if(file.size>8388608){report('Ukuran maksimal 8 MB.');return}
 loading(true);report('')
 try{
 const body=new FormData();body.append('image',file)
 const res=await fetch('/api/predict',{method:'POST',body})
 const data=await res.json().catch(()=>null)
 if(!res.ok||!data?.scores||!Array.isArray(data.recommendations)||!Array.isArray(data.alternatives))throw Error(data?.error||'Flask belum siap. Periksa terminal backend.')
 result({...data,url:URL.createObjectURL(file)})
 setFilter('photo')
 tab(false)
 select((data.recommendations[0] || data.alternatives[0])?.id)
 }catch(err){report(err.message==='Failed to fetch'?'Tidak bisa terhubung ke Flask.':err.message)}
 finally{loading(false)}
 }
 return <>
 <header><strong><svg width="54" height="32" viewBox="0 0 54 32"><path fill="currentColor" d="M0 29 16 11 22 16 33 2 54 30 33 12 25 20 37 30 16 18Z"/></svg>Begelamang</strong>
 <nav><button aria-pressed={!favorites} onClick={()=>change(filter)}>Jelajahi</button><button aria-pressed={favorites} onClick={()=>change(filter,true)}>Tersimpan ({saved.length})</button></nav>
 <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/>
 <button className="cta" disabled={busy} onClick={()=>input.current.click()}>{busy?'Menganalisis…':'↑  Unggah foto'}</button></header>
 <main><aside>
 {error&&<p role="alert">{error}</p>}
 {!favorites&&prediction&&<div className="result"><img src={prediction.url} alt="Unggahan"/><div><small>Prediksi · {prediction.model}</small><b>{prediction.category} · {(prediction.confidence*100).toFixed(1)}%</b></div><button aria-label="Hapus hasil" onClick={()=>{result(null);change('mountain')}}>×</button></div>}
 <h1>{favorites?'Tersimpan':'Jelajahi Lombok'}</h1>
 <p>{favorites?'Destinasi favorit di perangkat ini.':showing&&prediction.label==='glacier'?'Belum ada gletser di katalog Lombok. Pegunungan ditawarkan sebagai alternatif.':showing?'Rekomendasi ini sesuai dengan kategori foto. Pilih destinasi untuk melihat detailnya.':prediction?'Filter manual aktif. Pilih Dari foto untuk kembali ke rekomendasi.':'Unggah foto untuk menemukan wisata serupa, atau jelajahi berdasarkan kategori.'}</p>
 <div className="row"><h2>{favorites?'Favoritmu':showing?(prediction.recommendations.length?'Rekomendasi':'Alternatif'):'Destinasi'}</h2>
 {!favorites&&<select aria-label="Kategori" value={filter} onChange={e=>change(e.target.value)}>{prediction&&<option value="photo">Dari foto</option>}{Object.entries(categories).filter(([key])=>key!=='glacier').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>}</div>
 {!list.length&&<p>{favorites?'Tekan ikon hati di Jelajahi untuk menyimpan destinasi.':'Belum ada destinasi untuk kategori ini.'}</p>}
 {list.map((p,i)=><article key={p.id} className={active===p?'active':''}>
 <button className="card" onClick={()=>select(p.id)}><Scene place={p}/><i>{i+1}</i><div><h3>{p.name}</h3><small>{p.area}</small></div></button>
 <button className="heart" aria-label={'Simpan '+p.name} aria-pressed={saved.includes(p.id)} onClick={()=>save(saved.includes(p.id)?saved.filter(k=>k!==p.id):[...saved,p.id])}>{saved.includes(p.id)?'♥':'♡'}</button></article>)}
 </aside>
 <MapPanel list={list} active={active} choose={select} detail={()=>dialog.current.showModal()}/>
 </main>
 <dialog ref={dialog}>{active&&<><Scene place={active}/><button className="close" aria-label="Tutup" onClick={()=>dialog.current.close()}>×</button><h2>{active.name}</h2><p>{active.description}</p><a className="cta" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(active.name+' Lombok')}>Cari di Google Maps ↗</a></>}</dialog>
 </>
}
