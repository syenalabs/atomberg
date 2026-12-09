import { useCallback, useEffect, useMemo, useState } from 'react';
import { Fan as FanIcon, Power, PowerOff, RefreshCw, Wind, Moon, Clock3, Lightbulb, LogOut, Wifi, WifiOff, LoaderCircle, Eye, EyeOff } from 'lucide-react';
import { clearToken, getFans, getToken, login, sendCommand, setToken, socketUrl, type Fan } from './api';

export default function App() {
  const [token, setTokenState] = useState(getToken());
  const [password, setPassword] = useState('');
  const [fans, setFans] = useState<Fan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [showLiveData, setShowLiveData] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) return;
    setLoading(true);
    try { const result = await getFans(); setFans(result.fans); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!token) return;
    void refresh();
    const ws = new WebSocket(socketUrl());
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'snapshot') setFans(message.fans || []);
        if (message.type === 'fan_state') setFans(current => {
          const incoming = message.fan as Fan;
          const exists = current.some(f => f.device_id === incoming.device_id);
          return exists ? current.map(f => f.device_id === incoming.device_id ? { ...f, ...incoming } : f) : [...current, incoming];
        });
        setLastUpdate(new Date());
      } catch { /* Ignore malformed messages. */ }
    };
    ws.onclose = () => setNotice('Live updates disconnected. Reconnecting on page refresh.');
    ws.onopen = () => setNotice('');
    return () => ws.close();
  }, [token, refresh]);

  const onlineCount = useMemo(() => fans.filter(f => f.online).length, [fans]);
  const act = async (fan: Fan, command: Record<string, number>, label: string) => {
    setBusy(`${fan.device_id}:${label}`); setError(''); setNotice('');
    try { const result = await sendCommand(fan.device_id, command); setNotice(result.message); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  };
  const logout = () => { clearToken(); setTokenState(''); setFans([]); };

  if (!token) return <main className="login-wrap"><section className="login-card">
    <div className="brand-mark"><FanIcon size={25}/></div><p className="eyebrow">LOCAL SMART HOME</p><h1>Atomberg Control</h1>
    <p className="muted">Sign in to your private fan controller.</p>
    <form onSubmit={async e => { e.preventDefault(); setError(''); try { const result = await login(password); setToken(result.token); setTokenState(result.token); } catch (err) { setError((err as Error).message); } }}>
      <label htmlFor="password">Controller password</label><input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
      {error && <p className="error">{error}</p>}<button className="primary full" type="submit">Connect dashboard</button>
    </form><p className="tiny muted">Your password is sent only to your configured backend over HTTPS.</p>
  </section></main>;

  return <main className="shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><FanIcon size={22}/></div><div><strong>Atomberg</strong><span>LOCAL CONTROL</span></div></div><div className="top-actions"><span className="connection"><i/> {onlineCount} online</span><button className="secondary" onClick={() => setShowLiveData(current => !current)} aria-pressed={showLiveData} title={showLiveData ? 'Hide live data' : 'Show live data'}>{showLiveData ? <EyeOff size={15}/> : <Eye size={15}/>}{showLiveData ? 'Hide live data' : 'Show live data'}</button><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh"><RefreshCw size={17}/></button><button className="icon-button" onClick={logout} aria-label="Sign out"><LogOut size={17}/></button></div></header>
    <section className="intro"><div><p className="eyebrow">YOUR HOME</p><h1>Fan dashboard</h1><p className="muted">Control your fans over your local network.</p></div><div className="network-pill"><Wifi size={15}/> LAN CONTROL</div></section>
    {error && <div className="alert error">{error}</div>}{notice && <div className="alert">{notice}</div>}
    {loading && fans.length === 0 ? <div className="empty"><LoaderCircle className="spin"/> Discovering fans…</div> : fans.length === 0 ? <div className="empty"><WifiOff size={30}/><h2>No fans discovered yet</h2><p>Make sure your smart fan is connected to the same Wi-Fi network as the backend server.</p><button className="secondary" onClick={() => void refresh()}>Try again</button></div> : <section className="fan-grid">{fans.map(fan => <article className="fan-card" key={fan.device_id}>
      <div className="card-head"><div className="fan-avatar"><FanIcon size={24}/></div><div className="fan-meta"><h2>{fan.name || 'Atomberg Fan'}</h2><span>{fan.series || 'Smart fan'} · {fan.ip}</span></div><span className={`status ${fan.online ? 'online' : ''}`}><i/>{fan.online ? 'Online' : 'Offline'}</span></div>
      {/* Keep unknown live-data fields distinct from confirmed OFF / Normal states. */}
      <div className="fan-state"><div><span className="muted">POWER</span><strong>{fan.power === undefined ? '—' : fan.power ? 'ON' : 'OFF'}</strong></div><div><span className="muted">SPEED</span><strong>{fan.speed ?? '—'}<small>/ 6</small></strong></div><div><span className="muted">MODE</span><strong>{fan.sleep === undefined ? '—' : fan.sleep ? 'Sleep' : 'Normal'}</strong></div></div>
      <div className="control-label">FAN SPEED</div><div className="speed-row">{[1,2,3,4,5,6].map(speed => <button key={speed} className={`speed ${fan.speed === speed ? 'selected' : ''}`} disabled={!fan.online || !!busy} onClick={() => void act(fan, { power: 1, speed }, `speed-${speed}`)}>{speed}</button>)}</div>
      <div className="actions"><button className={`action power ${fan.power ? 'active' : ''}`} disabled={!fan.online || !!busy} onClick={() => void act(fan, { power: 1 }, 'power-on')}><Power size={17}/>Turn on</button><button className={`action power-off ${fan.power !== undefined && !fan.power ? 'active' : ''}`} disabled={!fan.online || !!busy} onClick={() => void act(fan, { power: 0 }, 'power-off')}><PowerOff size={17}/>Turn off</button><button className={`action ${fan.sleep ? 'active' : ''}`} disabled={!fan.online || !!busy} onClick={() => void act(fan, { sleep: fan.sleep ? 0 : 1 }, 'sleep')}><Moon size={17}/>Sleep</button><button className={`action ${fan.led ? 'active' : ''}`} disabled={!fan.online || !!busy} onClick={() => void act(fan, { led: fan.led ? 0 : 1 }, 'led')}><Lightbulb size={17}/>LED</button></div>
      <div className="timer-row"><Clock3 size={16}/><span>Off timer</span><select aria-label="Off timer" value={String(fan.timer ?? 0)} disabled={!fan.online || !!busy} onChange={e => void act(fan, { timer: Number(e.target.value) }, 'timer')}><option value="0">Off</option><option value="1">1 hour</option><option value="2">2 hours</option><option value="3">3 hours</option><option value="4">6 hours</option></select></div>
      {showLiveData && <section className="live-data" aria-label="Live data"><div className="control-label">LIVE DATA</div><pre>{JSON.stringify({
        online: fan.online,
        power: fan.power ?? null,
        speed: fan.speed ?? null,
        sleep: fan.sleep ?? null,
        timer: fan.timer ?? null,
        led: fan.led ?? null,
        last_seen: fan.last_seen ?? null,
        raw: fan.raw ?? null,
      }, null, 2)}</pre></section>}
      <p className="device-id">ID · {fan.device_id}</p>
    </article>)}</section>}
    <footer><span><Wind size={14}/> Built for local-first control</span><span>{lastUpdate ? `Updated ${lastUpdate.toLocaleTimeString()}` : 'Waiting for fan status'}</span></footer>
  </main>;
}
