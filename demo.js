document.addEventListener('DOMContentLoaded', () => {
    // --- Ambient Mouse Glow Effect ---
    const glow = document.querySelector('.ambient-glow');
    document.addEventListener('mousemove', (e) => {
        const x = (e.clientX / window.innerWidth) * 100;
        const y = (e.clientY / window.innerHeight) * 100;
        document.documentElement.style.setProperty('--mouse-x', `${x}%`);
        document.documentElement.style.setProperty('--mouse-y', `${y}%`);
    });

    // --- Modern Playback Controller ---
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('button[id^="play"]');
        if (!btn) return;

        const songCard = btn.closest('.song');
        const audioId = btn.id === 'play' ? 'song' : btn.id.replace('play', 'song');
        const audio = document.getElementById(audioId);

        if (!audio) return;

        if (audio.paused) {
            // Stop all others
            document.querySelectorAll('audio').forEach(a => {
                if (!a.paused) {
                    a.pause();
                    const otherCard = a.closest('.song');
                    if (otherCard) otherCard.classList.remove('playing');
                    const otherBtnId = a.id === 'song' ? 'play' : a.id.replace('song', 'play');
                    const otherBtn = document.getElementById(otherBtnId);
                    if (otherBtn) otherBtn.textContent = 'Play';
                }
            });

            audio.play();
            btn.textContent = 'Stop';
            if (songCard) songCard.classList.add('playing');
        } else {
            audio.pause();
            btn.textContent = 'Play';
            if (songCard) songCard.classList.remove('playing');
        }

        // Handle song ended
        audio.onended = () => {
            btn.textContent = 'Play';
            if (songCard) songCard.classList.remove('playing');
        };
    });

    // --- Search Interaction ---
    const searchBar = document.querySelector('.search-bar');
    const searchInput = document.querySelector('.search-bar .input');

    if (searchInput) {
        searchInput.addEventListener('focus', () => {
            searchBar.style.transform = 'scale(1.02)';
        });
        searchInput.addEventListener('blur', () => {
            searchBar.style.transform = 'scale(1)';
        });
    }
});
