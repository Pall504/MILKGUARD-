import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Milk, ShieldCheck, Users, ClipboardList, Truck, LogOut, Plus, RefreshCw } from 'lucide-react';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
function App() {
  const [token,setToken] = useState(localStorage.getItem('milkguard_token') || '');
  const [role,setRole] = useState(localStorage.getItem('milkguard_role') || '');
  const [username,setUsername] = useState(localStorage.getItem('milkguard_user') || '');
  const [page,setPage] = useState('Dashboard');
  const [data,setData] = useState({summary:null,suppliers:[],lots:[],checks:[]});
  const [message,setMessage] = useState('');
  const [login,setLogin] = useState({username:'collector',password:'MilkGuard123!'});
  const [supplier,setSupplier] = useState({name:'',phone:'',village:''});
  const [lot,setLot] = useState({lot_code:'',supplier_id:'',volume_liters:'',notes:''});
  const [quality,setQuality] = useState({lot_id:'',fat_percent:'3.5',snf_percent:'8.5',temperature_c:'4',adulterant_detected:false,remarks:''});
  const [tanker,setTanker] = useState({capacity_liters:'10000',loaded_liters:'8500'});
  const [tankerResult,setTankerResult] = useState(null);
  async function request(path, options={}) {
    const res = await fetch(API+path,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(options.headers||{})}});
    const body = await res.json().catch(()=>({detail:'Unexpected server response'}));
    if(!res.ok) throw new Error(body.detail || 'Request failed');
    return body;
  }
  async function load() {
    if(!token) return;
    try {
      const [summary,suppliers,lots,checks] = await Promise.all([
        request('/dashboard/summary'),request('/suppliers'),request('/lots'),request('/quality-checks')
      ]);
      setData({summary,suppliers,lots,checks});
    } catch(e) { setMessage(e.message); }
  }
  useEffect(()=>{load()},[token]);
  async function signIn(e) {
    e.preventDefault();
    try {
      const form = new URLSearchParams(login);
      const res = await fetch(API+'/auth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form});
      const body = await res.json(); if(!res.ok) throw new Error(body.detail || 'Login failed');
      setToken(body.access_token); setRole(body.role); setUsername(body.username);
      localStorage.setItem('milkguard_token',body.access_token);localStorage.setItem('milkguard_role',body.role);localStorage.setItem('milkguard_user',body.username);setMessage('');
    } catch(e){setMessage(e.message)}
  }
  function signOut(){setToken('');setRole('');localStorage.clear();setData({summary:null,suppliers:[],lots:[],checks:[]})}
  async function submit(path,body,success){try{await request(path,{method:'POST',body:JSON.stringify(body)});setMessage(success);await load()}catch(e){setMessage(e.message)}}
  if(!token) return <main className="login"><form className="login-card" onSubmit={signIn}><div className="logo"><Milk/></div><h1>MilkGuard</h1><p>Milk Quality & Safety Management</p><label>Username<input value={login.username} onChange={e=>setLogin({...login,username:e.target.value})}/></label><label>Password<input type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/></label><button className="primary">Sign in</button><small>Demo: collector / MilkGuard123! · quality / MilkGuard123!</small>{message&&<p className="error">{message}</p>}</form></main>;
  const nav=[['Dashboard','grid'],['Suppliers','users'],['Milk Lots','lots'],['Quality Checks','quality'],['Tanker Safety','tanker']];
  return <div className="app"><aside><div className="brand"><Milk/><div><b>MilkGuard</b><small>QUALITY & SAFETY</small></div></div><nav>{nav.map(([n])=><button className={page===n?'active':''} onClick={()=>setPage(n)} key={n}>{n}</button>)}</nav><div className="user"><b>{username}</b><small>{role}</small><button onClick={signOut}><LogOut size={15}/> Sign out</button></div></aside><main className="main"><header><div><span className="overline">MILK COLLECTION OPERATIONS</span><h1>{page}</h1></div><button className="light" onClick={load}><RefreshCw size={16}/> Refresh</button></header>{message&&<div className="notice">{message}<button onClick={()=>setMessage('')}>×</button></div>}
  {page==='Dashboard'&&<><section className="stats">{[['Suppliers',data.summary?.supplier_count],['Milk lots',data.summary?.lot_count],['On hold',data.summary?.held_lots],['Total litres',data.summary?.total_volume_liters]].map(([k,v])=><article><small>{k}</small><strong>{v??'—'}</strong></article>)}</section><Panel title="Recent milk lots"><Lots lots={data.lots.slice(0,8)}/></Panel></>}
  {page==='Suppliers'&&<><Panel title="Register supplier">{role==='collector'?<form className="inline-form" onSubmit={e=>{e.preventDefault();submit('/suppliers',supplier,'Supplier registered')}}><input placeholder="Supplier name" required value={supplier.name} onChange={e=>setSupplier({...supplier,name:e.target.value})}/><input placeholder="Phone" value={supplier.phone} onChange={e=>setSupplier({...supplier,phone:e.target.value})}/><input placeholder="Village" value={supplier.village} onChange={e=>setSupplier({...supplier,village:e.target.value})}/><button className="primary"><Plus size={15}/> Add</button></form>:<p>Only collectors can register suppliers.</p>}</Panel><Panel title="Supplier directory"><table><thead><tr><th>Name</th><th>Phone</th><th>Village</th></tr></thead><tbody>{data.suppliers.map(s=><tr><td>{s.name}</td><td>{s.phone}</td><td>{s.village}</td></tr>)}</tbody></table></Panel></>}
  {page==='Milk Lots'&&<><Panel title="Create milk lot">{role==='collector'?<form className="inline-form" onSubmit={e=>{e.preventDefault();submit('/lots',{...lot,supplier_id:+lot.supplier_id,volume_liters:+lot.volume_liters},'Milk lot created');}}><input placeholder="Lot code" required value={lot.lot_code} onChange={e=>setLot({...lot,lot_code:e.target.value})}/><select required value={lot.supplier_id} onChange={e=>setLot({...lot,supplier_id:e.target.value})}><option value="">Select supplier</option>{data.suppliers.map(s=><option value={s.id}>{s.name}</option>)}</select><input type="number" min="0.1" placeholder="Volume (L)" value={lot.volume_liters} onChange={e=>setLot({...lot,volume_liters:e.target.value})}/><input placeholder="Notes" value={lot.notes} onChange={e=>setLot({...lot,notes:e.target.value})}/><button className="primary">Create lot</button></form>:<p>Only collectors can create lots.</p>}</Panel><Panel title="Milk lot register"><Lots lots={data.lots}/></Panel></>}
  {page==='Quality Checks'&&<><Panel title="Submit quality test">{role==='qualityOfficer'?<form className="form-grid" onSubmit={e=>{e.preventDefault();const {lot_id,...rest}=quality;submit(`/lots/${lot_id}/quality-check`,{...rest,fat_percent:+rest.fat_percent,snf_percent:+rest.snf_percent,temperature_c:+rest.temperature_c},'Quality check saved; lot status updated automatically')}}><select required value={quality.lot_id} onChange={e=>setQuality({...quality,lot_id:e.target.value})}><option value="">Select pending lot</option>{data.lots.filter(l=>l.status==='PENDING').map(l=><option value={l.id}>{l.lot_code} — {l.supplier}</option>)}</select><input type="number" step=".01" placeholder="Fat %" value={quality.fat_percent} onChange={e=>setQuality({...quality,fat_percent:e.target.value})}/><input type="number" step=".01" placeholder="SNF %" value={quality.snf_percent} onChange={e=>setQuality({...quality,snf_percent:e.target.value})}/><input type="number" step=".1" placeholder="Temperature °C" value={quality.temperature_c} onChange={e=>setQuality({...quality,temperature_c:e.target.value})}/><label className="check"><input type="checkbox" checked={quality.adulterant_detected} onChange={e=>setQuality({...quality,adulterant_detected:e.target.checked})}/> Adulterant detected</label><input placeholder="Remarks" value={quality.remarks} onChange={e=>setQuality({...quality,remarks:e.target.value})}/><button className="primary">Evaluate & save</button></form>:<p>Sign in as quality officer to submit quality checks.</p>}<small className="hint">Starter thresholds: fat ≥ 3.0%, SNF ≥ 8.0%, temperature ≤ 8°C, no adulterant. Adjust to approved standards.</small></Panel><Panel title="Quality check history"><table><thead><tr><th>Lot</th><th>Fat</th><th>SNF</th><th>Temp</th><th>Result</th></tr></thead><tbody>{data.checks.map(c=><tr><td>{c.lot_code}</td><td>{c.fat_percent}%</td><td>{c.snf_percent}%</td><td>{c.temperature_c}°C</td><td><Status value={c.passed?'PASSED':'FAILED'}/></td></tr>)}</tbody></table></Panel></>}
  {page==='Tanker Safety'&&<Panel title="Tanker capacity validation"><form className="inline-form" onSubmit={async e=>{e.preventDefault();try{setTankerResult(await request('/tanker/check',{method:'POST',body:JSON.stringify({capacity_liters:+tanker.capacity_liters,loaded_liters:+tanker.loaded_liters})}))}catch(e){setMessage(e.message)}}}><input type="number" min="1" value={tanker.capacity_liters} onChange={e=>setTanker({...tanker,capacity_liters:e.target.value})} placeholder="Safe capacity (L)"/><input type="number" min="1" value={tanker.loaded_liters} onChange={e=>setTanker({...tanker,loaded_liters:e.target.value})} placeholder="Loaded volume (L)"/><button className="primary">Calculate</button></form>{tankerResult&&<div className="result"><h2>{tankerResult.within_capacity?'Within capacity':'Capacity exceeded'}</h2><p>Utilization: <b>{tankerResult.utilization_percent}%</b></p><p>Remaining capacity: <b>{tankerResult.remaining_liters} L</b></p></div>}<small className="hint">This validates volume against entered capacity only; it is not a legal or engineering safety certification.</small></Panel>)}</main></div>;
}
function Panel({title,children}){return <section className="panel"><h2>{title}</h2>{children}</section>}
function Status({value}){return <span className={'status '+(value==='PASSED'?'good':'bad')}>{value}</span>}
function Lots({lots}){return <table><thead><tr><th>Lot code</th><th>Supplier</th><th>Volume</th><th>Collected</th><th>Status</th></tr></thead><tbody>{lots.map(l=><tr key={l.id}><td>{l.lot_code}</td><td>{l.supplier}</td><td>{l.volume_liters} L</td><td>{new Date(l.collection_time).toLocaleString()}</td><td><Status value={l.status}/></td></tr>)}</tbody></table>}
createRoot(document.getElementById('root')).render(<App/>);
