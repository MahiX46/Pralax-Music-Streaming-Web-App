
function Home() {
    return (
        <main className="main-content">

            <section className="pralax-banner">

                <img
                    src="/images/logo.png"
                    alt="Pralax"
                    className="pralax-banner-image"
                />

                <div className="pralax-banner-overlay"></div>

                <div className="pralax-banner-text">
                    <h1>Your Music. Your World.</h1>
                    <p>
                        Discover, play and enjoy your favourite music.
                    </p>
                </div>

            </section>

            <section className="music-section">
                <h2>Quick Picks</h2>
                <div id="quickPicks" className="card-container"></div>
            </section>

            <section className="music-section">
                <h2>Popular Songs</h2>
                <div id="songList" className="song-list"></div>
            </section>

            <section className="music-section">
                <h2>Popular Albums</h2>
                <div id="albumList" className="card-container"></div>
            </section>

            <section className="music-section">
                <h2>Popular Artists</h2>
                <div id="artistList" className="artist-container"></div>
            </section>

        </main>
    );
}

export default Home;
