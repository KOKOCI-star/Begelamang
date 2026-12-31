import { useEffect, useState } from 'react'

// Hanya nama file publik yang dikirim ke Wikimedia. Foto unggahan tetap di Flask.
const names = {
  rinjani:'Segara Anak from the Sembalun crater rim of Mount Rinjani at dawn.jpg',
  pergasingan:'Bukit Pergasingan.jpg',
  sendang:'Air Terjun Sendang Gile.jpg',
  selong:'Selong belanak, Lombok Island.jpg',
  tanjung:'Tanjung Aan, Lombok.jpg',
  mayura:'Mayura Park, Mataram, Lombok 20.jpg',
  sade:'Desa Sade, Lombok.jpg'
}
const cache = new Map()
function commons(name) {
  if (!cache.has(name)) {
    const params = new URLSearchParams({
      origin:'*',action:'query',format:'json',formatversion:'2',prop:'imageinfo',
      titles:'File:'+name, iiprop:'url|extmetadata', iiurlwidth:'500'
    })
    cache.set(name,fetch('https://commons.wikimedia.org/w/api.php?'+params)
      .then(res=>res.json()).then(data=>{
        const info=data.query.pages[0].imageinfo[0]
        const meta=info.extmetadata
        const plain = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim()
        const author=plain(meta.Artist?.value), license=plain(meta.LicenseShortName?.value)
        if (!author || !license || !info.thumburl) return null
        return {url:info.thumburl, author, license, source:info.descriptionurl, terms:meta.LicenseUrl?.value}
      }).catch(()=>null))
  }
  return cache.get(name)
}

function Illustration({p}) {
  const [sky, ridge, base] = {
    mountain:['#ffcb93','#758984','#275242'], forest:['#d5e6bf','#62936a','#124238'],
    sea:['#95d8e9','#588378','#188c9f'], street:['#eeb697','#a66e54','#563b3a'],
    buildings:['#f6d493','#ac7752','#75432d']
  }[p.category]
  return <svg className="scene" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" role="img" aria-label={'Ilustrasi '+p.name}>
    <rect width="160" height="110" fill={sky}/><circle cx={p.id.length*11} cy="32" r="17" fill="#fff5ca"/>
    <path fill={ridge} d="M0 72L27 43 41 52 73 20 85 25 94 23 160 78V110H0Z"/>
    <path fill={base} d={p.category==='sea'?'M0 72H160V110H0Z':'M0 49Q36 60 78 82Q126 53 160 61V110H0Z'}/>
    <path fill="#fff1bd" opacity=".55" d="M0 103Q63 65 160 91V93Q64 69 0 110Z"/>
    {['street','buildings'].includes(p.category)&&[10,48,86,124].map(x=><path key={x} transform={'translate('+x+' 50)'} fill="#ffdfad" d="M0 38V14L15 0 30 14V38H19V22H11V38Z"/>)}
    {p.category==='forest'&&[15,38,108,135].map(x=><path key={x} transform={'translate('+x+' 30)'} fill={base} d="M0 45L12 0 24 45Z"/>)}
  </svg>
}

export default function Photo({place, detail=false}) {
  const [img,setImg]=useState(null)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    let alive=true
    const name=names[place.id]
    if (name && !window.BEGELAMANG_PREVIEW) commons(name).then(photo=>{if(alive)setImg(photo)})
    return ()=>{alive=false}
  },[place.id])
  if (!img || failed) return <><Illustration p={place}/>{detail&&<small>Ilustrasi kategori wisata</small>}</>
  return <><img src={img.url} alt={place.name} onError={()=>fail(true)}/>
    {detail&&<small>Foto <a href={img.source} target="_blank" rel="noreferrer">{img.author}</a> · <a href={img.terms || img.source} target="_blank" rel="noreferrer">{img.license}</a> · Wikimedia Commons · Tampilan dipotong</small>}
  </>
}
