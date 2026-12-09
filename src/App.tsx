import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Activity, ArrowRight, ChevronDown, Clock3, Download, Eye, EyeOff, Fan as FanIcon, Lightbulb, LoaderCircle,
  LogOut, Moon, Power, RefreshCw, Share, Smartphone, Sun, Wifi, WifiOff, X,
} from 'lucide-react';
import { clearToken, getFans, getToken, login, sendCommand, setToken, socketUrl, UnauthorizedError, type Fan } from './api';

type Theme = 'light' | 'dark';

const THEME_KEY = 'atomberg_theme';

const readStoredTheme = (): Theme | null => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
};

const initialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'dark';
  return readStoredTheme() ?? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
};

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const isStandaloneDisplay = () => {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || iosStandalone;
};

const isIosDevice = () => {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

const SPEEDS = [1, 2, 3, 4, 5, 6];
const TIMERS: { value: number; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 1, label: '1h' },
  { value: 2, label: '2h' },
  { value: 3, label: '3h' },
  { value: 4, label: '6h' },
];
const timerLabel = (value?: number) => {
  if (value === undefined) return '—';
  const match = TIMERS.find(t => t.value === value);
  return match ? (match.value === 0 ? 'None' : match.label) : String(value);
};

export default function App() {
  const [token, setTokenState] = useState(getToken());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [fans, setFans] = useState<Fan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [live, setLive] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [showLiveData, setShowLiveData] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [isStandalone, setIsStandalone] = useState(isStandaloneDisplay);
  const [isIos] = useState(isIosDevice);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const refresh = useCallback(async () => {
    if (!getToken()) return;
    setLoading(true);
    try { const result = await getFans(); setFans(result.fans); setError(''); }
    catch (e) { if (e instanceof UnauthorizedError) { setTokenState(''); setFans([]); } setError((e as Error).message); }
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
    ws.onclose = () => { setLive(false); setNotice('Live updates disconnected. Reconnecting on page refresh.'); };
    ws.onopen = () => { setLive(true); setNotice(''); };
    return () => ws.close();
  }, [token, refresh]);

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      setShowInstallHelp(false);
    };
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const onDisplayMode = () => setIsStandalone(isStandaloneDisplay());
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    displayMode.addEventListener?.('change', onDisplayMode);
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      displayMode.removeEventListener?.('change', onDisplayMode);
    };
  }, []);

  useEffect(() => {
    if (!showInstallHelp) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowInstallHelp(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInstallHelp]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f1f1f1' : '#050505');
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute('content', theme === 'light' ? 'default' : 'black-translucent');
  }, [theme]);

  useEffect(() => {
    if (readStoredTheme()) return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => setTheme(media.matches ? 'light' : 'dark');
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  const toggleTheme = () => {
    setTheme(current => {
      const next: Theme = current === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(THEME_KEY, next); } catch { /* Private mode. */ }
      return next;
    });
  };

  const themeLabel = `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`;

  const canInstall = !isStandalone && (!!installPrompt || isIos);

  const installApp = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
        setIsStandalone(true);
      }
    } catch {
      setShowInstallHelp(true);
    }
  };

  const onlineCount = useMemo(() => fans.filter(f => f.online).length, [fans]);
  const runningCount = useMemo(() => fans.filter(f => f.online && f.power).length, [fans]);

  const act = async (fan: Fan, command: Record<string, number>, label: string) => {
    setBusy(`${fan.device_id}:${label}`); setError(''); setNotice('');
    try { const result = await sendCommand(fan.device_id, command); setNotice(result.message); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  };
  const logout = () => { clearToken(); setTokenState(''); setFans([]); setLive(false); };

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setSigningIn(true);
    try { const result = await login(password); setToken(result.token); setTokenState(result.token); setPassword(''); }
    catch (err) { setError((err as Error).message); }
    finally { setSigningIn(false); }
  };

  if (!token) return (
    <main className="login-wrap">
      <button type="button" className="key key-icon theme-fab" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>
      <div className="login-orb" aria-hidden="true"><FanIcon strokeWidth={0.6} /></div>
      <section className="login-card surface">
        <div className="brand-mark lg"><FanIcon size={26} /></div>
        <p className="eyebrow">Local smart home</p>
        <h1>Atomberg<br />Control</h1>
        <p className="lede">Sign in to your private fan controller.</p>
        <form onSubmit={submitLogin}>
          <label htmlFor="password">Controller password</label>
          <div className="field">
            <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" required />
            <button type="button" className="field-toggle" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="key key-primary key-lg" type="submit" disabled={signingIn}>
            {signingIn ? <LoaderCircle size={17} className="spin" /> : null}
            <span>{signingIn ? 'Connecting…' : 'Connect dashboard'}</span>
            {!signingIn && <ArrowRight size={17} />}
          </button>
        </form>
        <p className="fineprint">Your password is sent only to your configured backend over HTTPS.</p>
        {canInstall && (
          <button type="button" className="install-cta" onClick={() => void installApp()}>
            <Download size={15} /><span>Install app</span>
          </button>
        )}
      </section>
      {showInstallHelp && <InstallHelp isIos={isIos} onClose={() => setShowInstallHelp(false)} />}
    </main>
  );

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><FanIcon size={20} /></div>
          <div><strong>Atomberg</strong><span>Local control</span></div>
        </div>
        <div className="top-actions">
          <span className={`live-pill ${live ? 'is-live' : ''}`} title={live ? 'Live connection' : 'Offline'}><i /><span className="pill-label">{live ? 'Live' : 'Offline'}</span></span>
          {canInstall && (
            <button className="key key-sm install-key" onClick={() => void installApp()} aria-label="Install app" title="Install app">
              <Download size={15} /><span className="hide-sm">Install</span>
            </button>
          )}
          <button className="key key-icon theme-key" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button className="key key-sm data-key" onClick={() => setShowLiveData(v => !v)} aria-pressed={showLiveData} title={showLiveData ? 'Hide live data' : 'Show live data'}>
            {showLiveData ? <EyeOff size={15} /> : <Eye size={15} />}<span className="hide-sm">{showLiveData ? 'Hide data' : 'Show data'}</span>
          </button>
          <button className="key key-icon" onClick={() => void refresh()} aria-label="Refresh" title="Refresh"><RefreshCw size={16} className={loading ? 'spin' : ''} /></button>
          <button className="key key-icon" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
        </div>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">Your home</p>
          <h1>Fan dashboard</h1>
          <p className="lede">Control every fan on your local network, instantly.</p>
        </div>
        <dl className="stats surface">
          <div><dt>Fans</dt><dd>{fans.length}</dd></div>
          <div><dt>Online</dt><dd>{onlineCount}</dd></div>
          <div><dt>Running</dt><dd>{runningCount}</dd></div>
          <div><dt>Network</dt><dd className="stat-icon"><Wifi size={20} /> LAN</dd></div>
        </dl>
      </section>

      {error && <div className="alert alert-error" role="alert"><span>{error}</span><button className="alert-close" onClick={() => setError('')} aria-label="Dismiss"><X size={14} /></button></div>}
      {notice && <div className="alert" role="status"><span>{notice}</span><button className="alert-close" onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}

      {loading && fans.length === 0 ? (
        <div className="empty surface"><LoaderCircle size={28} className="spin" /><h2>Discovering fans…</h2><p>Listening for state broadcasts on your network.</p></div>
      ) : fans.length === 0 ? (
        <div className="empty surface">
          <div className="empty-icon"><WifiOff size={26} /></div>
          <h2>No fans discovered yet</h2>
          <p>Make sure your smart fan is connected to the same Wi-Fi network as the backend server.</p>
          <button className="key" onClick={() => void refresh()}><RefreshCw size={15} />Try again</button>
        </div>
      ) : (
        <section className="fan-grid">
          {fans.map(fan => <FanCard key={fan.device_id} fan={fan} busy={busy} showLiveData={showLiveData} act={act} />)}
        </section>
      )}

      <footer>
        <span><Activity size={13} /> Built for local-first control</span>
        <span>{lastUpdate ? `Updated ${lastUpdate.toLocaleTimeString()}` : 'Waiting for fan status'}</span>
      </footer>
      {showInstallHelp && <InstallHelp isIos={isIos} onClose={() => setShowInstallHelp(false)} />}
    </main>
  );
}

function InstallHelp({ isIos, onClose }: { isIos: boolean; onClose: () => void }) {
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="sheet surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        onClick={event => event.stopPropagation()}
      >
        <button type="button" className="sheet-close" onClick={onClose} aria-label="Close install instructions" autoFocus>
          <X size={16} />
        </button>
        <div className="sheet-icon"><Smartphone size={22} /></div>
        <h2 id="install-title">Install Atomberg</h2>
        <p className="sheet-lede">Add the controller to your home screen for a full-screen, app-like experience with your session remembered.</p>
        <ol className="sheet-steps">
          {isIos ? (
            <>
              <li><b>1</b><span>Open this page in <strong>Safari</strong>.</span></li>
              <li><b>2</b><span>Tap the <Share size={14} className="inline-icon" /> <strong>Share</strong> button in the toolbar.</span></li>
              <li><b>3</b><span>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</span></li>
            </>
          ) : (
            <>
              <li><b>1</b><span>Open the browser menu (<strong>⋮</strong> or <strong>…</strong>).</span></li>
              <li><b>2</b><span>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span></li>
              <li><b>3</b><span>Confirm to launch Atomberg in its own window.</span></li>
            </>
          )}
        </ol>
        <p className="sheet-note">On iOS, only Safari can install web apps. Chrome and Firefox on iPhone will not show the option.</p>
      </section>
    </div>
  );
}

type ActFn = (fan: Fan, command: Record<string, number>, label: string) => Promise<void>;

function FanCard({ fan, busy, showLiveData, act }: { fan: Fan; busy: string; showLiveData: boolean; act: ActFn }) {
  const disabled = !fan.online || !!busy;
  const isBusy = (label: string) => busy === `${fan.device_id}:${label}`;
  const running = !!fan.online && !!fan.power;
  const speed = fan.speed ?? 0;
  // Faster spin at higher speed; 1 → ~2.4s per turn, 6 → ~0.35s.
  const spin = `${Math.max(0.35, 2.8 - speed * 0.41).toFixed(2)}s`;
  const timer = fan.timer ?? 0;

  return (
    <article className={`fan-card surface ${fan.online ? '' : 'is-offline'}`}>
      <div className="card-head">
        <div className="fan-meta">
          <h2>{fan.name || 'Atomberg Fan'}</h2>
          <span>{fan.series || 'Smart fan'} · {fan.ip}</span>
        </div>
        <span className={`status ${fan.online ? 'online' : ''}`}><i />{fan.online ? 'Online' : 'Offline'}</span>
      </div>

      <div className="console">
        <div className={`dial ${running ? 'running' : ''}`} style={{ '--spin': spin } as CSSProperties}>
          <div className="dial-ticks" />
          <div className="dial-face">
            <FanIcon className="dial-fan" size={44} strokeWidth={1.4} />
          </div>
          <span className="dial-label">{running ? `Speed ${speed || '—'}` : fan.power === undefined ? 'Unknown' : 'Standby'}</span>
        </div>

        {/* Keep unknown live-data fields distinct from confirmed OFF / Normal states. */}
        <dl className="readouts">
          <div><dt>Power</dt><dd>{fan.power === undefined ? '—' : fan.power ? 'On' : 'Off'}</dd></div>
          <div><dt>Speed</dt><dd>{fan.speed ?? '—'}<small>/6</small></dd></div>
          <div><dt>Mode</dt><dd>{fan.sleep === undefined ? '—' : fan.sleep ? 'Sleep' : 'Normal'}</dd></div>
          <div><dt>Timer</dt><dd>{timerLabel(fan.timer)}</dd></div>
        </dl>
      </div>

      <div className="controls">
        <button
          className={`key key-power ${fan.power ? 'on' : ''}`}
          disabled={disabled}
          aria-pressed={!!fan.power}
          onClick={() => void act(fan, { power: fan.power ? 0 : 1 }, fan.power ? 'power-off' : 'power-on')}
        >
          {isBusy('power-on') || isBusy('power-off') ? <LoaderCircle size={22} className="spin" /> : <Power size={22} />}
          <span>{fan.power ? 'Turn off' : 'Turn on'}</span>
        </button>
        <button className={`key key-toggle ${fan.sleep ? 'on' : ''}`} disabled={disabled} aria-pressed={!!fan.sleep} onClick={() => void act(fan, { sleep: fan.sleep ? 0 : 1 }, 'sleep')}>
          <i className="led" />{isBusy('sleep') ? <LoaderCircle size={17} className="spin" /> : <Moon size={17} />}<span>Sleep</span>
        </button>
        <button className={`key key-toggle ${fan.led ? 'on' : ''}`} disabled={disabled} aria-pressed={!!fan.led} onClick={() => void act(fan, { led: fan.led ? 0 : 1 }, 'led')}>
          <i className="led" />{isBusy('led') ? <LoaderCircle size={17} className="spin" /> : <Lightbulb size={17} />}<span>Light</span>
        </button>
      </div>

      <div className="section-label">Fan speed</div>
      <div className="speed-row" role="group" aria-label="Fan speed">
        {SPEEDS.map(s => (
          <button key={s} className={`key key-speed ${fan.speed === s ? 'on' : ''}`} disabled={disabled} aria-pressed={fan.speed === s} onClick={() => void act(fan, { power: 1, speed: s }, `speed-${s}`)}>
            <span className="bars" aria-hidden="true">{SPEEDS.map(b => <b key={b} className={b <= s ? 'fill' : ''} />)}</span>
            {isBusy(`speed-${s}`) ? <LoaderCircle size={14} className="spin" /> : <span className="num">{s}</span>}
          </button>
        ))}
      </div>

      <div className="section-label"><Clock3 size={12} /> Off timer</div>
      <div className="segmented" role="group" aria-label="Off timer">
        {TIMERS.map(t => (
          <button key={t.value} className={`key key-seg ${timer === t.value ? 'on' : ''}`} disabled={disabled} aria-pressed={timer === t.value} onClick={() => void act(fan, { timer: t.value }, 'timer')}>
            {t.label}
          </button>
        ))}
      </div>

      {showLiveData && (
        <details className="live-data">
          <summary><span>Live data</span><ChevronDown size={14} /></summary>
          <pre>{JSON.stringify({
            online: fan.online,
            power: fan.power ?? null,
            speed: fan.speed ?? null,
            sleep: fan.sleep ?? null,
            timer: fan.timer ?? null,
            led: fan.led ?? null,
            last_seen: fan.last_seen ?? null,
            raw: fan.raw ?? null,
          }, null, 2)}</pre>
        </details>
      )}

      <p className="device-id"><span>ID</span>{fan.device_id}</p>
    </article>
  );
}
