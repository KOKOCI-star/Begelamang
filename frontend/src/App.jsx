import Training from './Training'
import { useEffect, useMemo, useRef, useState } from 'react'
import MapView from './MapView'
import Photo from './Photo'
import './App.css'
import './Final.css'
import './Selector.css'

const categories = {
  all:'Semua', mountain:'Pegunungan', sea:'Bahari', forest:'Hutan',
  buildings:'Arsitektur', street:'Jelajah kota'
}
const percent = value => (100*value).toLocaleString('id-ID',{maximumFractionDigits:2})+'%'
const storageKey = 'begelamang-favorit-v1'

function readFavorites() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(saved)) return saved
  } catch { /* Penyimpanan lokal dapat dinonaktifkan. */ }
  return []
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
async function api(path, options) {
  const response = await fetch(`${API_BASE}/api/${path}`, options)
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw Error(data?.error || '...') // biarkan pesan error aslimu
  return data
}

export default function App() {
  const [training,showTraining]=useState(window.location.hash==='#hasil-latih')
  useEffect(()=>{
    const sync=()=>showTraining(window.location.hash==='#hasil-latih')
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  const preview=Boolean(window.BEGELAMANG_PREVIEW)
  const [places,setPlaces]=useState(window.BEGELAMANG_PREVIEW || [])
  const [status,setStatus]=useState(preview?'ready':'loading')
  const [saved,setSaved]=useState(readFavorites)
  const [favorites,setFavorites]=useState(false)
  const [filter,setFilter]=useState('mountain')
  const [query,setQuery]=useState('')
  const [selected,select]=useState('rinjani')
  const [result,setResult]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [modal,setModal]=useState(null)
  const dialog=useRef(null)
  const [model,chooseModel]=useState('resnet101')
  const [photo,setPhoto]=useState(null)
  const [warning,warn]=useState('')
  const [thumbnail,setThumbnail]=useState('')
  useEffect(()=>{
    if (!photo) { setThumbnail(''); return }
    const url=URL.createObjectURL(photo)
    setThumbnail(url)
    return ()=>URL.revokeObjectURL(url)
  },[photo])

  function openUpload(reuse=false) {
    warn('')
    setPhoto(reuse ? result.file : null)
    if (reuse) chooseModel(result.model==='vgg16'?'resnet101':'vgg16')
    setModal('upload')
  }
  function pickFile(event) {
    const file=event.target.files[0]
    event.target.value=''
    if (!file) return
    setPhoto(null)
    if (file.size>8*1024*1024) return warn('Ukuran foto maksimal 8 MB.')
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) return warn('Pilih JPG, PNG atau WebP.')
    warn('')
    setPhoto(file)
  }
  const side=useRef(null)

  useEffect(()=>{
    if (preview) return
    const controller=new AbortController()
    api('destinations',{signal:controller.signal}).then(items=>{
      if (!Array.isArray(items)) throw Error()
      setPlaces(items)
      setStatus('ready')
    }).catch(()=>{if (!controller.signal.aborted) setStatus('error')})
    return ()=>controller.abort()
  },[preview])

  useEffect(()=>()=>{if (result) URL.revokeObjectURL(result.url)},[result])
  useEffect(()=>{if (modal) dialog.current.showModal()},[modal])

  const fromPhoto=!favorites && filter==='photo' && !!result
  const alternative=fromPhoto && !result.recommendations.length && !!result.alternatives.length
  const list=useMemo(()=>{
    let items=places
    if (favorites) items=places.filter(p=>saved.includes(p.id))
    else if (filter==='photo' && result) items=result.recommendations.length?result.recommendations:result.alternatives
    else if (filter!=='all') items=places.filter(p=>p.category===filter)
    const term=query.trim().toLowerCase()
    return items.filter(p=>(p.name+' '+p.area+' '+categories[p.category]).toLowerCase().includes(term))
  },[places,filter,favorites,result,query,saved])
  const active=selected===null ? null : list.find(p=>p.id===selected) || list[0]

  function browse(value, onlySaved=false) {
    if (training) {showTraining(false); window.location.hash='jelajahi'}
    setFavorites(onlySaved)
    setFilter(value)
    select('')
    setQuery('')
    if (side.current) side.current.scrollTop=0
  }
  function toggle(id) {
    const next=saved.includes(id)?saved.filter(item=>item!==id):[...saved,id]
    setSaved(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) }
    catch { setError('Favorit hanya tersimpan selama halaman ini terbuka.') }
  }

  async function upload(event) {
    event.preventDefault()
    if (!photo || busy || preview) return
    const file=photo
    setError('')
    warn('')
    setBusy(true)
    try {
      const body=new FormData()
      body.append('image',file)
      body.append('model',model)
      const data=await api('predict',{method:'POST',body})
      if (!Array.isArray(data.predictions) || !Array.isArray(data.recommendations) ||
          !Array.isArray(data.alternatives)) throw Error('Perbarui backend/app.py lalu mulai ulang Flask.')
      if (data.model!==model) throw Error('Model respons tidak cocok. Perbarui dan mulai ulang Flask.')
      dialog.current.close()
      setResult({...data,file,url:URL.createObjectURL(file)})
      browse('photo')
      if (window.innerWidth<=768) side.current?.scrollIntoView({block:'start'})
    } catch (err) {
      warn(err instanceof TypeError?'Tidak bisa terhubung ke Flask.':err.message)
    } finally { setBusy(false) }
  }

  const heading=favorites?'Tersimpan':fromPhoto?'Hasil fotomu':'Jelajahi Lombok'
  return <div className="app">
    <header className="navbar">
      <div className="navbar-left">
        <button className="brand" onClick={()=>browse('mountain')}>
          <svg className="brand-icon" width="56" height="38" viewBox="0 0 54 32" aria-hidden="true">
            <path fill="currentColor" d="M0 29 16 11 22 16 33 2 54 30 33 12 25 20 37 30 16 18Z"/>
          </svg>
          <span className="brand-name">Begelamang</span>
        </button>
        <div className="navbar-divider"/>
        <nav className="navigation">
          <button className={'nav-link '+(!training&&!favorites?'active':'')} onClick={()=>browse(result?'photo':'mountain')}>Jelajahi</button>
          <button className={'nav-link '+(!training&&favorites?'active':'')} onClick={()=>browse(filter,true)}>Tersimpan ({saved.length})</button>
          <a className={'nav-link '+(training?'active':'')} href="#hasil-latih" aria-current={training?'page':undefined}>Hasil Latih</a>
          <button className="nav-link" onClick={()=>setModal('about')}>Tentang</button>
        </nav>
      </div>
      <div className="navbar-right">
        <button className="upload-button" disabled={busy} onClick={()=>openUpload()}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6"/></svg>
          {busy?'Menganalisis…':'Unggah foto'}
        </button>
      </div>
    </header>

    {training ? <Training/> : <main className="dashboard">
      <aside className="sidebar" ref={side}>
        <section className="sidebar-header">
          <span className="location-label">{preview?'PRATINJAU · ':''}LOMBOK, NTB</span>
          <h1>{heading}</h1>
          <p>{favorites?'Daftar favorit di browser ini.':fromPhoto?result.message:'Unggah foto untuk menemukan wisata serupa atau pilih kategori untuk menjelajahi Lombok.'}</p>
        </section>

        {error&&<p role="alert">{error}</p>}
        {busy&&<p role="status">Model sedang mengenali jenis pemandangan…</p>}
        {status==='error'&&<p role="alert">Katalog tidak bisa dimuat. Pastikan Flask aktif. <button onClick={()=>location.reload()}>Coba lagi</button></p>}
        {status==='loading'&&<p role="status">Memuat destinasi…</p>}

        {result&&!favorites&&<section aria-label="Hasil klasifikasi" aria-live="polite">
          <div className="prediction-card">
            <div className="prediction-image"><img src={result.url} alt="Foto unggahan"/></div>
            <div className="prediction-info">
              <span className="prediction-label">{result.model==='vgg16'?'VGG16':'ResNet101'} · Prediksi foto</span>
              <h3>{result.category}</h3>
              <div className="confidence-info">Skor model <strong>{percent(result.confidence)}</strong></div>
              <div className="confidence-bar"><div className="confidence-progress" style={{width:result.confidence*100+'%'}}/></div>
            </div>
            <button className="remove-image" aria-label="Hapus hasil" onClick={()=>{setResult(null);browse('mountain')}}>×</button>
          </div>
          <button className="other-model" onClick={()=>openUpload(true)}>Coba model lain dengan foto ini →</button>
          <details><summary>Lihat skor enam kelas</summary>
            {result.predictions.map(item=><div key={item.label} className="score">
              <span>{item.category}</span><meter value={item.confidence} min="0" max="1" aria-label={item.category}/><b>{percent(item.confidence)}</b>
            </div>)}
            <p>Skor berlaku untuk foto ini. Model selalu memilih salah satu kelas, termasuk untuk foto di luar kategori wisata.</p>
          </details>
        </section>}

        <section className="recommendation-section">
          <div className="section-heading">
            <h2>{favorites?'Favoritmu':alternative?'Alternatif':fromPhoto?'Rekomendasi':'Destinasi'}</h2>
            {!favorites&&<select aria-label="Filter wisata" value={filter} onChange={e=>browse(e.target.value)}>
              {result&&<option value="photo">Dari foto</option>}
              {Object.entries(categories).map(([key,text])=><option key={key} value={key}>{text}</option>)}
            </select>}
          </div>
          <div className="destination-list">
            {list.map((p,i)=><article key={p.id} className={'destination-card '+(active===p?'active':'')}>
              <button className="pick" onClick={()=>select(p.id)} aria-pressed={active===p}>
                <span className="destination-image"><Photo place={p}/></span>
                <span className="destination-content">
                  <span className="destination-title"><span className="destination-number">{i+1}</span><strong>{p.name}</strong></span>
                  <span className="destination-location">{p.area}</span>
                  <span className="destination-category">{categories[p.category]}</span>
                </span>
              </button>
              <div className="card-actions">
                <button className="favorite-button" aria-pressed={saved.includes(p.id)} aria-label={'Favorit '+p.name} onClick={()=>toggle(p.id)}>{saved.includes(p.id)?'♥':'♡'}</button>
                <button className="more" aria-label={'Detail '+p.name} onClick={()=>setModal(p)}>Detail</button>
              </div>
            </article>)}
            {!list.length&&status==='ready'&&<p>{query?'Tidak ada hasil untuk pencarian ini.':favorites?'Tekan ♡ pada destinasi untuk menyimpannya.':'Belum ada destinasi yang sesuai.'}</p>}
          </div>
        </section>
        <footer className="sidebar-footer"><p>Begelamang · Wisata Lombok</p><span>JPG, PNG, WebP · hingga 8 MB dan 24 MP</span></footer>
      </aside>

      <MapView list={list} active={active} select={select}>
        <form className="map-search" onSubmit={e=>{e.preventDefault();select(list[0]?.id);side.current.scrollIntoView({block:'nearest'})}}>
          <input type="search" placeholder="Cari dalam daftar…" aria-label="Cari destinasi" value={query} onChange={e=>{setQuery(e.target.value);select('')}}/>
          <button className="search-button">Cari</button>
        </form>
        {active&&<article className="map-popup">
          <button className="popup-close" aria-label="Tutup kartu" onClick={()=>select(null)}>×</button>
          <div className="cover"><Photo key={active.id} place={active}/></div>
          <div className="popup-content">
            <div className="popup-info"><h3>{active.name}</h3><p>{active.area}</p></div>
            <button className="detail-button" onClick={()=>setModal(active)}>Detail →</button>
          </div>
        </article>}
      </MapView>
    </main>}

    <dialog ref={dialog} aria-label={modal==='upload'?'Analisis foto':'Informasi'} onCancel={e=>{if(busy)e.preventDefault()}} onClose={()=>{setPhoto(null);setModal(null)}}>
      <button disabled={busy} className="popup-close" aria-label="Tutup" onClick={()=>dialog.current.close()}>×</button>
      {modal==='upload'?<form className="model-form" onSubmit={upload}>
        <h2>Analisis foto</h2>
        <fieldset disabled={busy}>
          <legend>Pilih model klasifikasi</legend>
          <div className="models">
            {['resnet101','vgg16'].map(key=><label key={key} className={key===model?'checked':''}>
              <input type="radio" name="model" value={key} checked={key===model} onChange={()=>chooseModel(key)}/>
              {key==='resnet101'?'ResNet101':'VGG16'}
            </label>)}
          </div>
          {thumbnail&&<img src={thumbnail} alt="Pratinjau foto pilihan"/>}
          <label className="choose-photo">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickFile}/>
            <b>{photo?'Ganti foto':'Pilih foto'}</b>
            <span>{photo?.name || 'JPG, PNG, WebP · maksimal 8 MB'}</span>
          </label>
        </fieldset>
        {warning&&<p role="alert">{warning}</p>}
        {preview&&<p>Pratinjau lokal. Buka aplikasi dengan Flask untuk menjalankan model.</p>}
        {busy&&<p role="status">Sedang menganalisis foto. Saat pertama dipilih, model perlu dimuat.</p>}
        <button type="submit" disabled={preview || !photo || busy} className="upload-button">
          {busy?'Menganalisis…':'Analisis dengan '+(model==='vgg16'?'VGG16':'ResNet101')}
        </button>
      </form>:modal==='about'?<>
        <h2>Tentang Begelamang</h2>
        <p>Foto dianalisis oleh model pretrained ResNet101 dan VGG16. Datasetnya diambil dari Intel Image Classification. Aplikasi mencocokkan kategori tertinggi dengan katalog yang ada.</p>
        <p>Kategori model meliputi arsitektur, hutan, gletser, pegunungan, bahari, dan jelajah kota. Untuk gletser, pegunungan ditampilkan sebagai alternatif.</p>
          </>:modal&&<>
        <Photo key={modal.id} place={modal} detail/>
        <h2>{modal.name}</h2><b>{modal.area} · {categories[modal.category]}</b>
        <p>{modal.description}</p>
        <a className="detail-button" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(modal.name+' Lombok')}>Cari di Google Maps ↗</a>
      </>}
    </dialog>
  </div>
}

