import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import sidebarLogo from '../images/Sidebar.png';
import { api } from './services/api.js';
import './style.css';

const Music = createContext(null);
const useMusic = () => useContext(Music);

function readSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function AppShell() {
  const [songs, setSongs] = useState([]);
  const [liked, setLiked] = useState(() => readSaved('pralax-liked'));
  const [playlist, setPlaylist] = useState(() => readSaved('pralax-playlist'));
  const [current, setCurrent] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    api('/api/songs')
      .then((data) => setSongs(Array.isArray(data) ? data : []))
      .catch(() => {
        setError('Music server is unavailable. Start the backend to load your songs.');
      });
    api('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    if (!songs.length) return;
    api('/api/library')
      .then(({ likedSongs = [], playlist: savedPlaylist = [] }) => {
        setLiked(songs.filter((song) => likedSongs.includes(song.filename)));
        setPlaylist(songs.filter((song) => savedPlaylist.includes(song.filename)));
      })
      .catch(() => setError('Could not load your saved music.'));
  }, [user, songs, authLoading]);

  useEffect(() => {
    if (user || authLoading) return;
    localStorage.setItem('pralax-liked', JSON.stringify(liked));
    localStorage.setItem('pralax-playlist', JSON.stringify(playlist));
  }, [liked, playlist, user, authLoading]);

  const music = useMemo(
    () => ({
      songs,
      liked,
      playlist,
      current,
      playing,
      error,
      user,
      authLoading,
      setUser,
      setGuestLibrary: () => {
        setLiked(readSaved('pralax-liked'));
        setPlaylist(readSaved('pralax-playlist'));
      },

      toggleLike: (song) => {
        const wasLiked = liked.some((item) => item.id === song.id);
        setLiked((old) =>
          old.some((item) => item.id === song.id)
            ? old.filter((item) => item.id !== song.id)
            : [...old, song],
        );
        if (user) api(`/api/library/likes/${encodeURIComponent(song.filename)}`, { method: 'PUT' })
          .catch(() => setError('Could not save that like to your account.'));
        return !wasLiked;
      },

      togglePlaylist: (song) => {
        setPlaylist((old) =>
          old.some((item) => item.id === song.id)
            ? old.filter((item) => item.id !== song.id)
            : [...old, song],
        );
        if (user) api(`/api/library/playlist/${encodeURIComponent(song.filename)}`, { method: 'PUT' })
          .catch(() => setError('Could not save your playlist change.'));
      },

      play: (song) => {
        setCurrent(song);
        setPlaying(true);
      },

      setPlaying,
    }),
    [songs, liked, playlist, current, playing, error, user, authLoading],
  );

  return (
    <Music.Provider value={music}>
      <div className="app-shell">
        <Sidebar />

        <div className="main-column">
          <Header />

          <main className="page">
            {error && <div className="notice" role="status">{error}</div>}

            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<Search />} />
              <Route path="/library" element={<Library />} />
              <Route path="/playlist" element={<Playlist />} />
              <Route path="/login" element={<Auth register={false} />} />
              <Route path="/register" element={<Auth register />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </main>
        </div>

        <Player />
      </div>
    </Music.Provider>
  );
}

function Sidebar() {
  return (
    <aside className="sidebar">
      <Link className="wordmark" to="/" aria-label="Pralax home">
        <img src={sidebarLogo} alt="Pralax logo" />
        <span>Pralax <i>♫</i></span>
      </Link>

      <div className="side-label">MENU</div>

      <nav className="navigation">
        <NavLink to="/"><span>⌂</span><span>Home</span></NavLink>
        <NavLink to="/search"><span>⌕</span><span>Search</span></NavLink>
        <NavLink to="/library"><span>♡</span><span>Liked songs</span></NavLink>
        <NavLink to="/playlist"><span>▤</span><span>My playlist</span></NavLink>
      </nav>

      <div className="sidebar-bottom">
        Your music, your world.
        <br />
        <small>Local listening experience</small>
      </div>
    </aside>
  );
}

function Header() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const music = useMusic();

  function submit(event) {
    event.preventDefault();
    navigate(`/search?q=${encodeURIComponent(query)}`);
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      music.setGuestLibrary();
      music.setUser(null);
      navigate('/');
    }
  }

  return (
    <header className="topbar">
      <form className="search-box" onSubmit={submit}>
        <span>⌕</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search songs, artists, albums"
          aria-label="Search music"
        />
        <button aria-label="Search">↵</button>
      </form>

      <div className="account-links">
        {music.user ? <>
          {music.user.role === 'admin' && <Link to="/admin">Admin</Link>}
          <span className="account-name">{music.user.name}</span>
          <button className="account-button" onClick={logout}>Log out</button>
        </> : <>
          <Link to="/login">Log in</Link>
          <Link className="pill" to="/register">Sign up</Link>
        </>}
      </div>
    </header>
  );
}

function Cover({ song }) {
  return (
    <div className="cover">
      {song?.cover && (
        <img
          src={song.cover}
          alt=""
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      )}
      <span>♫</span>
    </div>
  );
}

function SongRow({ song, index }) {
  const music = useMusic();
  const isLiked = music.liked.some((item) => item.id === song.id);
  const isInPlaylist = music.playlist.some((item) => item.id === song.id);

  return (
    <div className="song-row">
      <span className="row-index">{String(index + 1).padStart(2, '0')}</span>

      <button
        className="row-cover"
        onClick={() => music.play(song)}
        aria-label={`Play ${song.title}`}
      >
        <Cover song={song} />
      </button>

      <button className="song-title" onClick={() => music.play(song)}>
        <strong>{song.title}</strong>
        <small>{song.artist}</small>
      </button>

      <span className="album-name">{song.album}</span>

      <button
        className={`icon-button ${isLiked ? 'selected' : ''}`}
        aria-label={isLiked ? 'Unlike song' : 'Like song'}
        onClick={() => music.toggleLike(song)}
      >
        {isLiked ? '♥' : '♡'}
      </button>

      <button
        className="icon-button"
        aria-label={isInPlaylist ? 'Remove from playlist' : 'Add to playlist'}
        onClick={() => music.togglePlaylist(song)}
      >
        {isInPlaylist ? '✓' : '＋'}
      </button>

      <button
        className="play-mini"
        onClick={() => music.play(song)}
        aria-label={`Play ${song.title}`}
      >
        ▶
      </button>
    </div>
  );
}

function Section({ title, children, action }) {
  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">YOUR SOUNDTRACK</div>
          <h2>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Home() {
  const music = useMusic();

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">WELCOME TO PRALAX</span>
          <h1>Find your<br /><em>frequency.</em></h1>
          <p>Your music, your world. Press play and settle in.</p>
          <a className="primary-button" href="#tracks">
            Explore music <span>↘</span>
          </a>
        </div>

        <div className="hero-art">
          <div className="disc"><span>♫</span></div>
          <span className="art-caption">SOUND IN COLOUR</span>
        </div>
      </section>

      <Section
        title="Your local collection"
        action={<span className="muted">{music.songs.length} tracks</span>}
      >
        <div id="tracks">
          {music.songs.length ? (
            <div className="song-list">
              {music.songs.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} />
              ))}
            </div>
          ) : (
            <Empty
              title="Your collection will appear here"
              text="Add audio files to the project’s music folder and start the backend."
            />
          )}
        </div>
      </Section>

      <Section title="Made for your library">
        <div className="feature-grid">
          <Link to="/library" className="feature-card feature-liked">
            <span>♥</span><b>Liked songs</b>
            <small>Keep the tracks you love close.</small>
          </Link>
          <Link to="/playlist" className="feature-card feature-list">
            <span>♫</span><b>Your playlist</b>
            <small>Build a listening queue of your own.</small>
          </Link>
          <Link to="/search" className="feature-card feature-search">
            <span>⌕</span><b>Find a song</b>
            <small>Search across your local collection.</small>
          </Link>
        </div>
      </Section>
    </>
  );
}

function Search() {
  const music = useMusic();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';

  const results = music.songs.filter((song) =>
    `${song.title} ${song.artist} ${song.album}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <>
      <PageTitle
        eyebrow="DISCOVER"
        title="Search"
        subtitle="Find a track, artist, or album in your collection."
      />

      <input
        className="page-search"
        value={query}
        onChange={(event) => {
          const value = event.target.value;
          setSearchParams(value ? { q: value } : {}, { replace: true });
        }}
        placeholder="What do you want to hear?"
      />

      {query && (
        <Section title={`Results for “${query}”`}>
          {results.length ? (
            <div className="song-list">
              {results.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} />
              ))}
            </div>
          ) : (
            <Empty title="No matches yet" text="Try another title, artist, or album." />
          )}
        </Section>
      )}
    </>
  );
}

function Library() {
  const music = useMusic();

  return (
    <>
      <PageTitle
        eyebrow="YOUR MUSIC"
        title="Liked songs"
        subtitle={`${music.liked.length} saved ${music.liked.length === 1 ? 'track' : 'tracks'}`}
      />

      {music.liked.length ? (
        <div className="song-list">
          {music.liked.map((song, index) => (
            <SongRow key={song.id} song={song} index={index} />
          ))}
        </div>
      ) : (
        <Empty title="Save the songs you love" text="Tap the heart beside a track to keep it here." />
      )}
    </>
  );
}

function Playlist() {
  const music = useMusic();

  return (
    <>
      <PageTitle
        eyebrow="YOUR MUSIC"
        title="My playlist"
        subtitle={`${music.playlist.length} ${music.playlist.length === 1 ? 'track' : 'tracks'} in your playlist`}
      />

      {music.playlist.length ? (
        <div className="song-list">
          {music.playlist.map((song, index) => (
            <SongRow key={song.id} song={song} index={index} />
          ))}
        </div>
      ) : (
        <Empty
          title="Start building your playlist"
          text="Add tracks with the plus button in any song list."
        />
      )}
    </>
  );
}

function PageTitle({ eyebrow, title, subtitle }) {
  return (
    <div className="page-title">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  );
}

function Empty({ title, text }) {
  return (
    <div className="empty">
      <span>♫</span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Auth({ register }) {
  const music = useMusic();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      const endpoint = register ? '/api/auth/register' : '/api/auth/login';
      const body = register ? { name, email, password } : { email, password };
      const result = await api(endpoint, { method: 'POST', body: JSON.stringify(body) });
      music.setUser(result.user);
      navigate(result.user.role === 'admin' ? '/admin' : '/');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <PageTitle
        eyebrow="WELCOME TO PRALAX"
        title={register ? 'Create your account' : 'Welcome back'}
        subtitle={register ? 'Join Pralax and keep your music in sync.' : 'Log in to your Pralax account.'}
      />
      <form className="auth-form" onSubmit={submit}>
        {register && <label>Name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} autoComplete="name" /></label>}
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete={register ? 'new-password' : 'current-password'} /></label>
        {message && <p className="auth-message" role="alert">{message}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}</button>
      </form>
      <p className="auth-switch">{register ? 'Already registered?' : 'New to Pralax?'}{' '}
        <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link>
      </p>
    </div>
  );
}

function Admin() {
  const music = useMusic();
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!music.user || music.user.role !== 'admin') return;
    api('/api/admin/stats')
      .then(setStats)
      .catch((error) => setMessage(error.message));
  }, [music.user]);

  return (
    <>
      <PageTitle eyebrow="PRALAX" title="Admin" subtitle="Server capabilities" />
      {!music.user && <div className="notice">Log in with an admin account to view this page.</div>}
      {music.user && music.user.role !== 'admin' && <div className="notice">This account does not have admin access.</div>}
      {message && <div className="notice">{message}</div>}
      {stats && <div className="stats-grid">
        <div className="stat-card"><small>REGISTERED USERS</small><strong>{stats.users}</strong></div>
        <div className="stat-card"><small>LOCAL MUSIC TRACKS</small><strong>{music.songs.length}</strong></div>
        <div className="stat-card"><small>USERS WITH PLAYLISTS</small><strong>{stats.playlistCount}</strong></div>
        <div className="stat-card"><small>DATABASE</small><strong>{stats.database}</strong></div>
      </div>}
      <Link to="/" className="text-link">Return home →</Link>
    </>
  );
}

function Player() {
  const music = useMusic();
  const audio = useRef(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);

  const currentIndex = music.songs.findIndex(
    (song) => song.id === music.current?.id,
  );

  useEffect(() => {
    if (!audio.current) return;
    if (music.playing) audio.current.play().catch(() => music.setPlaying(false));
    else audio.current.pause();
  }, [music]);

  function playNext() {
    if (!music.songs.length) return;
    const nextIndex = (currentIndex + 1) % music.songs.length;
    music.play(music.songs[nextIndex]);
  }

  function playPrevious() {
    if (!music.songs.length) return;

    if (audio.current && audio.current.currentTime > 3) {
      audio.current.currentTime = 0;
      setTime(0);
      return;
    }

    const previousIndex =
      (currentIndex - 1 + music.songs.length) % music.songs.length;
    music.play(music.songs[previousIndex]);
  }

  function seek(event) {
    const newTime = Number(event.target.value);
    if (!audio.current || !Number.isFinite(newTime)) return;
    audio.current.currentTime = newTime;
    setTime(newTime);
  }

  function changeVolume(event) {
    const newVolume = Number(event.target.value);
    setVolume(newVolume);
    if (audio.current) audio.current.volume = newVolume;
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${minutes}:${remainder}`;
  }

  return (
    <footer className="player">
      <div className="now-playing">
        {music.current && <Cover song={music.current} />}
        <div className="track-meta">
          <b>{music.current?.title || 'Nothing playing'}</b>
          <small>{music.current?.artist || 'Choose a track to begin'}</small>
        </div>
      </div>

      <div className="player-center">
        <div className="player-controls">
          <button onClick={playPrevious} disabled={!music.songs.length} aria-label="Previous song">
            |◀
          </button>
          <button
            className="play-button"
            onClick={() => music.setPlaying(!music.playing)}
            disabled={!music.current}
            aria-label={music.playing ? 'Pause' : 'Play'}
          >
            {music.playing ? 'Ⅱ' : '▶'}
          </button>
          <button onClick={playNext} disabled={!music.songs.length} aria-label="Next song">
            ▶|
          </button>
        </div>

        <div className="seek-row">
          <span>{formatTime(time)}</span>
          <input
            className="seekbar"
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(time, duration || 0)}
            onChange={seek}
            disabled={!music.current || !duration}
            aria-label="Song position"
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="volume-control">
        <span>◖</span>
        <input
          className="volume-slider"
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={changeVolume}
          aria-label="Volume"
        />
      </div>

      <audio
        ref={audio}
        src={music.current?.audio || undefined}
        preload="metadata"
        onLoadStart={() => {
          setTime(0);
          setDuration(0);
        }}
        onLoadedMetadata={(event) => {
          setDuration(event.currentTarget.duration);
          event.currentTarget.volume = volume;
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onEnded={playNext}
        onError={() => music.setPlaying(false)}
      />
    </footer>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
