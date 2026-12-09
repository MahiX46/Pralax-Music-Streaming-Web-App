
function Navbar() {
    return (
        <header className="topbar">

            <div className="search-container">
                <input
                    type="text"
                    placeholder="Search songs, artists or albums..."
                />
            </div>

            <div id="authArea" className="auth-area">
                <a href="/login">Login</a>
                <a href="/register">Sign Up</a>
            </div>

        </header>
    );
}

export default Navbar;
