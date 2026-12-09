
import { Link } from 'react-router-dom';

function Sidebar() {
    return (
        <nav className="sidebar">

            <div className="brand">
                <img src="/images/sidebar.png" alt="Pralax" />
            </div>

            <div className="navigation">
                <Link to="/">🏠 Home</Link>
                <Link to="/search">🔍 Search</Link>
                <Link to="/library">🎵 Your Library</Link>
            </div>

            <div className="playlist-menu">
                <h3>Your Music</h3>
                <Link to="/library">❤️ Liked Songs</Link>
                <Link to="/playlist">🎶 My Playlist</Link>
            </div>

        </nav>
    );
}

export default Sidebar;
