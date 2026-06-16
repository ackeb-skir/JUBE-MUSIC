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
                    window.location.href = 'index.html';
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
                window.location.href = 'index.html';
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

    // --- Define popular genres with order ---
    const POPULAR_GENRES = [
        'Pop',
        'Hip-Hop/Rap',
        'Rock',
        'R&B',
        'Electronic/Dance',
        'Country',
        'Jazz',
        'Blues',
        'Reggae',
        'Latin',
        'Afrobeat',
        'Soul',
        'Classical',
        'Metal',
        'Folk',
        'Indie',
        'K-Pop',
        'Lo-Fi',
        'Soundtrack',
        'Other'
    ];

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

    // --- Playback Helpers ---
    function playSong(songData, src, title, artist, thumb) {
        // Reset previous card UI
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
            // If the click was on the download button, let the browser handle it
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

    // --- Load and render songs organized by genre ---
    async function loadLibrary() {
        try {
            const dbSongs = await getAllSongs();
            allSongs = dbSongs;
            const genreSectionsEl = document.getElementById('genre-sections');
            const libraryEmptyEl = document.getElementById('library-empty');
            genreSectionsEl.innerHTML = ''; // Clear sections first

            // Filter: only songs added by admin (or existing songs without addedByAdmin)
            const adminSongs = dbSongs.filter(song => 
                (song.addedByAdmin === true) || (typeof song.addedByAdmin === 'undefined')
            );

            if (adminSongs.length === 0) {
                libraryEmptyEl.style.display = 'block';
                return;
            }
            libraryEmptyEl.style.display = 'none';

            // Organize songs by genre
            const songsByGenre = {};
            POPULAR_GENRES.forEach(genre => {
                songsByGenre[genre] = [];
            });

            adminSongs.forEach(song => {
                let genre = song.genre || 'Other';
                // If genre is not in our popular list, put it in "Other"
                if (!songsByGenre.hasOwnProperty(genre)) {
                    genre = 'Other';
                }
                songsByGenre[genre].push(song);
            });

            // Render each genre section (only if it has songs)
            POPULAR_GENRES.forEach(genre => {
                const genreSongs = songsByGenre[genre];
                if (genreSongs.length === 0) {
                    return; // Skip empty genres
                }

                // Create section
                const section = document.createElement('section');
                section.innerHTML = `
                    <h2 class="section-title">🎵 ${genre}</h2>
                    <div class="music-grid" id="${genre}-grid"></div>
                `;
                genreSectionsEl.appendChild(section);

                // Render each song in this genre
                const grid = document.getElementById(`${genre}-grid`);
                genreSongs.forEach(song => {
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
            });

        } catch (err) {
            console.error('Failed to load library:', err);
        }
    }

    loadLibrary();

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
                const title  = card.querySelector('h3')?.textContent.toLowerCase() || '';
                const artist = card.querySelector('p')?.textContent.toLowerCase() || '';
                card.style.display = (title.includes(term) || artist.includes(term)) ? 'block' : 'none';
            });
        });
    }

    // --- Fetch Songs from Live Database ---
    async function loadSongsFromDatabase() {
        try {
            // Request the list from your songs.php script
            const response = await fetch('api/songs.php');
            if (!response.ok) throw new Error('Network response failed');
            
            const databaseSongs = await response.json();
            
            // Map your database column names safely to your JavaScript player variables
            allSongs = databaseSongs.map(song => ({
                id: parseInt(song.Id),
                title: song.Title,
                artist: song.Artist,
                audioUrl: song.Audio_Path, // Maps 'Audio_Path' from phpMyAdmin to your app
                thumb: song.Thumb || 'assets/default-cover.png', // Fallback cover art if empty
                genre: song.Genre || 'Other'
            }));

            console.log("Database songs loaded and mapped successfully:", allSongs);

            // ⚠️ EXTREMELY IMPORTANT:
            // Look below for the function that creates your playlist UI on your screen.
            // Replace 'renderPlaylist' below with your actual UI-building function name!
            if (typeof renderPlaylist === "function") {
                renderPlaylist(allSongs);
            } else if (typeof updatePlaylistUI === "function") {
                updatePlaylistUI(allSongs);
            }

        } catch (error) {
            console.error("Error loading tracks from backend:", error);
        }
    }

    // Initialize the data load immediately when the page finishes loading
    loadSongsFromDatabase();
});
