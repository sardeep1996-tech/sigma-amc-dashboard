import React, { useEffect, useState } from 'react';
import { isConfigured, supabase } from './supabase';

const sections = [
  ['Overview','layout-dashboard'], ['Stations','map-pin'], ['Material Stock','package'],
  ['Failure Register','alert-triangle'], ['AMC Register','clipboard-check']
];

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [section, setSection] = useState('Overview');
  const [data, setData] = useState({stations:[], failures:[], amc:[], materials:[]});

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session?.user) loadDashboard(); else { setProfile(null); } }, [session]);

  async function loadDashboard() {
    setMessage('');
    const uid = session.user.id;
    const [p,s,f,a,m] = await Promise.all([
      supabase.from('engineer_profiles').select('engineer_name,role').eq('id',uid).maybeSingle(),
      supabase.from('stations').select('id,station_name,division,engineer_id').order('station_name'),
      supabase.from('failure_register').select('id,status,failure_date,equipment,station_id').order('failure_date',{ascending:false}).limit(100),
      supabase.from('amc_register').select('id,status,work_date,work_details,station_id').order('work_date',{ascending:false}).limit(100),
      supabase.from('material_stock').select('id,material_name,material_code,quantity,unit').order('material_name')
    ]);
    if (p.error) setMessage('Profile: ' + p.error.message);
    if (s.error || f.error || a.error || m.error) setMessage([s.error,f.error,a.error,m.error].filter(Boolean).map(e=>e.message).join(' • '));
    setProfile(p.data);
    setData({stations:s.data||[], failures:f.data||[], amc:a.data||[], materials:m.data||[]});
  }

  async function signIn(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    const {error} = await supabase.auth.signInWithPassword({email,password});
    setBusy(false); if(error) setMessage(error.message);
  }
  async function signOut() { await supabase.auth.signOut(); setData({stations:[],failures:[],amc:[],materials:[]}); }

  if (!isConfigured) return <main className="setup"><div className="setup-card"><div className="brand-mark">Σ</div><p className="eyebrow">SIGMA RAIL SYSTEM</p><h1>AMC Management Dashboard</h1><p className="muted">Frontend starter is ready. Add your Supabase project settings to connect it.</p><ol><li>Rename <code>.env.example</code> to <code>.env</code>.</li><li>Enter your Supabase Project URL and Publishable Key.</li><li>Run <code>npm install</code> then <code>npm run dev</code>.</li></ol><p className="warning">Do not use a secret or service_role key in this frontend.</p></div></main>;

  if (!session) return <main className="login-wrap"><form className="login-card" onSubmit={signIn}><div className="brand-mark">Σ</div><p className="eyebrow">SIGMA RAIL SYSTEM</p><h1>AMC Dashboard</h1><p className="muted">Sign in with your authorised account.</p><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label><button disabled={busy}>{busy?'Signing in…':'Sign in'}</button>{message&&<p className="error">{message}</p>}<p className="tiny">Access is controlled by Supabase Authentication and database policies.</p></form></main>;

  const stats = [
    ['Stations',data.stations.length,'map-pin'], ['Open Failures',data.failures.filter(x=>(x.status||'').toLowerCase()!=='closed' && (x.status||'').toLowerCase()!=='resolved').length,'alert-triangle'],
    ['AMC Records',data.amc.length,'clipboard-check'], ['Material Items',data.materials.length,'package']
  ];
  return <div className="app-shell">
    <aside className="sidebar"><div className="side-brand"><span className="brand-mark small">Σ</span><div><b>SIGMA AMC</b><small>Management System</small></div></div><nav>{sections.map(([name])=><button key={name} className={section===name?'nav-item active':'nav-item'} onClick={()=>setSection(name)}>{name}</button>)}</nav><div className="side-bottom"><small>{profile?.engineer_name||session.user.email}<br/>{profile?.role||'Role not assigned'}</small><button className="logout" onClick={signOut}>Sign out</button></div></aside>
    <main className="main"><header className="topbar"><div><p className="eyebrow">ENGINEER & AMC OPERATIONS</p><h1>{section}</h1></div><button className="refresh" onClick={loadDashboard}>Refresh data</button></header>
      {message&&<div className="notice">{message}</div>}
      {section==='Overview'&&<><div className="welcome"><div><h2>Welcome, {profile?.engineer_name||'User'}</h2><p>Live operational summary from your Supabase database.</p></div><span className="role-pill">{profile?.role||'Pending role'}</span></div><div className="stat-grid">{stats.map(([label,value])=><div className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="panel"><div className="panel-head"><h2>Station list</h2><span>{data.stations.length} stations</span></div><div className="station-grid">{data.stations.map(s=><div className="station" key={s.id}><b>{s.station_name}</b><small>{s.division||'Division not set'}</small></div>)}</div>{!data.stations.length&&<p className="muted">No stations are visible to this account. Check the station RLS policy and assignments.</p>}</div></>}
      {section==='Stations'&&<Table title="Stations" rows={data.stations.map(x=>[x.station_name,x.division||'—',x.engineer_id||'Unassigned'])} heads={['Station','Division','Engineer ID']}/>}
      {section==='Material Stock'&&<Table title="Material Stock" rows={data.materials.map(x=>[x.material_name,x.material_code||'—',`${x.quantity??0} ${x.unit||''}`])} heads={['Material','Code','Balance']}/>}
      {section==='Failure Register'&&<Table title="Recent failures" rows={data.failures.map(x=>[x.failure_date?new Date(x.failure_date).toLocaleString():'—',x.equipment||'—',x.status||'Pending'])} heads={['Date','Equipment','Status']}/>}
      {section==='AMC Register'&&<Table title="AMC records" rows={data.amc.map(x=>[x.work_date||'—',x.work_details||'—',x.status||'Pending'])} heads={['Work date','Work details','Status']}/>}
      <footer>SIGMA AMC • Secure access through Supabase • Responsive web dashboard</footer>
    </main>
  </div>;
}

function Table({title,heads,rows}) { return <section className="panel"><div className="panel-head"><h2>{title}</h2><span>{rows.length} records</span></div><div className="table-wrap"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="muted empty">No records available.</p>}</div></section>; }