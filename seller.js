document.addEventListener('DOMContentLoaded', function() {
    // --- Session / Auth ---
    const session = JSON.parse(localStorage.getItem('jube_session') || 'null');
    const role    = session?.role || 'guest';

    if (role !== 'admin') {
        document.body.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; color: white; text-align: center; gap: 1rem; padding: 2rem;">
                <h2>Access Denied</h2>
                <p>You must be an admin to access this page.</p>
                <a href="index.html" style="color: var(--accent); text-decoration: none; font-weight: bold;">Go back to Home</a>
            </div>
        `;
        return;
    }

    // --- IndexedDB Setup ---
    const DB_NAME = 'JubeMusicDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'songs';

    let db = null;

    // Initialize the database
    const initDB = () => {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (e) => {
                const database = e.target.result;
                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
                }
            };

            request.onsuccess = (e) => {
                db = e.target.result;
                resolve(db);
            };

            request.onerror = (e) => reject(e.target.error);
        });
    };

    // Add a song
    const addSong = (song) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.add(song);
            
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    };

    // Get all songs
    const getAllSongs = () => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();
            
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    };

    // Delete a song
    const deleteSong = (id) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(id);
            
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(e.target.error);
        });
    };

    // --- Form Setup ---
    const addSongForm = document.getElementById('add-song-form');
    const songCategorySelect = document.getElementById('song-category');
    const songGenreSelect = document.getElementById('song-genre');
    const songImageInput = document.getElementById('song-image-file');
    const songAudioInput = document.getElementById('song-url-file');
    const imagePreview = document.getElementById('image-preview');
    const previewImg = document.getElementById('preview-img');
    const imgName = document.getElementById('img-name');
    const audioBadgeWrap = document.getElementById('audio-badge-wrap');
    const submitBtn = document.getElementById('submit-btn');
    const saveStatus = document.getElementById('save-status');

    // --- Helper Functions ---
    const showStatus = (msg, type = 'info') => {
        if (!saveStatus) return;
        saveStatus.textContent = msg;
        saveStatus.className = type;
        if (type === 'success' || type === 'error') {
            setTimeout(() => { saveStatus.className = ''; saveStatus.textContent = ''; }, 3500);
        }
    };

    // --- Image Preview ---
    if (songImageInput) {
        songImageInput.addEventListener('change', function() {
            const file = this.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    previewImg.src = e.target.result;
                    imgName.textContent = file.name;
                    imagePreview.style.display = 'flex';
                };
                reader.readAsDataURL(file);
            } else {
                imagePreview.style.display = 'none';
            }
        });
    }

    // --- Audio File Count ---
    if (songAudioInput) {
        songAudioInput.addEventListener('change', function() {
            const count = this.files.length;
            audioBadgeWrap.innerHTML = count > 0 
                ? `<div class="audio-badge"><i class="fas fa-file-audio"></i> ${count} audio file${count>1?'s':''} selected</div>` 
                : '';
        });
    }

    // --- Form Submission ---
    if (addSongForm) {
        addSongForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const title = document.getElementById('song-title').value;
            const artist = document.getElementById('song-artist').value;
            const category = document.getElementById('song-category').value;
            const genre = document.getElementById('song-genre').value;
            const imageFile = songImageInput.files[0];
            const audioFiles = Array.from(songAudioInput.files);

            if (!imageFile || audioFiles.length === 0) {
                showStatus('Please select all required files.', 'error');
                return;
            }

            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing…';
            showStatus('Saving to database…', 'info');

            try {
                // Process each audio file
                for (let i = 0; i < audioFiles.length; i++) {
                    const audioFile = audioFiles[i];
                    const finalTitle = audioFiles.length > 1 ? audioFile.name.split('.').slice(0, -1).join('.') : title;

                    const songData = {
                        title: finalTitle,
                        artist: artist,
                        category: category,
                        genre: genre || 'Other',
                        addedByAdmin: true,
                        addedByEmail: session.email,
                        image: imageFile,
                        url: audioFile,
                        dateAdded: new Date().toISOString()
                    };

                    await addSong(songData);
                }

                showStatus(`Successfully added ${audioFiles.length} song${audioFiles.length > 1 ? 's' : ''}!`, 'success');
                addSongForm.reset();
                imagePreview.style.display = 'none';
                audioBadgeWrap.innerHTML = '';
                renderInventory();
            } catch (error) {
                console.error('Error saving song:', error);
                showStatus(`Error saving songs: ${error.message || 'Unknown error'}`, 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-plus-circle"></i> Add Song to Library';
            }
        });
    }

    // --- Inventory Rendering ---
    const inventoryList = document.getElementById('inventory-list');
    const statTotal = document.getElementById('stat-total');
    const statTrending = document.getElementById('stat-trending');
    const invCount = document.getElementById('inv-count');

    const CATEGORY_LABELS = {
        'trending': '🔥 Trending',
        'new': '✨ New Releases',
        'dance': '💃 Dance/Electronic',
        'hiphop': '🎤 Hip-Hop/Rap',
        'jazz': '🎷 Jazz',
        'rock': '🎸 Rock',
        'pop': '🎵 Pop',
        'reggae': '🇯🇲 Reggae',
        'afrobeat': '🌍 Afrobeat',
        'rnb': '💔 R&B',
        'soul': '🎭 Soul',
        'soundtrack': '🎬 Soundtracks',
        'lofi': '🎵 Lo-Fi',
        'classical': '🎹 Classical',
        'other': '🎶 Other'
    };

    const renderInventory = async () => {
        if (!inventoryList) return;
        inventoryList.innerHTML = '';
        const songs = await getAllSongs();

        if (statTotal) statTotal.textContent = songs.length;
        if (statTrending) statTrending.textContent = songs.filter(s => s.category === 'trending').length;
        if (invCount) invCount.textContent = `${songs.length} song${songs.length !== 1 ? 's' : ''}`;

        if (songs.length === 0) {
            inventoryList.innerHTML = `
                <tr class="empty-row">
                    <td colspan="7">
                        <i class="fas fa-music empty-icon"></i>No songs in library yet.
                    </td>
                </tr>
            `;
            return;
        }

        songs.forEach(song => {
            const row = document.createElement('tr');
            const imgUrl = URL.createObjectURL(song.image);
            const dateAdded = song.dateAdded ? new Date(song.dateAdded).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
            const catLabel = CATEGORY_LABELS[song.category] || CATEGORY_LABELS.other;

            row.innerHTML = `
                <td><img src="${imgUrl}" class="inv-cover" alt="${song.title}"></td>
                <td style="font-weight:700;">${song.title}</td>
                <td style="color:var(--muted);">${song.artist}</td>
                <td style="color:var(--muted);">${song.genre || '—'}</td>
                <td><span class="cat-badge">${catLabel}</span></td>
                <td style="color:var(--muted); font-size:12px;">${dateAdded}</td>
                <td>
                    <button class="btn-delete btn-delete-song" data-id="${song.id}">
                        <i class="fas fa-trash"></i> Remove
                    </button>
                </td>
            `;

            inventoryList.appendChild(row);
        });

        // Attach delete handlers
        document.querySelectorAll('.btn-delete-song').forEach(btn => {
            btn.addEventListener('click', async function(e) {
                const id = parseInt(e.target.closest('button').dataset.id);
                if (confirm('Remove this song from the library? It will also disappear from the store front.')) {
                    await deleteSong(id);
                    renderInventory();
                }
            });
        });
    };

    // --- Initialize ---
    (async () => {
        try {
            await initDB();
            await renderInventory();
        } catch (err) {
            console.error('Error initializing database:', err);
        }
    })();
});
