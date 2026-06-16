
document.addEventListener('DOMContentLoaded', async () => {
    // Check if current user is suspended
    const session = JSON.parse(localStorage.getItem('jube_session') || 'null');
    if (session) {
        try {
            const token = localStorage.getItem('jube_token');
            const res = await fetch('api/get_users.php', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                const currentUser = data.users.find(u => u.id === session.id);
                if (currentUser && currentUser.suspended) {
                    localStorage.removeItem('jube_session');
                    localStorage.removeItem('jube_token');
                    alert('Your account has been suspended. Please contact support.');
                    window.location.reload();
                }
            }
        } catch (err) {
            // Check offline mode
            const users = JSON.parse(localStorage.getItem('jube_users') || '[]');
            const currentUser = users.find(u => u.id === session.id);
            if (currentUser && currentUser.suspended) {
                localStorage.removeItem('jube_session');
                localStorage.removeItem('jube_token');
                alert('Your account has been suspended. Please contact support.');
                window.location.reload();
            }
        }
    }

    // --- State ---
    let isPlaying = false;
    let currentSongId = null;
    let currentSong = null;
    let allSongs = [];
    let isShuffle = false;
    let repeatMode = 0; // 0: off, 1: repeat all, 2: repeat one
    let favorites = JSON.parse(localStorage.getItem('jube_favorites') || '[]');

    const audio = document.getElementById('audioPlayer');
    const mainPlayBtn = document.getElementById('mainPlayBtn');
    const progressBar = document.getElementById('progressBar');
    const progressFill = document.getElementById('progressFill');
    const currentTimeEl = document.getElementById('currentTime');
    const durationEl = document.getElementById('duration');
    const favBtn = document.getElementById('favBtn');
    const shuffleBtn = document.getElementById('shuffleBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const repeatBtn = document.getElementById('repeatBtn');
    const playlistBtn = document.getElementById('playlistBtn');
    const volumeBtn = document.getElementById('volumeBtn');
    const volumeBar = document.getElementById('volumeBar');
    const volumeFill = document.getElementById('volumeFill');

    // UI Elements for "Now Playing"
    const currentTitle = document.getElementById('currentTitle');
    const currentArtist = document.getElementById('currentArtist');
    const currentThumb = document.getElementById('currentThumb');

    // --- Session / Auth ---
    const userInfoEl = document.getElementById('user-info');

    function renderUserProfile() {
        const session = JSON.parse(localStorage.getItem('jube_session') || 'null');
        const role    = session?.role || 'guest';

        if (!session) {
            userInfoEl.innerHTML = `
                <div class="auth-btns">
                    <a href="login.html" class="btn-login">Log In</a>
                    <a href="join.html" class="btn-register">Sign Up</a>
                </div>
            `;
            enforceRoleUI('guest');
            return;
        }

        const initials  = (session.fname[0] + session.lname[0]).toUpperCase();
        const avatarHTML = session.avatar
            ? `<img src="${session.avatar}" class="profile-avatar" id="profile-avatar-img" alt="${session.fname}">`
            : `<div class="profile-avatar-placeholder" id="profile-avatar-img">${initials}</div>`;

        // Role badge colour
        const roleBadge = {
            admin:   { label: 'Admin',   color: '#ff007a' },
            artist:  { label: 'Artist',  color: '#a855f7' },
            regular: { label: 'Member',  color: '#00ffa3' },
        }[role] || { label: role, color: '#6b7280' };

        // Admin buttons (admin only)
        const adminButtons = role === 'admin'
            ? `<a href="admin_dashboard.html" class="dd-btn" style="color:#ff007a;">
                   <i class="fas fa-users-cog"></i> Admin Dashboard
               </a>
               <a href="add_song.html" class="dd-btn" style="color:#ff007a;">
                   <i class="fas fa-music"></i> Manage Songs
               </a>`
            : '';

        // Upload button (artist + admin only)
        const uploadBtn = (role === 'artist' || role === 'admin')
            ? `<a href="upload.html" class="dd-btn"><i class="fas fa-cloud-arrow-up"></i> Upload Song</a>`
            : '';

        userInfoEl.innerHTML = `
            <div class="profile-widget" id="profile-widget">
                <span class="profile-name">${session.fname} ${session.lname}</span>
                ${avatarHTML}
                <div class="profile-dropdown" id="profile-dropdown">
                    <div class="dd-name">${session.fname} ${session.lname}</div>
                    <div class="dd-email" style="margin-bottom:6px;">${session.email}</div>
                    <div style="margin-bottom:10px;">
                        <span style="font-size:10px;font-weight:800;text-transform:uppercase;
                            padding:3px 10px;border-radius:20px;
                            background:rgba(255,255,255,0.07);color:${roleBadge.color};">
                            ${roleBadge.label}
                        </span>
                    </div>
                    <button class="dd-btn" id="edit-profile-btn"><i class="fas fa-user-pen"></i> Edit Profile</button>
                    ${uploadBtn}
                    ${adminButtons}
                    <button class="dd-btn logout" id="logout-btn"><i class="fas fa-right-from-bracket"></i> Log Out</button>
                    <button class="dd-btn" id="delete-account-btn" style="color:#ff4d6d;border-top:1px solid rgba(255,255,255,0.06);margin-top:6px;padding-top:10px;">
                        <i class="fas fa-user-xmark"></i> Delete Account
                    </button>
                </div>
            </div>
        `;

        enforceRoleUI(role);

        document.getElementById('profile-avatar-img').addEventListener('click', () => {
            document.getElementById('profile-dropdown').classList.toggle('open');
        });
        document.addEventListener('click', (e) => {
            const widget   = document.getElementById('profile-widget');
            const dropdown = document.getElementById('profile-dropdown');
            if (widget && !widget.contains(e.target)) dropdown && dropdown.classList.remove('open');
        });
        document.getElementById('logout-btn').addEventListener('click', () => {
            localStorage.removeItem('jube_session');
            localStorage.removeItem('jube_token');
            window.location.reload();
        });

        // Delete account
        document.getElementById('delete-account-btn').addEventListener('click', async () => {
            const session = JSON.parse(localStorage.getItem('jube_session') || 'null');
            if (!session) return;
            if (!confirm(`Permanently delete your account "${session.fname} ${session.lname}"?\n\nThis cannot be undone.`)) return;

            try {
                // Try to delete from PHP backend
                const token = localStorage.getItem('jube_token');
                if (token) {
                    await fetch('api/delete_account.php', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                }
            } catch (err) {
                // If PHP fails, continue with localStorage deletion
                console.log('Offline mode, deleting from localStorage only');
            }

            // Remove from users list
            const users = JSON.parse(localStorage.getItem('jube_users') || '[]');
            const updated = users.filter(u => u.id !== session.id);
            localStorage.setItem('jube_users', JSON.stringify(updated));

            // Clear session
            localStorage.removeItem('jube_session');
            localStorage.removeItem('jube_token');

            // Redirect with confirmation
            alert('Your account has been deleted.');
            window.location.href = 'index.html';
        });
    }

    // --- Role-based UI enforcement ---
    function enforceRoleUI(role) {
        // Sidebar "Upload Song" link — visible to artist & admin only
        const uploadNavLink = document.getElementById('nav-upload');
        if (uploadNavLink) {
            uploadNavLink.style.display =
                (role === 'artist' || role === 'admin') ? '' : 'none';
        }

        // Sidebar "Admin Dashboard" link — visible to admin only
        const adminNavLink = document.getElementById('nav-admin');
        if (adminNavLink) {
            adminNavLink.style.display =
                role === 'admin' ? '' : 'none';
        }

        // Mobile bottom nav "Upload" — same rule
        const mobUpload = document.getElementById('mob-upload');
        if (mobUpload) {
            mobUpload.style.display =
                (role === 'artist' || role === 'admin') ? '' : 'none';
        }
    }

    renderUserProfile();

    // --- Mobile sidebar toggle ---
    const hamburger      = document.getElementById('hamburger');
    const sidebarEl      = document.getElementById('sidebar');
    const sidebarClose   = document.getElementById('sidebar-close');
    const sidebarOverlay = document.getElementById('sidebar-overlay');

    function openSidebar() {
        sidebarEl.classList.add('open');
        sidebarOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
    function closeSidebar() {
        sidebarEl.classList.remove('open');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (hamburger)      hamburger.addEventListener('click', openSidebar);
    if (sidebarClose)   sidebarClose.addEventListener('click', closeSidebar);
    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

    // Close sidebar on any sidebar nav link click on mobile
    document.querySelectorAll('.sidebar .nav-links a').forEach(a => {
        a.addEventListener('click', () => {
            if (window.innerWidth <= 768) closeSidebar();
        });
    });

    // --- Ambient Mouse Glow ---
    document.addEventListener('mousemove', (e) => {
        const x = (e.clientX / window.innerWidth) * 100;
        const y = (e.clientY / window.innerHeight) * 100;
        document.documentElement.style.setProperty('--mouse-x', `${x}%`);
        document.documentElement.style.setProperty('--mouse-y', `${y}%`);
    });

    // --- IndexedDB Configuration ---
    const DB_NAME = 'JubeMusicDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'songs';

    const initDB = () => {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
                }
            };
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    };

    const getAllSongs = async () => {
        const db = await initDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    };

    // --- Define categories with display names ---
    const CATEGORIES = [
        { id: 'trending', name: '🔥 Trending Now' },
        { id: 'new', name: '✨ New Releases' },
        { id: 'dance', name: '💃 Dance/Electronic' },
        { id: 'hiphop', name: '🎤 Hip-Hop/Rap' },
        { id: 'jazz', name: '🎷 Jazz' },
        { id: 'rock', name: '🎸 Rock' },
        { id: 'pop', name: '🎵 Pop' },
        { id: 'reggae', name: '🇯🇲 Reggae' },
        { id: 'afrobeat', name: '🌍 Afrobeat' },
        { id: 'rnb', name: '💔 R&B' },
        { id: 'soul', name: '🎭 Soul' },
        { id: 'soundtrack', name: '🎬 Soundtracks' },
        { id: 'lofi', name: '🎵 Lo-Fi' },
        { id: 'classical', name: '🎹 Classical' },
        { id: 'other', name: '🎶 Other' }
    ];

    // --- Load songs and render into correct category ---
    async function loadDynamicSongs() {
        try {
            const songs = await getAllSongs();
            allSongs = songs;
            const categorySectionsEl = document.getElementById('category-sections');
            categorySectionsEl.innerHTML = ''; // Clear sections first

            // Organize songs by category
            const songsByCategory = {};
            CATEGORIES.forEach(cat => {
                songsByCategory[cat.id] = [];
            });
            songs.forEach(song => {
                const cat = song.category || 'other';
                if (songsByCategory[cat]) {
                    songsByCategory[cat].push(song);
                } else {
                    songsByCategory['other'].push(song);
                }
            });

            // Render each category
            CATEGORIES.forEach(cat => {
                const categorySongs = songsByCategory[cat.id];
                if (categorySongs.length === 0) {
                    return; // Skip empty categories
                }

                // Create section
                const section = document.createElement('section');
                section.innerHTML = `
                    <h2 class="section-title">${cat.name}</h2>
                    <div class="music-grid" id="${cat.id}-grid"></div>
                    <div class="show-more-wrap" id="${cat.id}-show-more" style="display:none;">
                        <button class="show-more-btn"><i class="fas fa-chevron-down"></i> Show More</button>
                    </div>
                `;
                categorySectionsEl.appendChild(section);

                // Render each song
                const grid = document.getElementById(`${cat.id}-grid`);
                categorySongs.forEach(song => {
                    const imgUrl = URL.createObjectURL(song.image);
                    const audioUrl = URL.createObjectURL(song.url);
                    const songId = `db-song-${song.id}`;

                    const card = document.createElement('div');
                    card.className = 'song-card';
                    card.setAttribute('data-song-id', songId);
                    card.setAttribute('data-src', audioUrl);
                    card.setAttribute('data-song', JSON.stringify(song));
                    card.innerHTML = `
                        <img src="${imgUrl}" class="card-img" alt="${song.title}">
                        <h3>${song.title}</h3>
                        <p>${song.artist}</p>
                        <button class="play-btn"><i class="fas fa-play"></i></button>
                        <a class="download-btn" href="${audioUrl}" download="${song.title}" title="Download">
                            <i class="fas fa-download"></i>
                        </a>
                    `;

                    grid.appendChild(card);
                    bindCardEvents(card);
                });

                // Apply show more
                applyShowMore(`${cat.id}-grid`, `${cat.id}-show-more`);
            });

        } catch (err) {
            console.error('Failed to load songs from database:', err);
        }
    }

    // --- Show More Logic ---
    const CARDS_PER_PAGE = 6;

    function applyShowMore(gridId, btnWrapperId) {
        const grid = document.getElementById(gridId);
        const btnWrap = document.getElementById(btnWrapperId);
        if (!grid || !btnWrap) return;

        const cards = Array.from(grid.querySelectorAll('.song-card'));
        const total = cards.length;

        if (total <= CARDS_PER_PAGE) {
            btnWrap.style.display = 'none';
            cards.forEach(card => card.style.display = 'block');
            return;
        }

        let shown = CARDS_PER_PAGE;
        cards.forEach((card, i) => { card.style.display = i < shown ? 'block' : 'none'; });
        btnWrap.style.display = 'flex';

        const btn = btnWrap.querySelector('.show-more-btn');
        btn.onclick = () => {
            const allCards = Array.from(grid.querySelectorAll('.song-card'));
            if (shown < allCards.length) {
                // Show next batch
                const next = Math.min(shown + CARDS_PER_PAGE, allCards.length);
                allCards.forEach((card, i) => { card.style.display = i < next ? 'block' : 'none'; });
                shown = next;
                btn.innerHTML = shown >= allCards.length
                    ? '<i class="fas fa-chevron-up"></i> Show Less'
                    : `<i class="fas fa-chevron-down"></i> Show More (${allCards.length - shown} remaining)`;
            } else {
                // Collapse back to initial
                shown = CARDS_PER_PAGE;
                allCards.forEach((card, i) => { card.style.display = i < shown ? 'block' : 'none'; });
                btn.innerHTML = `<i class="fas fa-chevron-down"></i> Show More (${allCards.length - shown} remaining)`;
                // Scroll back to section title
                grid.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        };
        btn.innerHTML = `<i class="fas fa-chevron-down"></i> Show More (${total - CARDS_PER_PAGE} remaining)`;
    }

    loadDynamicSongs();

    // --- Artists View ---
    const navHome = document.getElementById('nav-home');
    const navArtists = document.getElementById('nav-artists');
    const viewHome = document.getElementById('view-home');
    const viewArtists = document.getElementById('view-artists');
    const viewArtistProfile = document.getElementById('view-artist-profile');
    const artistGrid = document.getElementById('artist-grid');

    function setActiveNav(active) {
        document.querySelectorAll('.nav-main .nav-links a').forEach(a => a.classList.remove('active'));
        active.classList.add('active');
    }

    function showView(name) {
        viewHome.style.display = name === 'home' ? 'block' : 'none';
        viewArtists.style.display = name === 'artists' ? 'block' : 'none';
        viewArtistProfile.style.display = name === 'profile' ? 'block' : 'none';
        document.getElementById('main-content').scrollTo({ top: 0, behavior: 'smooth' });
    }

    navHome.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveNav(navHome);
        showView('home');
    });

    navArtists.addEventListener('click', async (e) => {
        e.preventDefault();
        setActiveNav(navArtists);
        await renderArtistGrid();
        showView('artists');
    });

    document.getElementById('back-to-artists').addEventListener('click', async () => {
        await renderArtistGrid();
        showView('artists');
    });

    // Function to split artist names into individual artists
    function splitArtists(artistString) {
        if (!artistString) return [];
        return artistString
            .split(/\s*[,&x]\s*|\s*feat\.\s*|\s*ft\.\s*|\s*&\s*/i)
            .map(name => name.trim())
            .filter(name => name.length > 0);
    }

    async function renderArtistGrid() {
        const dbSongs = await getAllSongs();
        const artistMap = {};

        // Build artist map entirely from IndexedDB
        dbSongs.forEach(song => {
            const artists = splitArtists(song.artist);
            const imgUrl = URL.createObjectURL(song.image);
            const audioUrl = URL.createObjectURL(song.url);

            artists.forEach(name => {
                if (!artistMap[name]) {
                    artistMap[name] = {
                        name,
                        image: imgUrl,
                        bio: `${name} has tracks in the JUBE library.`,
                        songs: []
                    };
                }
                // Only add song once per artist to avoid duplicates
                const songExists = artistMap[name].songs.find(s => s.id === song.id);
                if (!songExists) {
                    artistMap[name].songs.push({
                        id: song.id,
                        title: song.title,
                        src: audioUrl,
                        img: imgUrl,
                        fullSong: song
                    });
                }
                // Update bio with accurate count
                artistMap[name].bio = `${name} has ${artistMap[name].songs.length} track${artistMap[name].songs.length !== 1 ? 's' : ''} in the JUBE library.`;
            });
        });

        artistGrid.innerHTML = '';

        if (Object.keys(artistMap).length === 0) {
            artistGrid.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:60px 0; color:var(--text-dim);">
                    <i class="fas fa-microphone" style="font-size:48px; opacity:0.2; display:block; margin-bottom:14px;"></i>
                    No artists yet. Songs added from the Admin Dashboard will appear here.
                </div>`;
            return;
        }

        Object.values(artistMap).forEach(artist => {
            const card = document.createElement('div');
            card.className = 'artist-card';
            card.innerHTML = `
                <img src="${artist.image}" alt="${artist.name}">
                <span class="artist-name">${artist.name}</span>
                <span class="artist-songs-count">${artist.songs.length} song${artist.songs.length !== 1 ? 's' : ''}</span>
                <span class="artist-play-hint"><i class="fas fa-arrow-right"></i> View profile</span>
            `;
            card.addEventListener('click', () => showArtistProfile(artist));
            artistGrid.appendChild(card);
        });
    }

    function showArtistProfile(artist) {
        // Build header
        const header = document.getElementById('artist-profile-header');
        header.innerHTML = `
            <img src="${artist.image || 'img/jub.jpg'}" class="artist-profile-img" alt="${artist.name}">
            <div class="artist-profile-info">
                <div class="ap-label">Artist</div>
                <h2>${artist.name}</h2>
                <p class="ap-bio">${artist.bio}</p>
                <div class="ap-stats">
                    <div class="ap-stat">
                        <strong>${artist.songs.length}</strong>
                        <span>Songs</span>
                    </div>
                </div>
            </div>
        `;

        // Build songs grid
        const songsGrid = document.getElementById('artist-songs-grid');
        songsGrid.innerHTML = '';

        if (artist.songs.length === 0) {
            songsGrid.innerHTML = '<p style="color:var(--text-dim);">No songs available.</p>';
        } else {
            artist.songs.forEach(song => {
                const card = document.createElement('div');
                card.className = 'song-card';
                card.setAttribute('data-song-id', `db-song-${song.id}`);
                card.setAttribute('data-src', song.src);
                card.setAttribute('data-song', JSON.stringify(song.fullSong));
                card.innerHTML = `
                    <img src="${song.img}" class="card-img" alt="${song.title}">
                    <h3>${song.title}</h3>
                    <p>${song.fullSong.artist}</p>
                    <button class="play-btn"><i class="fas fa-play"></i></button>
                    <a class="download-btn" href="${song.src}" download="${song.title}" title="Download">
                        <i class="fas fa-download"></i>
                    </a>
                `;
                bindCardEvents(card);
                songsGrid.appendChild(card);
            });
        }

        showView('profile');
    }

    // --- Playback Helpers ---
    function playSong(songData, src, title, artist, thumb) {
        // Reset previous card UI across all views
        if (currentSongId) {
            document.querySelectorAll(`.song-card[data-song-id="${currentSongId}"]`).forEach(card => {
                card.classList.remove('playing');
                const playIcon = card.querySelector('.play-btn i');
                if (playIcon) playIcon.className = 'fas fa-play';
            });
        }

        currentSongId = songData.id ? `db-song-${songData.id}` : null;
        currentSong = songData;
        audio.src = src;
        currentTitle.textContent = title;
        currentArtist.textContent = artist;
        currentThumb.src = thumb;

        // Update favorite button state
        updateFavButton();

        // Update all cards with this id
        document.querySelectorAll(`.song-card[data-song-id="${currentSongId}"]`).forEach(card => {
            card.classList.add('playing');
            const playIcon = card.querySelector('.play-btn i');
            if (playIcon) playIcon.className = 'fas fa-pause';
        });

        audio.play();
        isPlaying = true;
        mainPlayBtn.innerHTML = '<i class="fas fa-pause"></i>';
    }

    function togglePlay() {
        if (!currentSongId) return;

        if (isPlaying) {
            audio.pause();
            isPlaying = false;
            mainPlayBtn.innerHTML = '<i class="fas fa-play"></i>';
            document.querySelectorAll(`.song-card[data-song-id="${currentSongId}"]`).forEach(card => {
                const playIcon = card.querySelector('.play-btn i');
                if (playIcon) playIcon.className = 'fas fa-play';
            });
        } else {
            audio.play();
            isPlaying = true;
            mainPlayBtn.innerHTML = '<i class="fas fa-pause"></i>';
            document.querySelectorAll(`.song-card[data-song-id="${currentSongId}"]`).forEach(card => {
                const playIcon = card.querySelector('.play-btn i');
                if (playIcon) playIcon.className = 'fas fa-pause';
            });
        }
    }

    // --- Favorite Functions ---
    function updateFavButton() {
        if (!currentSong || !currentSong.id) {
            favBtn.innerHTML = '<i class="far fa-heart"></i>';
            return;
        }
        const isFav = favorites.includes(currentSong.id);
        favBtn.innerHTML = isFav ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>';
    }

    function toggleFavorite() {
        if (!currentSong || !currentSong.id) return;
        const index = favorites.indexOf(currentSong.id);
        if (index > -1) {
            favorites.splice(index, 1);
        } else {
            favorites.push(currentSong.id);
        }
        localStorage.setItem('jube_favorites', JSON.stringify(favorites));
        updateFavButton();
    }

    // --- Volume Functions ---
    let currentVolume = 0.7; // default 70%

    function updateVolumeIcon() {
        if (currentVolume === 0) {
            volumeBtn.innerHTML = '<i class="fas fa-volume-xmark"></i>';
        } else if (currentVolume < 0.5) {
            volumeBtn.innerHTML = '<i class="fas fa-volume-low"></i>';
        } else {
            volumeBtn.innerHTML = '<i class="fas fa-volume-high"></i>';
        }
    }

    function setVolume(volume) {
        currentVolume = Math.max(0, Math.min(1, volume));
        audio.volume = currentVolume;
        volumeFill.style.width = `${currentVolume * 100}%`;
        updateVolumeIcon();
    }

    function toggleMute() {
        if (currentVolume > 0) {
            setVolume(0);
        } else {
            setVolume(0.7);
        }
    }

    // --- Shuffle/Repeat Functions ---
    function toggleShuffle() {
        isShuffle = !isShuffle;
        shuffleBtn.style.color = isShuffle ? 'var(--accent)' : 'inherit';
    }

    function toggleRepeat() {
        repeatMode = (repeatMode + 1) % 3;
        if (repeatMode === 0) {
            repeatBtn.innerHTML = '<i class="fas fa-repeat"></i>';
            repeatBtn.style.color = 'inherit';
        } else if (repeatMode === 1) {
            repeatBtn.innerHTML = '<i class="fas fa-repeat"></i>';
            repeatBtn.style.color = 'var(--accent)';
        } else {
            repeatBtn.innerHTML = '<i class="fas fa-repeat-1"></i>';
            repeatBtn.style.color = 'var(--accent)';
        }
    }

    // --- Prev/Next Song Functions ---
    function getCurrentSongIndex() {
        if (!currentSong || !currentSong.id) return -1;
        return allSongs.findIndex(s => s.id === currentSong.id);
    }

    function playPrevSong() {
        if (allSongs.length === 0) return;
        let currentIndex = getCurrentSongIndex();
        if (currentIndex === -1) {
            currentIndex = 0;
        } else {
            currentIndex--;
            if (currentIndex < 0) currentIndex = allSongs.length - 1;
        }
        playSongByIndex(currentIndex);
    }

    function playNextSong() {
        if (allSongs.length === 0) return;
        let currentIndex = getCurrentSongIndex();

        if (isShuffle) {
            currentIndex = Math.floor(Math.random() * allSongs.length);
        } else {
            if (currentIndex === -1) {
                currentIndex = 0;
            } else {
                currentIndex++;
                if (currentIndex >= allSongs.length) currentIndex = 0;
            }
        }
        playSongByIndex(currentIndex);
    }

    function playSongByIndex(index) {
        const song = allSongs[index];
        if (!song) return;
        const imgUrl = URL.createObjectURL(song.image);
        const audioUrl = URL.createObjectURL(song.url);
        playSong(song, audioUrl, song.title, song.artist, imgUrl);
    }

    // --- Playlist Modal ---
    let isPlaylistOpen = false;

    function togglePlaylist() {
        isPlaylistOpen = !isPlaylistOpen;
        if (isPlaylistOpen) {
            showPlaylistModal();
        } else {
            hidePlaylistModal();
        }
    }

    function showPlaylistModal() {
        // Check if modal exists, if not create it
        let modal = document.getElementById('playlistModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'playlistModal';
            modal.className = 'ep-overlay';
            modal.style.display = 'flex';
            modal.style.alignItems = 'center';
            modal.style.justifyContent = 'center';
            modal.innerHTML = `
                <div class="ep-card" style="max-height: 80vh; overflow-y: auto;">
                    <button class="ep-close" id="playlistClose">&times;</button>
                    <h2 class="ep-title"><i class="fas fa-list"></i> All Songs</h2>
                    <div id="playlistContent" style="display: flex; flex-direction: column; gap: 10px;"></div>
                </div>
            `;
            document.body.appendChild(modal);

            // Close button listener
            document.getElementById('playlistClose').addEventListener('click', togglePlaylist);
            modal.addEventListener('click', (e) => {
                if (e.target === modal) togglePlaylist();
            });
        } else {
            modal.style.display = 'flex';
        }

        // Populate playlist
        const content = document.getElementById('playlistContent');
        content.innerHTML = '';
        if (allSongs.length === 0) {
            content.innerHTML = '<p style="color: var(--text-dim); text-align: center;">No songs yet.</p>';
        } else {
            allSongs.forEach(song => {
                const item = document.createElement('div');
                item.style.display = 'flex';
                item.style.alignItems = 'center';
                item.style.gap = '10px';
                item.style.padding = '10px';
                item.style.borderRadius = '8px';
                item.style.cursor = 'pointer';
                item.style.transition = 'background 0.2s';
                item.addEventListener('mouseenter', () => {
                    item.style.background = 'rgba(255,255,255,0.05)';
                });
                item.addEventListener('mouseleave', () => {
                    item.style.background = 'transparent';
                });

                const imgUrl = URL.createObjectURL(song.image);
                item.innerHTML = `
                    <img src="${imgUrl}" style="width: 50px; height: 50px; border-radius: 6px; object-fit: cover;">
                    <div style="flex: 1;">
                        <div style="font-weight: bold;">${song.title}</div>
                        <div style="font-size: 12px; color: var(--text-dim);">${song.artist}</div>
                    </div>
                `;
                item.addEventListener('click', () => {
                    const audioUrl = URL.createObjectURL(song.url);
                    playSong(song, audioUrl, song.title, song.artist, imgUrl);
                    togglePlaylist();
                });
                content.appendChild(item);
            });
        }
    }

    function hidePlaylistModal() {
        const modal = document.getElementById('playlistModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    // --- Bind click handlers to song cards ---
    function bindCardEvents(card) {
        card.addEventListener('click', (e) => {
            // If the click was on the download button (or its icon), let the browser handle the <a download> naturally — don't trigger playback.
            if (e.target.closest('.download-btn')) return;

            const songId = card.getAttribute('data-song-id');
            const songSrc = card.getAttribute('data-src');
            const songData = JSON.parse(card.getAttribute('data-song'));
            const title = card.querySelector('h3').textContent;
            const artist = card.querySelector('p').textContent;
            const thumb = card.querySelector('img').src;

            if (currentSongId === songId) {
                togglePlay();
            } else {
                playSong(songData, songSrc, title, artist, thumb);
            }
        });

        // Sync icon on mount if this card is already the active/playing one
        syncCardIcon(card);
    }

    // Sync the play-btn icon on a card to match current playback state
    function syncCardIcon(card) {
        const songId = card.getAttribute('data-song-id');
        const playIcon = card.querySelector('.play-btn i');
        if (!playIcon) return;
        if (songId === currentSongId) {
            playIcon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
            card.classList.toggle('playing', isPlaying);
        } else {
            playIcon.className = 'fas fa-play';
            card.classList.remove('playing');
        }
    }

    // --- Time format helper ---
    function formatTime(seconds) {
        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        return `${min}:${sec < 10 ? '0' + sec : sec}`;
    }

    // --- Event listeners ---
    mainPlayBtn.addEventListener('click', togglePlay);

    // Player bar event listeners
    favBtn.addEventListener('click', toggleFavorite);
    shuffleBtn.addEventListener('click', toggleShuffle);
    prevBtn.addEventListener('click', playPrevSong);
    nextBtn.addEventListener('click', playNextSong);
    repeatBtn.addEventListener('click', toggleRepeat);
    playlistBtn.addEventListener('click', togglePlaylist);
    volumeBtn.addEventListener('click', toggleMute);

    // Volume bar listener
    volumeBar.addEventListener('click', (e) => {
        const rect = volumeBar.getBoundingClientRect();
        const newVolume = (e.clientX - rect.left) / rect.width;
        setVolume(newVolume);
    });

    // Set initial volume
    setVolume(currentVolume);

    // --- Audio Events ---
    audio.addEventListener('timeupdate', () => {
        const percent = (audio.currentTime / audio.duration) * 100;
        progressFill.style.width = `${percent}%`;
        currentTimeEl.textContent = formatTime(audio.currentTime);
    });

    audio.addEventListener('loadedmetadata', () => {
        durationEl.textContent = formatTime(audio.duration);
    });

    audio.addEventListener('ended', () => {
        if (repeatMode === 2) {
            // Repeat one
            audio.currentTime = 0;
            audio.play();
        } else if (repeatMode === 1 || allSongs.length > 1) {
            // Repeat all or just next
            playNextSong();
        } else {
            // Stop
            isPlaying = false;
            mainPlayBtn.innerHTML = '<i class="fas fa-play"></i>';
            document.querySelectorAll(`.song-card[data-song-id="${currentSongId}"]`).forEach(card => {
                card.classList.remove('playing');
                const playIcon = card.querySelector('.play-btn i');
                if (playIcon) playIcon.className = 'fas fa-play';
            });
        }
    });

    // Seek logic
    progressBar.addEventListener('click', (e) => {
        const rect = progressBar.getBoundingClientRect();
        const pos = (e.clientX - rect.left) / rect.width;
        audio.currentTime = pos * audio.duration;
    });

    // --- Search Interaction ---
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            document.querySelectorAll('.song-card').forEach(card => {
                const title = card.querySelector('h3')?.textContent.toLowerCase() || '';
                const artist = card.querySelector('p')?.textContent.toLowerCase() || '';
                card.style.display = (title.includes(term) || artist.includes(term)) ? 'block' : 'none';
            });
        });
    }
});
